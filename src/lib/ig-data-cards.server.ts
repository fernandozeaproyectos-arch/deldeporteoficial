// Piezas de datos para Instagram cuando no hay ninguna noticia de las prioridades:
// resultados de la jornada, carrera por el título, zona de descenso y máximos
// goleadores de las ligas prioritarias. Todo sale de datos que la web ya tiene
// (posiciones y resultados de ESPN, modelo de temporada de Analytics) más la tabla
// de goleadores de ESPN. Sin IA y sin cifras inventadas: si falta un dato, no hay pieza.
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { leagueLogoUrl, matchTeam, popularity, type ListPayload, type ListRow } from "@/lib/ig-cards";
import { analysisFor, leagueName, leagueStatus, teamLogo, type CardCandidate } from "@/lib/ig-cards.server";

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- tablas sin tipos generados
const db = supabaseAdmin as any;
const HOUR = 3600_000;
const DAY = 24 * HOUR;

/** Ligas prioritarias, en orden: LaLiga, Premier, Liga MX, Champions y el resto de las cinco grandes. */
export const DATA_LEAGUES = [140, 39, 262, 2, 135, 78, 61] as const;
/** Máximo de piezas de datos al día y separación mínima entre dos. */
export const MAX_DATA_PER_DAY = 3;
export const DATA_GAP_HOURS = 3;

const ESPN_SLUG: Record<number, string> = { 262: "mex.1", 140: "esp.1", 39: "eng.1", 2: "uefa.champions", 135: "ita.1", 78: "ger.1", 61: "fra.1" };
/** Plazas de descenso directo (Liga MX no tiene descenso; la Champions, tampoco). */
const RELEGATED: Record<number, number> = { 140: 3, 39: 3, 135: 3, 78: 2, 61: 2 };

type Mode = ListPayload["mode"];
type StandRow = { group: string | null; rank: number; team: string; logo: string | null; played: number; gd: number; points: number };

const pct = (n: number) => (n >= 99.5 ? ">99%" : n < 1 && n > 0 ? "<1%" : `${Math.round(n)}%`);

async function standings(league: number): Promise<StandRow[]> {
  const { data } = await db.from("football_standings").select("rows, updated_at").eq("league_id", league).maybeSingle();
  if (!data?.rows || Date.now() - Date.parse(data.updated_at) > 4 * DAY) return [];
  return (data.rows as StandRow[]).filter((r) => !r.group).sort((a, b) => a.rank - b.rank);
}

async function outlookRows(league: number) {
  try {
    const an = await analysisFor(league);
    return ((an?.outlook?.rows ?? []) as { name: string; title: number; down: number }[]).map((r) => ({ ...r }));
  } catch {
    return [];
  }
}

/** Días pares (UTC): fondo de jugador; impares: estadio. Así las piezas que se repiten alternan. */
export function playerDay(now = Date.now()) {
  return Math.floor(now / 86_400_000) % 2 === 0;
}

async function visualFor(team: string, league?: number) {
  const { teamVisual } = await import("@/lib/football-photos.server");
  return teamVisual(team, league).catch(() => ({ star: null, stadium: null }));
}

async function titleCard(league: number): Promise<ListPayload | null> {
  const table = await standings(league);
  if (table.length < 8 || (table[0]?.played ?? 0) < 5) return null;
  const top = table.slice(0, 5);
  const odds = await outlookRows(league);
  const chance = (name: string) => matchTeam(name, odds)?.title ?? null;
  const withOdds = top.every((r) => chance(r.team) !== null);
  const rows: ListRow[] = await Promise.all(
    top.map(async (r, i) => ({
      rank: r.rank,
      crest: await teamLogo(league, r.team, r.logo),
      name: r.team,
      v1: String(r.points),
      v2: withOdds ? pct(chance(r.team) ?? 0) : `${r.gd > 0 ? "+" : ""}${r.gd}`,
      hl: i === 0,
    })),
  );
  const found = await visualFor(top[0]!.team, league);
  // Alterna el fondo para que el feed no repita: días pares el jugador figura del líder, impares su estadio.
  const v = playerDay() || !found.stadium ? found : { ...found, star: null };
  const { photoCredits } = await import("@/lib/football-photos.server");
  return {
    kind: "lista",
    mode: "titulo",
    league: { id: league, name: leagueName(league), logo: leagueLogoUrl(league) },
    title: league === 262 ? "Los líderes del torneo" : "Carrera por el título",
    subtitle: `${leagueName(league)} · jornada ${top[0]!.played}`,
    cols: withOdds ? ["Pts", "Título"] : ["Pts", "DG"],
    rows,
    star: v.star ? { name: v.star.name, photo: v.star.url } : null,
    photo: null,
    stadium: v.stadium?.url ?? null,
    credits: photoCredits([v.star, v.stadium]),
    note: withOdds ? "% de título: simulación de la temporada de deldeporte.com/analytics" : "Posiciones: deldeporte.com/posiciones",
  };
}

async function relegationCard(league: number): Promise<ListPayload | null> {
  const spots = RELEGATED[league];
  if (!spots) return null;
  const table = await standings(league);
  if (table.length < 12 || (table[0]?.played ?? 0) < 8) return null;
  const last = table.slice(-5);
  const odds = await outlookRows(league);
  const chance = (name: string) => matchTeam(name, odds)?.down ?? null;
  const withOdds = last.every((r) => chance(r.team) !== null);
  const rows: ListRow[] = await Promise.all(
    last.map(async (r) => ({
      rank: r.rank,
      crest: await teamLogo(league, r.team, r.logo),
      name: r.team,
      v1: String(r.points),
      v2: withOdds ? pct(chance(r.team) ?? 0) : `${r.gd > 0 ? "+" : ""}${r.gd}`,
      hl: r.rank > table.length - spots,
    })),
  );
  const inDanger = [...last].sort((a, b) => popularity(b.team) - popularity(a.team))[0];
  const dv = inDanger ? await visualFor(inDanger.team, league) : { star: null, stadium: null };
  const { photoCredits: creditsOf } = await import("@/lib/football-photos.server");
  return {
    kind: "lista",
    mode: "descenso",
    league: { id: league, name: leagueName(league), logo: leagueLogoUrl(league) },
    title: "La pelea por no descender",
    subtitle: `${leagueName(league)} · jornada ${table[0]!.played}`,
    cols: withOdds ? ["Pts", "Descenso"] : ["Pts", "DG"],
    rows,
    star: null,
    photo: null,
    stadium: dv.stadium?.url ?? null,
    heroCrest: dv.stadium && inDanger ? rows.find((r) => r.name === inDanger.team)?.crest ?? null : null,
    credits: creditsOf([dv.stadium]),
    note: withOdds ? "% de descenso: simulación de la temporada de deldeporte.com/analytics" : "En rojo, zona de descenso · deldeporte.com/posiciones",
  };
}

async function scorersCard(league: number): Promise<ListPayload | null> {
  const slug = ESPN_SLUG[league];
  if (!slug) return null;
  const r = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/statistics`, { signal: AbortSignal.timeout(12_000) }).catch(() => null);
  if (!r?.ok) return null;
  const json = (await r.json().catch(() => null)) as any;
  const leaders = ((json?.stats ?? []).find((s: any) => s.name === "goalsLeaders")?.leaders ?? []) as any[];
  const stat = (a: any, n: string) => Number((a?.statistics ?? []).find((x: any) => x.name === n)?.value ?? NaN);
  const list = leaders
    .map((l) => ({ name: String(l.athlete?.displayName ?? ""), team: String(l.athlete?.team?.displayName ?? ""), logo: l.athlete?.team?.logos?.[0]?.href ?? null, goals: stat(l.athlete, "totalGoals"), apps: stat(l.athlete, "appearances") }))
    .filter((x) => x.name && x.team && Number.isFinite(x.goals) && x.goals > 0)
    .slice(0, 5);
  if (list.length < 5) return null;
  const rows: ListRow[] = await Promise.all(
    list.map(async (x, i) => ({
      rank: 1 + list.filter((y) => y.goals > x.goals).length,
      crest: await teamLogo(league, x.team, x.logo),
      name: x.name,
      v1: String(x.goals),
      v2: Number.isFinite(x.apps) ? String(x.apps) : undefined,
      hl: i === 0,
    })),
  );
  const { playerVisual, photoCredits } = await import("@/lib/football-photos.server");
  const star = await playerVisual(list[0]!.name, list[0]!.team).catch(() => null);
  const club = await visualFor(list[0]!.team, league);
  return {
    kind: "lista",
    mode: "goleadores",
    league: { id: league, name: leagueName(league), logo: leagueLogoUrl(league) },
    title: "Máximos goleadores",
    subtitle: leagueName(league),
    cols: ["Goles", "PJ"],
    rows,
    star: star ? { name: star.name, photo: star.url } : null,
    photo: null,
    stadium: club.stadium?.url ?? null,
    credits: photoCredits([star, club.stadium]),
    note: "Goles en liga · datos ESPN · deldeporte.com",
  };
}

async function resultsCard(league: number, now: number): Promise<ListPayload | null> {
  const { data } = await db
    .from("football_fixtures")
    .select("home_team_name, away_team_name, home_team_logo, away_team_logo, home_score, away_score, kickoff_at, status_short")
    .eq("league_id", league)
    .in("status_short", ["FT", "AET", "PEN"])
    .gte("kickoff_at", new Date(now - 36 * HOUR).toISOString())
    .order("kickoff_at", { ascending: false })
    .limit(20);
  const games = ((data ?? []) as any[]).filter((g) => g.home_score != null && g.away_score != null);
  if (games.length < 3) return null;
  games.sort((a, b) => popularity(b.home_team_name) + popularity(b.away_team_name) - popularity(a.home_team_name) - popularity(a.away_team_name));
  const pick = games.slice(0, 5);
  const rows: ListRow[] = await Promise.all(
    pick.map(async (g) => ({
      crest: await teamLogo(league, g.home_team_name, g.home_team_logo),
      name: g.home_team_name,
      crest2: await teamLogo(league, g.away_team_name, g.away_team_logo),
      name2: g.away_team_name,
      v1: `${g.home_score}-${g.away_score}`,
    })),
  );
  // Protagonista: el equipo más popular que ganó.
  const winner = pick
    .map((g) => (g.home_score > g.away_score ? g.home_team_name : g.away_score > g.home_score ? g.away_team_name : null))
    .filter(Boolean)
    .sort((a, b) => popularity(b!) - popularity(a!))[0];
  const v = winner ? await visualFor(winner, league) : { star: null, stadium: null };
  const { photoCredits } = await import("@/lib/football-photos.server");
  return {
    kind: "lista",
    mode: "resultados",
    league: { id: league, name: leagueName(league), logo: leagueLogoUrl(league) },
    title: "Resultados de la jornada",
    subtitle: leagueName(league),
    cols: ["Resultado"],
    rows,
    star: v.star ? { name: v.star.name, photo: v.star.url } : null,
    photo: null,
    stadium: v.stadium?.url ?? null,
    credits: photoCredits([v.star, v.stadium]),
    note: "Resultados: deldeporte.com/resultados",
  };
}

export type DataPlan = { due: boolean; why: string; candidate: CardCandidate | null };

/**
 * Qué pieza de datos toca: la que no haya salido en los últimos días para esa liga,
 * primero resultados si acaba de haber jornada, y luego el tipo que lleve más sin salir.
 */
export async function planDataCard(now = Date.now(), force = false): Promise<DataPlan> {
  const { data } = await db
    .from("ig_card_posts")
    .select("card_key, kind, status, created_at")
    .eq("kind", "lista")
    .gte("created_at", new Date(now - 7 * DAY).toISOString())
    .limit(200);
  const recent = ((data ?? []) as { card_key: string; status: string; created_at: string }[]).filter((r) => r.status !== "error");
  const published = recent.filter((r) => r.status === "published");
  const today = published.filter((r) => Date.parse(r.created_at) > now - DAY);
  if (!force && today.length >= MAX_DATA_PER_DAY) return { due: false, why: `Ya salieron ${today.length} piezas de datos en 24 h`, candidate: null };
  const lastAt = Math.max(0, ...published.map((r) => Date.parse(r.created_at)));
  if (!force && now - lastAt < DATA_GAP_HOURS * HOUR) return { due: false, why: `La última pieza de datos salió hace menos de ${DATA_GAP_HOURS} h`, candidate: null };

  const status = await leagueStatus(now).catch(() => [] as { id: number; active: boolean }[]);
  const active = new Set(status.filter((l) => l.active).map((l) => l.id));
  const leagues = DATA_LEAGUES.filter((id) => active.has(id));
  if (!leagues.length) return { due: false, why: "Ninguna liga prioritaria está en temporada", candidate: null };
  const day = new Date(now).toISOString().slice(0, 10);
  // Una combinación liga + tipo no se repite en 3 días; los resultados, una vez por jornada.
  const usedRecently = (mode: Mode, league: number, days: number) =>
    recent.some((r) => r.card_key.startsWith(`lista:${mode}:${league}:`) && Date.parse(r.created_at) > now - days * DAY);
  const lastOfMode = (mode: Mode) => Math.max(0, ...recent.filter((r) => r.card_key.startsWith(`lista:${mode}:`)).map((r) => Date.parse(r.created_at)));
  const modes: Mode[] = (["titulo", "goleadores", "descenso"] as Mode[]).sort((a, b) => lastOfMode(a) - lastOfMode(b));

  const tries: [Mode, number][] = [];
  for (const l of leagues) if (!usedRecently("resultados", l, 1.5)) tries.push(["resultados", l]);
  for (const m of modes) for (const l of leagues) if (!usedRecently(m, l, 3)) tries.push([m, l]);
  for (const [mode, league] of tries.slice(0, 12)) {
    const payload =
      mode === "resultados" ? await resultsCard(league, now)
      : mode === "titulo" ? await titleCard(league)
      : mode === "descenso" ? await relegationCard(league)
      : await scorersCard(league);
    if (!payload) continue;
    return {
      due: true,
      why: `${payload.title} · ${payload.league.name}`,
      candidate: { key: `lista:${mode}:${league}:${day}`, payload, score: 0, why: `${payload.title} · ${payload.league.name}` },
    };
  }
  return { due: false, why: "Sin datos suficientes en las ligas prioritarias para una pieza nueva", candidate: null };
}

/** Una pieza de datos concreta (para la vista previa pública): solo lectura, no publica ni guarda nada. */
export async function dataPayload(mode: "titulo" | "descenso" | "goleadores" | "resultados", league: number, now = Date.now()) {
  if (!(DATA_LEAGUES as readonly number[]).includes(league)) return null;
  return mode === "resultados" ? resultsCard(league, now)
    : mode === "titulo" ? titleCard(league)
    : mode === "descenso" ? relegationCard(league)
    : scorersCard(league);
}

export const __test = { pct };
