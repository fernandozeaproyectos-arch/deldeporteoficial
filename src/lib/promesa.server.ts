// Sincronización de la promesa de Kelbys con API-Football y lectura del estado completo.
// Va dentro del cron de social-publish (cada minuto) y decide solo cuándo llamar al proveedor:
//   - agenda de Al-Nassr y Portugal cada 6 horas (2 consultas);
//   - goles de Cristiano cada 10 minutos solo desde el inicio de un partido suyo hasta 4 h después.
import process from "node:process";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  CR7_PLAYER_ID,
  CR7_TEAMS,
  estimate,
  fixtureFor,
  goalsFromEvents,
  matchStatus,
  numberGoals,
  voteMonths,
  type PromesaFixture,
  type PromesaGoalRow,
} from "./promesa";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tablas sin tipos generados
const db = supabaseAdmin as any;
const API = "https://v3.football.api-sports.io";
/** Foto libre de Wikimedia Commons hasta que el admin suba otra. */
const DEFAULT_HERO = {
  url: "https://upload.wikimedia.org/wikipedia/commons/8/8c/Cristiano_Ronaldo_2018.jpg",
  credit: "Foto: Анна Нэсси / soccer.ru, CC BY-SA 3.0, vía Wikimedia Commons",
  link: "https://commons.wikimedia.org/wiki/File:Cristiano_Ronaldo_2018.jpg",
};
const HOUR = 3_600_000;
const GOAL_COLS =
  "id,scored_at,fixture_id,minute,team,opponent,opponent_logo,competition,penalty,source,hidden,ig_posted_at";

async function api(path: string, key: string) {
  const res = await fetch(API + path, {
    headers: { "x-apisports-key": key },
    cache: "no-store",
    signal: AbortSignal.timeout(15_000),
  });
  if (!res.ok) throw new Error(`API-Football HTTP ${res.status}`);
  const json = await res.json();
  const errs = json?.errors;
  if (Array.isArray(errs) ? errs.length : errs && Object.keys(errs).length)
    throw new Error("API-Football: " + JSON.stringify(errs).slice(0, 160));
  return json?.response ?? [];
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
  const key = process.env["API_FOOTBALL_KEY"];
  if (!key) return { skipped: "falta API_FOOTBALL_KEY" };
  const now = Date.now();
  const patch: Record<string, unknown> = {};
  const actions: string[] = [];
  let fixtures = (cfg.next_fixtures ?? []).filter((f) => Date.parse(f.kickoff) > now - 4 * HOUR);
  try {
    if (force || !cfg.last_schedule_check || now - Date.parse(cfg.last_schedule_check) > 6 * HOUR) {
      const fresh: PromesaFixture[] = [];
      for (const t of CR7_TEAMS) {
        for (const raw of await api(`/fixtures?team=${t.id}&next=3`, key)) {
          const f = fixtureFor(t.id, raw);
          if (f) fresh.push(f);
        }
      }
      const byId = new Map(fixtures.map((f) => [f.fixture_id, f]));
      for (const f of fresh) byId.set(f.fixture_id, f);
      fixtures = [...byId.values()].sort((a, b) => a.kickoff.localeCompare(b.kickoff));
      patch.next_fixtures = fixtures;
      patch.last_schedule_check = new Date(now).toISOString();
      actions.push(`agenda: ${fresh.length} partidos`);
    }
    const playing = fixtures.filter((f) => {
      const k = Date.parse(f.kickoff);
      return k <= now && now <= k + 4 * HOUR;
    });
    const due = force || !cfg.last_goal_check || now - Date.parse(cfg.last_goal_check) >= 10 * 60_000;
    if (playing.length && due) {
      for (const f of playing) actions.push(...(await syncFixtureGoals(f, key)));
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

/** Deja los goles automáticos de un partido exactamente como los da el proveedor. */
async function syncFixtureGoals(f: PromesaFixture, key: string) {
  const events = await api(`/fixtures/events?fixture=${f.fixture_id}&player=${CR7_PLAYER_ID}`, key);
  const found = goalsFromEvents(f.fixture_id, events);
  const { data: existing } = await db
    .from("cr7_goals")
    .select("id,event_key")
    .eq("fixture_id", f.fixture_id)
    .eq("source", "auto");
  const keep = new Set(found.map((g) => g.event_key));
  const stale = (existing ?? []).filter((r: { event_key: string }) => !keep.has(r.event_key));
  if (stale.length) await db.from("cr7_goals").delete().in("id", stale.map((r: { id: string }) => r.id));
  const kickoff = Date.parse(f.kickoff);
  const rows = found.map((g) => ({
    event_key: g.event_key,
    fixture_id: f.fixture_id,
    // Hora aproximada del gol: inicio + minuto (+15 min de descanso en la segunda parte).
    scored_at: new Date(kickoff + (g.minute + (g.minute > 45 ? 15 : 0)) * 60_000).toISOString(),
    minute: g.minute,
    team: f.team,
    opponent: f.opponent,
    opponent_logo: f.opponent_logo,
    competition: f.competition,
    penalty: g.penalty,
    source: "auto",
  }));
  if (rows.length) await db.from("cr7_goals").upsert(rows, { onConflict: "event_key", ignoreDuplicates: true });
  return [`${f.team} vs ${f.opponent}: ${found.length} goles${stale.length ? `, ${stale.length} retirados` : ""}`];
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
export async function promesaState(opts: { admin?: boolean } = {}) {
  const cfg = await loadConfig();
  const goalsQ = db.from("cr7_goals").select(GOAL_COLS).order("scored_at");
  const [{ data: goalRows }, { data: photos }, { data: votes }] = await Promise.all([
    opts.admin ? goalsQ : goalsQ.eq("hidden", false),
    db.from("cr7_hair_photos").select("id,taken_on,image_url,caption").order("taken_on"),
    db.from("cr7_votes").select("month"),
  ]);
  const base = cfg?.base_count ?? 0;
  const goal = cfg?.goal ?? 1000;
  const rows = (goalRows ?? []) as (PromesaGoalRow & { ig_posted_at: string | null })[];
  const goals = numberGoals(base, rows);
  const count = goals.at(-1)?.n ?? base;
  const tally: Record<string, number> = {};
  for (const v of votes ?? []) tally[v.month] = (tally[v.month] ?? 0) + 1;
  const fixtures = cfg?.next_fixtures ?? [];
  return {
    goal,
    base,
    count,
    left: Math.max(0, goal - count),
    done: count >= goal,
    promiseDate: cfg?.promise_date ?? "2026-01-01",
    finalVideo: cfg?.final_video_url ?? null,
    hero: cfg?.hero_image_url
      ? { url: cfg.hero_image_url, credit: cfg.hero_credit ?? null, link: null as string | null }
      : DEFAULT_HERO,
    goals,
    hidden: opts.admin ? rows.filter((r) => r.hidden) : [],
    photos: (photos ?? []) as { id: string; taken_on: string; image_url: string; caption: string | null }[],
    fixtures,
    match: matchStatus(fixtures),
    estimate: estimate(goals, goal, cfg?.promise_date ?? "2026-01-01"),
    votes: voteMonths().map((m) => ({ month: m, count: tally[m] ?? 0 })),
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
