// Elige y publica las piezas de Analytics para Instagram, sin IA y sin consultar
// al proveedor de fútbol: todo sale de la base de datos de la web.
//  · Duelo: partido de las próximas horas entre equipos populares o de Champions.
//  · Ficha del equipo: los días sin partido estrella, un equipo popular de una liga activa.
// Las ligas de vacaciones (sin partidos en los últimos 10 días ni en los próximos 5) se saltan.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getFootballAnalytics } from "@/lib/analytics/football.server";
import { crestUrl } from "@/lib/analytics/crests";
import { ANALYTICS_LEAGUES } from "@/lib/analytics/football";
import { plain } from "@/lib/ig-selection";
import {
  LEAGUE_WEIGHT,
  MIN_SAMPLE,
  cardCaption,
  leagueLogoUrl,
  leagueActive,
  matchTeam,
  pickByDay,
  popularity,
  shortName,
  teamFacts,
  type CardPayload,
  type CardSide,
  type DuelPayload,
  type TeamPayload,
} from "@/lib/ig-cards";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tablas sin tipos generados
const db = supabaseAdmin as any;
const HOUR = 3600_000;
const DAY = 24 * HOUR;
const ORIGIN = "https://deldeporte.com";

/** Ventana del Duelo: se publica entre 6 h y 1 h antes del partido. */
export const DUEL_WINDOW = { from: 1, to: 6 } as const;
/** Hora UTC de la Ficha del equipo (11:00 CDMX · 18:00 Madrid en invierno). */
export const TEAM_SLOT_UTC = 17;
/** Máximo de piezas de Analytics por día (las noticias siguen aparte). */
export const MAX_CARDS_PER_DAY = 2;
/** Puntuación mínima de un partido para merecer Duelo. */
export const DUEL_MIN_SCORE = 8;

type Fixture = {
  fixture_id: number;
  league_id: number;
  kickoff_at: string;
  status_short: string;
  home_team_name: string;
  away_team_name: string;
  home_team_logo: string | null;
  away_team_logo: string | null;
};

/** Escudo de un equipo: el del calendario de la web o, si falta, el del directorio de clubes. */
const logoCache = new Map<number, Promise<{ name: string; logo: string }[]>>();
export async function teamLogo(
  league: number,
  name: string,
  given?: string | null,
): Promise<string | null> {
  if (given) return given;
  const own = crestUrl(name);
  if (own) return own;
  if (!logoCache.has(league))
    logoCache.set(
      league,
      (async () => {
        const { data } = await db
          .from("football_fixtures")
          .select("home_team_name, home_team_logo, away_team_name, away_team_logo")
          .eq("league_id", league)
          .gte("kickoff_at", new Date(Date.now() - 180 * DAY).toISOString())
          .limit(800);
        const seen = new Map<string, string>();
        for (const r of (data ?? []) as Record<string, string | null>[]) {
          if (r.home_team_name && r.home_team_logo) seen.set(r.home_team_name, r.home_team_logo);
          if (r.away_team_name && r.away_team_logo) seen.set(r.away_team_name, r.away_team_logo);
        }
        return [...seen].map(([n, logo]) => ({ name: n, logo }));
      })(),
    );
  const list = await logoCache.get(league)!;
  return matchTeam(name, list)?.logo ?? null;
}

export const leagueName = (id: number) => ANALYTICS_LEAGUES.find((l) => l.id === id)?.name ?? "Fútbol";

/** Estado de cada liga: activa o de vacaciones. */
export async function leagueStatus(now = Date.now()) {
  const ids = Object.keys(LEAGUE_WEIGHT).map(Number);
  const { data, error } = await db
    .from("football_fixtures")
    .select("league_id, kickoff_at, status_short")
    .in("league_id", ids)
    .gte("kickoff_at", new Date(now - 10 * DAY).toISOString())
    .lte("kickoff_at", new Date(now + 5 * DAY).toISOString())
    .limit(3000);
  if (error) throw new Error(error.message);
  const rows = (data ?? []) as Pick<Fixture, "league_id" | "kickoff_at" | "status_short">[];
  return ids.map((id) => {
    const mine = rows.filter((r) => r.league_id === id);
    const last =
      mine
        .filter((r) => r.status_short === "FT")
        .map((r) => r.kickoff_at)
        .sort()
        .pop() ?? null;
    const next =
      mine
        .filter((r) => Date.parse(r.kickoff_at) > now && r.status_short === "NS")
        .map((r) => r.kickoff_at)
        .sort()[0] ?? null;
    return { id, name: leagueName(id), active: leagueActive(last, next, now), last, next };
  });
}

function side(name: string, analysis: any, key: "a" | "b", crest: string | null): CardSide | null {
  const p = analysis?.[key];
  if (!p?.summary || p.summary.sample < MIN_SAMPLE) return null;
  const s = p.summary;
  const power = (analysis.power ?? []) as { id: number; power: number }[];
  const i = power.findIndex((x) => x.id === p.team.id);
  if (i < 0) return null;
  return {
    name,
    short: shortName(name),
    crest,
    power: power[i]!.power,
    rank: i + 1,
    gf: s.gfAvg,
    ga: s.gaAvg,
    win: s.winRate,
    over: s.over25Rate,
    form: (s.games ?? [])
      .slice(0, 5)
      .map((g: { result: string }) => g.result)
      .reverse(),
  };
}

export async function analysisFor(league: number, teamA?: number, teamB?: number) {
  return (await getFootballAnalytics({ league, window: 10, venue: "all", teamA, teamB })) as any;
}

/** Foto de una noticia reciente cuyo titular nombra al equipo (o a los dos). */
export async function photoFor(names: string[]) {
  const { data } = await db
    .from("articles")
    .select("title, image_url")
    .eq("status", "published")
    .not("image_url", "is", null)
    .gte("published_at", new Date(Date.now() - 7 * DAY).toISOString())
    .order("published_at", { ascending: false })
    .limit(300);
  // Nunca una pieza generada por nosotros (portada de previa, tarjetas): su texto saldría como marca de agua.
  const generated = /ig-card|promesa-card|\/api\/public\/|%2Fapi%2Fpublic%2F/i;
  const rows = ((data ?? []) as { title: string; image_url: string }[]).filter(
    (r) => !generated.test(r.image_url),
  );
  const has = (title: string, name: string) => plain(title).includes(plain(name));
  const both = rows.find((r) => names.every((n) => has(r.title, n)));
  const one = rows.find((r) => names.some((n) => has(r.title, n)));
  return (both ?? one)?.image_url ?? null;
}

export type CardCandidate = { key: string; payload: CardPayload; score: number; why: string };

/** El mejor Duelo de las próximas horas, si lo hay. */
export async function duelCandidate(
  now = Date.now(),
  active?: Set<number>,
): Promise<CardCandidate | null> {
  const ids = Object.keys(LEAGUE_WEIGHT)
    .map(Number)
    .filter((id) => !active || active.has(id));
  if (!ids.length) return null;
  const { data } = await db
    .from("football_fixtures")
    .select(
      "fixture_id, league_id, kickoff_at, status_short, home_team_name, away_team_name, home_team_logo, away_team_logo",
    )
    .in("league_id", ids)
    .eq("status_short", "NS")
    .gte("kickoff_at", new Date(now + DUEL_WINDOW.from * HOUR).toISOString())
    .lte("kickoff_at", new Date(now + DUEL_WINDOW.to * HOUR).toISOString())
    .limit(200);
  const fixtures = ((data ?? []) as Fixture[])
    .map((f) => ({
      f,
      score:
        (LEAGUE_WEIGHT[f.league_id] ?? 0) +
        popularity(f.home_team_name) +
        popularity(f.away_team_name),
    }))
    .filter((x) => x.score >= DUEL_MIN_SCORE)
    .sort((a, b) => b.score - a.score);
  for (const { f, score } of fixtures.slice(0, 4)) {
    const base = await analysisFor(f.league_id);
    const teams = (base?.teams ?? []) as { id: number; name: string }[];
    const ta = matchTeam(f.home_team_name, teams);
    const tb = matchTeam(f.away_team_name, teams);
    if (!ta || !tb) continue;
    const an = await analysisFor(f.league_id, ta.id, tb.id);
    const a = side(
      f.home_team_name,
      an,
      "a",
      await teamLogo(f.league_id, ta.name, f.home_team_logo),
    );
    const b = side(
      f.away_team_name,
      an,
      "b",
      await teamLogo(f.league_id, tb.name, f.away_team_logo),
    );
    if (!a || !b) continue;
    const h = an.h2hRecord as
      | { sample: number; wins: number; draws: number; losses: number }
      | undefined;
    const h2h =
      h && h.sample
        ? `Últimos ${h.sample} duelos: ${f.home_team_name} ${h.wins} · ${f.away_team_name} ${h.losses}${h.draws ? ` · ${h.draws} empates` : ""}`
        : null;
    // Jugador estrella de cada equipo y estadio del local (fotos libres con autor y licencia).
    const { teamVisual, photoCredits } = await import("@/lib/football-photos.server");
    const [va, vb] = await Promise.all([teamVisual(f.home_team_name, f.league_id), teamVisual(f.away_team_name, f.league_id)]);
    // Jugadores solo si hay figura de los DOS equipos: con uno solo la pieza queda coja.
    const both = !!(va.star && vb.star);
    a.star = both ? { name: va.star!.name, photo: va.star!.url } : null;
    b.star = both ? { name: vb.star!.name, photo: vb.star!.url } : null;
    const payload: DuelPayload = {
      kind: "duelo",
      league: { id: f.league_id, name: leagueName(f.league_id), logo: leagueLogoUrl(f.league_id) },
      kickoff: f.kickoff_at,
      a,
      b,
      h2h,
      sample: Math.min(an.a.summary.sample, an.b.summary.sample),
      photo: await photoFor([f.home_team_name, f.away_team_name]),
      stadium: va.stadium?.url ?? null,
      credits: photoCredits(both ? [va.star, vb.star, va.stadium] : [va.stadium]),
    };
    return {
      key: `duelo:${f.fixture_id}`,
      payload,
      score,
      why: `${f.home_team_name}–${f.away_team_name} (${score} puntos)`,
    };
  }
  return null;
}

/** Ficha de un equipo popular de una liga activa, sin repetir equipo en 7 días. */
export async function teamCandidate(
  now = Date.now(),
  active: Set<number>,
  recentTeams: Set<string>,
): Promise<CardCandidate | null> {
  const day = new Date(now).toISOString().slice(0, 10);
  const leagues = [140, 39, 262, 135, 78, 61, 253].filter((id) => active.has(id));
  const pool: { league: number; id: number; name: string; pop: number }[] = [];
  const cache = new Map<number, any>();
  for (const league of leagues) {
    const an = await analysisFor(league);
    cache.set(league, an);
    for (const t of (an?.teams ?? []) as { id: number; name: string }[]) {
      const pop = popularity(t.name);
      if (pop >= 4 && !recentTeams.has(plain(t.name)))
        pool.push({ league, id: t.id, name: t.name, pop });
    }
  }
  pool.sort((a, b) => b.pop - a.pop);
  const pick = pickByDay(pool, day, 5);
  const order = pick ? [pick, ...pool.filter((p) => p !== pick)] : [];
  for (const t of order.slice(0, 6)) {
    const base = cache.get(t.league);
    const an = await analysisFor(t.league, t.id);
    const me = side(t.name, an, "a", await teamLogo(t.league, t.name));
    if (!me) continue;
    const s = an.a.summary;
    const table = (
      (base?.table ?? []) as {
        team: { id: number };
        sample: number;
        values: { attack: number | null; defense: number | null };
      }[]
    ).filter((r) => r.sample >= MIN_SAMPLE);
    const rank = (key: "attack" | "defense", asc: boolean) =>
      1 +
      table.filter(
        (r) =>
          r.values[key] !== null &&
          (asc
            ? r.values[key]! < s[key === "attack" ? "gfAvg" : "gaAvg"]
            : r.values[key]! > s[key === "attack" ? "gfAvg" : "gaAvg"]),
      ).length;
    const power = (base?.power ?? []) as { id: number; move: number | null }[];
    const outlook = (
      (base?.outlook?.rows ?? []) as {
        name: string;
        title: number;
        points: number;
        played: number;
      }[]
    ).find((r) => plain(r.name) === plain(t.name));
    const lname = leagueName(t.league);
    const facts = teamFacts(
      {
        winStreak: s.winStreak ?? 0,
        unbeatenStreak: s.unbeatenStreak ?? 0,
        gfAvg: s.gfAvg,
        gaAvg: s.gaAvg,
        winRate: s.winRate,
        cleanSheetRate: s.cleanSheetRate,
        sample: s.sample,
        powerRank: me.rank,
        powerMove: power.find((p) => p.id === t.id)?.move ?? null,
        attackRank: rank("attack", false),
        defenceRank: rank("defense", true),
        title: outlook?.title ?? null,
        points: outlook?.points ?? null,
        played: outlook?.played ?? null,
      },
      lname,
    );
    const best = pickByDay(facts, `${day}:${t.name}`, 3);
    if (!best) continue;
    const n1 = (n: number) => n.toFixed(1).replace(".", ",");
    const { teamVisual, photoCredits } = await import("@/lib/football-photos.server");
    const found = await teamVisual(t.name, t.league);
    // La ficha alterna con la pieza de título: el día que esa lleva jugador, esta lleva estadio (si lo hay).
    const { playerDay } = await import("@/lib/ig-data-cards.server");
    const visual = !playerDay() || !found.stadium ? found : { ...found, star: null };
    const payload: TeamPayload = {
      kind: "ficha",
      league: { id: t.league, name: lname, logo: leagueLogoUrl(t.league) },
      team: { ...me, star: visual.star ? { name: visual.star.name, photo: visual.star.url } : null },
      big: best.big,
      bigLabel: best.label,
      facts: [
        [String(s.wins), `victorias en ${s.sample}`],
        [n1(s.gfAvg), "goles por partido"],
        [`${me.rank}.º`, "Power DelDeporte"],
      ],
      note:
        best.label.includes("probabilidad") && base?.outlook
          ? `Simulación de ${Number(base.outlook.runs).toLocaleString("es-ES")} temporadas con datos al ${String(base.outlook.asOf).split("-").reverse().join("/")} · deldeporte.com`
          : `Últimos ${s.sample} partidos de liga · Datos: deldeporte.com/analytics`,
      photo: await photoFor([t.name.replace(/^(FC|CF|Club)\s+/i, "")]),
      stadium: visual.stadium?.url ?? null,
      credits: photoCredits([visual.star, visual.stadium]),
    };
    return {
      key: `ficha:${t.league}:${t.id}:${day}`,
      payload,
      score: t.pop,
      why: `${t.name}: ${best.big} ${best.label}`,
    };
  }
  return null;
}

export type CardPlan = {
  due: "duelo" | "ficha" | null;
  why: string;
  candidate: CardCandidate | null;
  leagues: {
    id: number;
    name: string;
    active: boolean;
    last: string | null;
    next: string | null;
  }[];
};

/** Qué pieza toca ahora según las reglas (sin publicar). `force` ignora el horario. */
export async function planCard(now = Date.now(), force = false): Promise<CardPlan> {
  const leagues = await leagueStatus(now);
  const active = new Set(leagues.filter((l) => l.active).map((l) => l.id));
  const { data } = await db
    .from("ig_card_posts")
    .select("card_key, kind, teams, status, created_at")
    .gte("created_at", new Date(now - 7 * DAY).toISOString())
    .limit(200);
  const recent = (data ?? []) as {
    card_key: string;
    kind: string;
    teams: string[];
    status: string;
    created_at: string;
  }[];
  const today = recent.filter(
    (r) => r.kind !== "lista" && r.status === "published" && Date.parse(r.created_at) > now - DAY,
  );
  if (!force && today.length >= MAX_CARDS_PER_DAY)
    return {
      due: null,
      why: `Ya se publicaron ${today.length} piezas de Analytics en 24 h`,
      candidate: null,
      leagues,
    };
  const done = new Set(recent.filter((r) => r.status !== "error").map((r) => r.card_key));

  const duel = await duelCandidate(now, active);
  if (duel && !done.has(duel.key))
    return {
      due: "duelo",
      why: `Partido destacado en las próximas horas: ${duel.why}`,
      candidate: duel,
      leagues,
    };

  const hour = new Date(now).getUTCHours();
  if (!force && hour !== TEAM_SLOT_UTC)
    return {
      due: null,
      why: `Sin Duelo ahora; la Ficha del equipo sale a las ${TEAM_SLOT_UTC}:00 UTC`,
      candidate: null,
      leagues,
    };
  if (!force && today.some((r) => r.kind === "ficha"))
    return { due: null, why: "La Ficha del equipo de hoy ya salió", candidate: null, leagues };
  const recentTeams = new Set(
    recent.filter((r) => r.kind === "ficha").flatMap((r) => r.teams.map(plain)),
  );
  const team = await teamCandidate(now, active, recentTeams);
  if (!team)
    return {
      due: null,
      why: "Ninguna liga activa tiene un equipo popular con datos suficientes",
      candidate: null,
      leagues,
    };
  return { due: "ficha", why: team.why, candidate: team, leagues };
}

const raster = (url: string, w: number, h: number) =>
  `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=${w}&h=${h}&fit=cover&output=jpg&q=92`;
export const cardImageUrl = (id: string, format: "post" | "story" | "wide") =>
  format === "wide"
    ? raster(`${ORIGIN}/api/public/ig-card/${id}.wide.svg`, 1200, 675)
    : format === "post"
      ? raster(`${ORIGIN}/api/public/ig-card/${id}.post.svg`, 1080, 1350)
      : raster(`${ORIGIN}/api/public/ig-card/${id}.story.svg`, 1080, 1920);

/** Guarda la pieza y la publica (post + historia). */
export async function publishCard(token: string, c: CardCandidate) {
  const caption = cardCaption(c.payload);
  const teams =
    c.payload.kind === "duelo"
      ? [c.payload.a.name, c.payload.b.name]
      : c.payload.kind === "lista"
        ? c.payload.rows.slice(0, 5).flatMap((r) => [r.name, r.name2 ?? ""]).filter(Boolean)
        : [c.payload.team.name];
  const { data: row, error } = await db
    .from("ig_card_posts")
    .upsert(
      {
        kind: c.payload.kind,
        card_key: c.key,
        league_id: c.payload.league.id,
        teams,
        payload: c.payload,
        caption,
        status: "pending",
        error: null,
      },
      { onConflict: "card_key" },
    )
    .select("id")
    .single();
  if (error || !row) throw new Error(error?.message ?? "no se pudo guardar la pieza");
  const { publishToInstagram } = await import("@/lib/instagram.server");
  try {
    const mediaId = await publishToInstagram(token, cardImageUrl(row.id, "post"), caption, {
      storyImageUrl: cardImageUrl(row.id, "story"),
    });
    await db
      .from("ig_card_posts")
      .update({ status: "published", ig_media_id: mediaId, published_at: new Date().toISOString() })
      .eq("id", row.id);
    return { id: String(row.id), mediaId, caption };
  } catch (e) {
    await db
      .from("ig_card_posts")
      .update({ status: "error", error: (e as Error).message.slice(0, 500) })
      .eq("id", row.id);
    throw e;
  }
}

/** Quita del pie los créditos de las fotos que no se pudieron descargar. */
function keepCredits(credits: string | undefined, missing: string[]) {
  if (!credits) return credits;
  const gone = missing.filter(Boolean);
  if (!gone.length) return credits;
  const parts = credits.replace(/^Fotos: /, "").replace(/ \/ Wikimedia Commons$/, "").split(" · ").reduce<string[]>((acc, x) => {
    // Cada crédito es «Nombre — Autor · Licencia»: se vuelven a unir las piezas partidas.
    if (x.includes(" — ") || !acc.length) acc.push(x);
    else acc[acc.length - 1] += " · " + x;
    return acc;
  }, []);
  const keep = parts.filter((c, i) => !gone.some((g) => (g === "estadio" ? i === parts.length - 1 && !parts[i]!.startsWith("★") : c.startsWith(g + " — "))));
  return keep.length ? "Fotos: " + keep.join(" · ") + " / Wikimedia Commons" : "";
}

/** Convierte las fotos y escudos en data URLs para que el CDN pueda rasterizar el SVG. */
export async function embedImages(p: CardPayload): Promise<CardPayload> {
  const { fetchAsDataUrl } = await import("@/lib/ig-cover.server");
  const photo = p.photo
    ? await fetchAsDataUrl(p.photo, "cover", 1080, 1920).catch(() => null)
    : null;
  const png = async (u?: string | null, size = 200) => {
    if (!u) return null;
    if (u.startsWith("data:")) return u;
    try {
      const res = await fetch(
        `https://wsrv.nl/?url=${encodeURIComponent(u)}&w=${size}&h=${size}&fit=contain&output=png`,
        {
          signal: AbortSignal.timeout(15_000),
        },
      );
      if (!res.ok) return null;
      return `data:image/png;base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}`;
    } catch {
      return null;
    }
  };
  const league = { ...p.league, logo: await png(p.league.logo ?? leagueLogoUrl(p.league.id), 600) };
  const stadium = p.stadium ? await fetchAsDataUrl(p.stadium, "cover", 1080, 1920).catch(() => null) : null;
  // La foto del jugador conserva la parte de arriba (la cara) al recortar.
  const star = async (st?: { name: string; photo: string | null } | null, w = 760, h = 820) => {
    if (!st?.photo) return null;
    if (st.photo.startsWith("data:")) return st;
    const photo = await fetchAsDataUrl(st.photo, "cover", w, h, 0.25).catch(() => null);
    return photo ? { ...st, photo } : null;
  };
  // Sin foto del jugador, el crédito no debe nombrarlo.
  if (p.kind === "duelo") {
    const [sa, sb] = await Promise.all([star(p.a.star, 600, 640), star(p.b.star, 600, 640)]);
    return {
      ...p,
      photo,
      stadium,
      league,
      a: { ...p.a, star: sa, crest: await png(p.a.crest) },
      b: { ...p.b, star: sb, crest: await png(p.b.crest) },
      credits: keepCredits(p.credits, [p.a.star && !sa ? p.a.star.name : "", p.b.star && !sb ? p.b.star.name : "", p.stadium && !stadium ? "estadio" : ""]),
    };
  }
  if (p.kind === "lista") {
    const st = await star(p.star, 820, 1100);
    const rows = await Promise.all(p.rows.map(async (r) => ({ ...r, crest: await png(r.crest), crest2: await png(r.crest2) })));
    const heroCrest = p.heroCrest ? await png(p.heroCrest, 400) : null;
    return { ...p, photo, stadium, league, rows, heroCrest, star: st, credits: keepCredits(p.credits, [p.star && !st ? p.star.name : "", p.stadium && !stadium ? "estadio" : ""]) };
  }
  const st = await star(p.team.star);
  return {
    ...p,
    photo,
    stadium,
    league,
    team: { ...p.team, star: st, crest: await png(p.team.crest) },
    credits: keepCredits(p.credits, [p.team.star && !st ? p.team.star.name : "", p.stadium && !stadium ? "estadio" : ""]),
  };
}
