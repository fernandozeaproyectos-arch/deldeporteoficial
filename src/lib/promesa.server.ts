// Sincronización de la promesa de Kelbys con ESPN (gratis, sin clave ni cuota) y lectura del estado.
// Va dentro del cron de social-publish (cada minuto) y decide solo cuándo consultar:
//   - calendario de Al-Nassr y Portugal cada 3 horas (2 consultas);
//   - goles de Cristiano cada 5 minutos solo desde el inicio de un partido suyo hasta 4 h después;
//   - la primera vez, los goles del año de la promesa (para la franja y la estimación).
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import photosJson from "./profiles/photos.json";
import {
  CR7_TEAMS,
  espnCompleted,
  estimate,
  fixtureFromEspn,
  goalsFromEspn,
  matchStatus,
  numberGoals,
  voteOptions,
  youtubeId,
  type PromesaFixture,
  type PromesaGoalRow,
} from "./promesa";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tablas sin tipos generados
const db = supabaseAdmin as any;
const ESPN = "https://site.api.espn.com/apis/site/v2/sports/soccer";
/** Foto libre de Wikimedia Commons hasta que el admin suba otra. */
const DEFAULT_HERO = {
  url: "https://upload.wikimedia.org/wikipedia/commons/8/8c/Cristiano_Ronaldo_2018.jpg",
  credit: "Foto: Анна Нэсси / soccer.ru, CC BY-SA 3.0, vía Wikimedia Commons",
  link: "https://commons.wikimedia.org/wiki/File:Cristiano_Ronaldo_2018.jpg",
};
const HOUR = 3_600_000;
/** Video de YouTube con sus mejores goles (se cambia desde el admin). */
const DEFAULT_HIGHLIGHTS = "https://www.youtube.com/watch?v=mmeLCAP74KA\nhttps://www.youtube.com/watch?v=xmiZUO_xLU8";

export type Highlight = { id: string; title: string | null; author: string | null; authorUrl: string | null };
const oembedCache = new Map<string, { at: number; v: Highlight }>();
/** Título y canal de cada video (oEmbed público de YouTube) para dar el crédito a su propietario. */
async function highlights(raw: string): Promise<Highlight[]> {
  const ids = [...new Set(raw.split(/\s+/).map(youtubeId).filter((x): x is string => !!x))].slice(0, 6);
  return Promise.all(
    ids.map(async (id) => {
      const hit = oembedCache.get(id);
      if (hit && Date.now() - hit.at < 12 * HOUR) return hit.v;
      let v: Highlight = { id, title: null, author: null, authorUrl: null };
      try {
        const r = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(`https://www.youtube.com/watch?v=${id}`)}`, { signal: AbortSignal.timeout(5000) });
        if (r.ok) {
          const j = (await r.json()) as { title?: string; author_name?: string; author_url?: string };
          v = { id, title: j.title ?? null, author: j.author_name ?? null, authorUrl: j.author_url ?? null };
          oembedCache.set(id, { at: Date.now(), v });
        }
      } catch { /* sin crédito detallado: se muestra el enlace al video en YouTube */ }
      return v;
    }),
  );
}
const GOAL_COLS =
  "id,scored_at,fixture_id,minute,team,opponent,opponent_logo,competition,penalty,source,hidden,ig_posted_at";

async function espn(path: string) {
  const res = await fetch(ESPN + path, { cache: "no-store", signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`ESPN HTTP ${res.status}`);
  return res.json();
}

export async function loadConfig() {
  const { data } = await db.from("cr7_promise").select("*").eq("id", 1).maybeSingle();
  return data as null | {
    goal: number;
    base_count: number;
    promise_date: string;
    auto_sync: boolean;
    auto_instagram: boolean;
    final_video_url: string | null;
    highlight_video_url?: string | null;
    hero_image_url: string | null;
    hero_credit: string | null;
    next_fixtures: PromesaFixture[];
    last_schedule_check: string | null;
    last_goal_check: string | null;
    last_error: string | null;
    updated_at: string;
  };
}

/** Un paso de la sincronización. `force` salta los intervalos (botón del admin). */
export async function syncPromesa(force = false) {
  const cfg = await loadConfig();
  if (!cfg || (!cfg.auto_sync && !force)) return { skipped: "desactivado" };
  const now = Date.now();
  const patch: Record<string, unknown> = {};
  const actions: string[] = [];
  let fixtures = (cfg.next_fixtures ?? []).filter((f) => f.league_slug && Date.parse(f.kickoff) > now - 4 * HOUR);
  try {
    const { count } = await db.from("cr7_goals").select("id", { count: "exact", head: true }).eq("source", "auto");
    if (!count && (force || !cfg.last_schedule_check)) actions.push(...(await backfill(cfg.promise_date)));
    if (force || !cfg.last_schedule_check || now - Date.parse(cfg.last_schedule_check) > 3 * HOUR) {
      const fresh: PromesaFixture[] = [];
      for (const t of CR7_TEAMS) {
        const d = await espn(`/all/teams/${t.id}/schedule?fixture=true`);
        for (const e of d?.events ?? []) {
          const f = fixtureFromEspn(t.id, e);
          if (f && Date.parse(f.kickoff) > now - 4 * HOUR) fresh.push(f);
        }
      }
      const byId = new Map(fixtures.map((f) => [f.fixture_id, f]));
      for (const f of fresh) byId.set(f.fixture_id, f);
      fixtures = [...byId.values()].sort((a, b) => a.kickoff.localeCompare(b.kickoff)).slice(0, 12);
      patch.next_fixtures = fixtures;
      patch.last_schedule_check = new Date(now).toISOString();
      actions.push(`calendario: ${fresh.length} partidos`);
    }
    const playing = fixtures.filter((f) => {
      const k = Date.parse(f.kickoff);
      return k <= now && now <= k + 4 * HOUR;
    });
    const due = force || !cfg.last_goal_check || now - Date.parse(cfg.last_goal_check) >= 5 * 60_000;
    if (playing.length && due) {
      for (const f of playing) actions.push(await syncFixtureGoals(f));
      patch.last_goal_check = new Date(now).toISOString();
    }
    patch.last_error = null;
  } catch (e) {
    patch.last_error = (e as Error).message.slice(0, 300);
    actions.push("error: " + patch.last_error);
  }
  if (Object.keys(patch).length) {
    patch.updated_at = new Date().toISOString();
    await db.from("cr7_promise").update(patch).eq("id", 1);
  }
  if (cfg.auto_instagram) actions.push(...(await postNewGoals()));
  return { actions };
}

/** Goles de un partido de ESPN como filas de cr7_goals. */
async function goalRows(f: PromesaFixture, posted: boolean) {
  const s = await espn(`/${f.league_slug}/summary?event=${f.fixture_id}`);
  const found = goalsFromEspn(String(f.fixture_id), s?.keyEvents ?? []);
  const kickoff = Date.parse(f.kickoff);
  return found.map((g) => ({
    event_key: g.event_key,
    fixture_id: f.fixture_id,
    // Hora aproximada del gol: inicio + minuto (+15 min de descanso en la segunda parte).
    scored_at: new Date(kickoff + ((g.minute ?? 0) + ((g.minute ?? 0) > 45 ? 15 : 0)) * 60_000).toISOString(),
    minute: g.minute,
    team: f.team,
    opponent: f.opponent,
    opponent_logo: f.opponent_logo,
    competition: f.competition,
    penalty: g.penalty,
    source: "auto",
    ...(posted ? { ig_posted_at: new Date().toISOString() } : {}),
  }));
}

/** Deja los goles automáticos de un partido exactamente como los da ESPN. */
async function syncFixtureGoals(f: PromesaFixture) {
  const rows = await goalRows(f, false);
  const { data: existing } = await db
    .from("cr7_goals")
    .select("id,event_key")
    .eq("fixture_id", f.fixture_id)
    .eq("source", "auto");
  const keep = new Set(rows.map((r) => r.event_key));
  const stale = (existing ?? []).filter((r: { event_key: string }) => !keep.has(r.event_key));
  if (stale.length) await db.from("cr7_goals").delete().in("id", stale.map((r: { id: string }) => r.id));
  if (rows.length) await db.from("cr7_goals").upsert(rows, { onConflict: "event_key", ignoreDuplicates: true });
  return `${f.team} vs ${f.opponent}: ${rows.length} goles${stale.length ? `, ${stale.length} retirados` : ""}`;
}

/**
 * Primera vez: trae los goles de Cristiano desde la fecha de la promesa (partidos ya jugados de
 * Al-Nassr y Portugal, sin amistosos). Se marcan como ya publicados: no salen en Instagram.
 */
async function backfill(promiseDate: string) {
  const since = Date.parse(promiseDate + "T00:00:00Z");
  const year = new Date(since).getUTCFullYear();
  const matches = new Map<number, PromesaFixture>();
  for (const t of CR7_TEAMS) {
    for (const season of [year - 1, year]) {
      const d = await espn(`/all/teams/${t.id}/schedule?season=${season}`);
      for (const e of d?.events ?? []) {
        const f = fixtureFromEspn(t.id, e);
        if (f && espnCompleted(e) && Date.parse(f.kickoff) >= since) matches.set(f.fixture_id, f);
      }
    }
  }
  let total = 0;
  for (const f of matches.values()) {
    const rows = await goalRows(f, true);
    if (rows.length) {
      await db.from("cr7_goals").upsert(rows, { onConflict: "event_key", ignoreDuplicates: true });
      total += rows.length;
    }
  }
  return [`goles desde la promesa: ${total} en ${matches.size} partidos`];
}

/** Publica en Instagram (post + historia) cada gol nuevo de las últimas 6 horas, una sola vez. */
async function postNewGoals() {
  const since = new Date(Date.now() - 6 * HOUR).toISOString();
  const { data: fresh } = await db
    .from("cr7_goals")
    .select("id")
    .is("ig_posted_at", null)
    .eq("hidden", false)
    .gte("scored_at", since)
    .order("scored_at")
    .limit(3);
  if (!fresh?.length) return [];
  const { getIgAccessToken } = await import("./ig-token.server");
  const token = await getIgAccessToken();
  if (!token) return ["instagram: falta el token"];
  const { publishToInstagram } = await import("./instagram.server");
  const state = await promesaState();
  const out: string[] = [];
  for (const { id } of fresh) {
    // Se marca antes de publicar: un fallo nunca provoca publicaciones repetidas.
    const { data: claimed } = await db
      .from("cr7_goals")
      .update({ ig_posted_at: new Date().toISOString() })
      .eq("id", id)
      .is("ig_posted_at", null)
      .select("id");
    if (!claimed?.length) continue;
    const g = state.goals.find((x) => x.id === id);
    if (!g) continue;
    try {
      await publishToInstagram(token, promesaCardUrl(id, "post"), promesaCaption(g.n, state.goal), {
        storyImageUrl: promesaCardUrl(id, "story"),
      });
      out.push(`instagram: gol ${g.n} publicado`);
    } catch (e) {
      out.push(`instagram: gol ${g.n} falló`);
      await db.from("cr7_promise").update({ last_error: "Instagram: " + (e as Error).message.slice(0, 250) }).eq("id", 1);
    }
  }
  return out;
}

const raster = (url: string, w: number, h: number) =>
  `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=${w}&h=${h}&fit=cover&output=jpg&q=92`;
export const promesaCardUrl = (id: string, format: "post" | "story") =>
  format === "post"
    ? raster(`https://deldeporte.com/api/public/promesa-card/${id}.post.svg`, 1080, 1350)
    : raster(`https://deldeporte.com/api/public/promesa-card/${id}.story.svg`, 1080, 1920);

export function promesaCaption(n: number, goal: number) {
  const left = goal - n;
  const lines =
    left <= 0
      ? [`🏆 ¡GOL ${n} DE CRISTIANO! Llegó el día: Kelbys se corta el pelo ✂️`]
      : [
          `⚽ ¡Gol ${n} de Cristiano Ronaldo!`,
          `✂️ Faltan ${left} para que @elkelbys pase por la peluquería.`,
        ];
  return [
    ...lines,
    "",
    "Sigue la promesa en vivo 👉 deldeporte.com/proyectos/la-promesa-de-kelbys",
    "",
    "#Cristiano #CR7 #Cristiano1000 #ElKelbys #DelDeporte",
  ].join("\n");
}

/** Todo lo que muestra la web: contador, goles numerados, fotos, agenda, estimación y apuestas. */
let kelbysPortrait: { at: number; url: string | null; y: number | null } | null = null;
/** Caras del banner: Kelbys (su foto de pelo más reciente o su retrato) y Cristiano (Wikimedia Commons). */
async function faces(photos: { taken_on: string; image_url: string }[]) {
  if (!kelbysPortrait || Date.now() - kelbysPortrait.at > HOUR) {
    const { data } = await db.from("bureaus").select("portrait,portrait_y").eq("slug", "el-kelbys").maybeSingle();
    kelbysPortrait = { at: Date.now(), url: (data?.portrait as string | undefined) || null, y: (data?.portrait_y as number | null | undefined) ?? null };
  }
  const latest = [...photos].sort((a, b) => b.taken_on.localeCompare(a.taken_on))[0]?.image_url;
  const cr7 = (photosJson as { photos: Record<string, string> }).photos["cristiano-ronaldo"];
  return {
    kelbys: latest || kelbysPortrait.url,
    // El retrato usa el mismo encuadre vertical que su ficha; las fotos de pelo, el centro.
    kelbysPos: latest ? "50% 30%" : `50% ${kelbysPortrait.y ?? 30}%`,
    kelbysFocal: latest ? 0.3 : (kelbysPortrait.y ?? 30) / 100,
    cr7: cr7 ? `https://upload.wikimedia.org/wikipedia/commons/thumb/${cr7}/500px-${cr7.split("/").pop()}` : DEFAULT_HERO.url,
    cr7Big: cr7 ? `https://upload.wikimedia.org/wikipedia/commons/thumb/${cr7}/960px-${cr7.split("/").pop()}` : DEFAULT_HERO.url,
    cr7Link: cr7 ? `https://commons.wikimedia.org/wiki/File:${cr7.split("/").pop()}` : DEFAULT_HERO.link,
  };
}

export async function promesaState(opts: { admin?: boolean } = {}) {
  const cfg = await loadConfig();
  const goalsQ = db.from("cr7_goals").select(GOAL_COLS).order("scored_at");
  const [{ data: goalRows }, { data: photos }, { data: votes }] = await Promise.all([
    opts.admin ? goalsQ : goalsQ.eq("hidden", false),
    db.from("cr7_hair_photos").select("id,taken_on,image_url,caption").order("taken_on"),
    db.from("cr7_votes").select("pick").not("pick", "is", null),
  ]);
  const base = cfg?.base_count ?? 0;
  const goal = cfg?.goal ?? 1000;
  const rows = (goalRows ?? []) as (PromesaGoalRow & { ig_posted_at: string | null })[];
  const goals = numberGoals(base, rows);
  const count = goals.at(-1)?.n ?? base;
  const tally: Record<string, number> = {};
  for (const v of votes ?? []) tally[v.pick] = (tally[v.pick] ?? 0) + 1;
  const fixtures = cfg?.next_fixtures ?? [];
  return {
    goal,
    base,
    count,
    left: Math.max(0, goal - count),
    done: count >= goal,
    promiseDate: cfg?.promise_date ?? "2026-01-01",
    finalVideo: cfg?.final_video_url ?? null,
    highlightLinks: cfg?.highlight_video_url || DEFAULT_HIGHLIGHTS,
    highlights: await highlights(cfg?.highlight_video_url || DEFAULT_HIGHLIGHTS),
    faces: await faces(photos ?? []),
    hero: cfg?.hero_image_url
      ? { url: cfg.hero_image_url, credit: cfg.hero_credit ?? null, link: null as string | null }
      : DEFAULT_HERO,
    goals,
    hidden: opts.admin ? rows.filter((r) => r.hidden) : [],
    photos: (photos ?? []) as { id: string; taken_on: string; image_url: string; caption: string | null }[],
    fixtures,
    match: matchStatus(fixtures),
    estimate: estimate(goals, goal, cfg?.promise_date ?? "2026-01-01"),
    votes: voteOptions(fixtures).map((o) => ({ ...o, count: tally[o.pick] ?? 0 })),
    totalVotes: (votes ?? []).length,
    sync: opts.admin
      ? {
          auto: cfg?.auto_sync ?? true,
          instagram: cfg?.auto_instagram ?? true,
          lastSchedule: cfg?.last_schedule_check ?? null,
          lastGoals: cfg?.last_goal_check ?? null,
          error: cfg?.last_error ?? null,
        }
      : null,
  };
}
export type PromesaState = Awaited<ReturnType<typeof promesaState>>;
