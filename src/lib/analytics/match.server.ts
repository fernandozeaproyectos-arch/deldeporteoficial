import { ANALYTICS_LEAGUES, PROVIDER_LEAGUES, buildAnalysis, confirmedMatches, type Match } from "./football";
import { archiveSnapshot } from "./football.server";
import { matchEstimate } from "./power";
import { clubIdentity, currentSeason, upcomingMatches } from "./provider.server";
import { publicAnalysis } from "./public-view";

const FIELDS =
  "fixture_id, league_id, season, round, venue, kickoff_at, status_short, status_long, home_team_name, away_team_name, home_score, away_score";
type StoredMatch = {
  fixture_id: number;
  league_id: number;
  season: number | null;
  round: string | null;
  venue: string | null;
  kickoff_at: string;
  status_short: string;
  status_long: string | null;
  home_team_name: string;
  away_team_name: string;
  home_score: number | null;
  away_score: number | null;
};
const DAY = 86400000;
const FINAL = ["FT", "AET", "PEN"];

type History = { rows: Match[]; latest: ReadonlySet<number>; open: boolean; upcoming: Match[] };
/** Pure part. Everything is calculated with matches played before this one, even when it is over. */
export function describeMatch(f: StoredMatch, history: History | null, now: number) {
  const league = ANALYTICS_LEAGUES.find((l) => l.id === f.league_id)!;
  const club = clubIdentity(f.league_id);
  const home = club(f.home_team_name),
    away = club(f.away_team_name);
  const kickoff = Date.parse(f.kickoff_at);
  const finished = FINAL.includes(f.status_short);
  const match = {
    id: f.fixture_id,
    league: { id: league.id, name: league.name },
    round: f.round,
    venue: f.venue,
    kickoff: f.kickoff_at,
    state: finished
      ? ("final" as const)
      : ["PST", "CANC", "ABD", "SUSP", "INT", "AWD", "WO"].includes(f.status_short)
        ? ("off" as const)
        : kickoff > now
          ? ("next" as const)
          : ("started" as const),
    home: home?.name ?? f.home_team_name,
    away: away?.name ?? f.away_team_name,
    score: finished && f.home_score !== null && f.away_score !== null ? [f.home_score, f.away_score] : null,
    /** Finals confirmed by the backup source carry the same note as the scoreboard. */
    backup: finished && !!f.status_long?.startsWith("ESPN:"),
    decided: f.status_short === "AET" ? "Prórroga" : f.status_short === "PEN" ? "Se definió en penales" : null,
  };
  const others = (history?.upcoming ?? [])
    .filter((r) => r.fixture_id !== f.fixture_id && Date.parse(r.kickoff_at) > now)
    .sort((a, b) => Date.parse(a.kickoff_at) - Date.parse(b.kickoff_at))
    .slice(0, 6)
    .map((r) => ({ id: r.fixture_id, home: r.home_team_name, away: r.away_team_name, kickoff: r.kickoff_at }));
  if (!history || !home || !away) return { match, others, analysis: null, estimate: null };
  // Archives only keep the date (noon UTC), so the whole match day is left out.
  const cutoff = Math.min(now, history.open ? Math.floor(kickoff / DAY) * DAY : kickoff - 1);
  const pending: Match = {
    fixture_id: f.fixture_id,
    league_id: f.league_id,
    season: f.season,
    kickoff_at: f.kickoff_at,
    status_short: "NS",
    home_team_id: home.id,
    away_team_id: away.id,
    home_team_name: home.name,
    away_team_name: away.name,
    home_score: null,
    away_score: null,
    updated_at: f.kickoff_at,
  };
  const past = confirmedMatches(history.rows, cutoff);
  const analysis = buildAnalysis(
    [...past, pending],
    { league: f.league_id, window: PROVIDER_LEAGUES.has(f.league_id) ? 5 : 10, venue: "split", fixture: f.fixture_id },
    cutoff,
    false,
    history.open ? archiveSnapshot(f.league_id).info : null,
  );
  const ranked = [home, away].every((c) => analysis.power.some((r) => r.id === c.id));
  return {
    match,
    others,
    analysis: publicAnalysis(analysis, history.open ? "open" : "provider", history.latest),
    estimate: ranked ? matchEstimate(past, home.id, away.id) : null,
  };
}
export type MatchCenter = ReturnType<typeof describeMatch>;

const cache = new Map<number, { at: number; value: Promise<MatchCenter | null> }>();
async function load(id: number): Promise<MatchCenter | null> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const now = Date.now();
  // Same dates the database lets visitors read: older matches must not be listable one by one.
  const { data, error } = await supabaseAdmin
    .from("football_fixtures")
    .select(FIELDS)
    .eq("fixture_id", id)
    .in("league_id", ANALYTICS_LEAGUES.map((l) => l.id))
    .gte("kickoff_at", new Date(now - 45 * DAY).toISOString())
    .lte("kickoff_at", new Date(now + 15 * DAY).toISOString())
    .limit(1);
  if (error) throw new Error(error.message);
  const f = (data ?? [])[0] as unknown as StoredMatch | undefined;
  if (!f) return null;
  if (!PROVIDER_LEAGUES.has(f.league_id))
    return describeMatch(
      f,
      { rows: archiveSnapshot(f.league_id).rows, latest: new Set(), open: true, upcoming: await upcomingMatches(f.league_id) },
      now,
    );
  const season = await currentSeason(f.league_id);
  return describeMatch(f, season && { ...season, open: false, upcoming: season.rows.filter((r) => r.status_short === "NS") }, now);
}
export function matchCenter(id: number) {
  const hit = cache.get(id);
  if (hit && Date.now() - hit.at < 60_000) return hit.value;
  if (cache.size > 200) cache.clear();
  const value = load(id).catch((error) => {
    cache.delete(id);
    throw error;
  });
  cache.set(id, { at: Date.now(), value });
  return value;
}
