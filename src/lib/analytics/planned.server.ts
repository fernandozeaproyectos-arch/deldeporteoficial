import calendar from "./calendar.json";
import champions from "./calendar-champions.json";
import europa from "./calendar-europa.json";
import { LEAGUE_PHASE, PROVIDER_LEAGUES } from "./football";
import { archiveSnapshot, displayName, hash } from "./football.server";
import { clubIdentity } from "./provider.server";

/** A match of the season calendar; without `kickoff`, its day and time are not confirmed. */
export type Planned = { id: string; league: number; round: number | null; date: string; home: string; away: string; homeId: number; awayId: number; kickoff: string | null };
type Row = [number, number | null, string, string, string, string?];
const ROWS = [...calendar.rows, ...champions.rows, ...europa.rows] as Row[];
/** European cups pause for weeks between matchdays. */
const DAYS = (league: number) => (LEAGUE_PHASE.has(league) ? 35 : 21);
const TTL = 10 * 60_000;
type Pair = { league_id: number; home_team_name: string; away_team_name: string };
const key = (league: number, home: string, away: string) => `${league}|${home}|${away}`;

/**
 * The pairings are reliable; the day often moves one or two days for television. So today is never
 * offered from here, and a match the portal already stores, whatever its state, is not repeated.
 */
export function plannedRows(league: number, now: number, stored: ReadonlySet<string>): Planned[] {
  if (PROVIDER_LEAGUES.has(league)) return [];
  const day = (n: number) => new Date(now + n * 86_400_000).toISOString().slice(0, 10);
  const from = day(1), to = day(DAYS(league));
  const rows = ROWS.filter((r) => r[0] === league && r[2] >= from && r[2] <= to);
  if (!rows.length) return [];
  const past = archiveSnapshot(league).rows, season = Math.max(...past.map((r) => r.season ?? 0));
  const played = new Set(past.filter((r) => r.season === season).map((r) => key(league, r.home_team_name, r.away_team_name)));
  return rows
    .map(([, round, date, h, a, kickoff]) => ({ id: `${league}-${h}-${a}`, league, round, date, home: displayName(league, h), away: displayName(league, a), homeId: hash(`${league}:${h}`), awayId: hash(`${league}:${a}`), kickoff: kickoff ?? null }))
    .filter((m) => !played.has(key(league, m.home, m.away)) && !stored.has(key(league, m.home, m.away)))
    .sort((x, y) => x.date.localeCompare(y.date) || x.home.localeCompare(y.home, "es"));
}
export function storedPairs(rows: Pair[]): Set<string> {
  return new Set(rows.flatMap((r) => {
    const club = clubIdentity(r.league_id), home = club(r.home_team_name), away = club(r.away_team_name);
    return home && away ? [key(r.league_id, home.name, away.name)] : [];
  }));
}
let known: { at: number; value: Promise<Set<string>> } | null = null;
export async function plannedMatches(league: number): Promise<Planned[]> {
  if (!known || Date.now() - known.at >= TTL) {
    const value = (async () => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const leagues = [...new Set(ROWS.map((r) => r[0]))];
      const { data, error } = await supabaseAdmin.from("football_fixtures").select("league_id, home_team_name, away_team_name")
        .in("league_id", leagues).gt("kickoff_at", new Date(Date.now() - 10 * 86_400_000).toISOString()).limit(500);
      if (error) throw new Error(error.message);
      return storedPairs((data ?? []) as Pair[]);
    })();
    known = { at: Date.now(), value };
  }
  try { return plannedRows(league, Date.now(), await known.value); }
  catch (error) {
    // Without the stored matches a finished one could be offered as pending.
    console.error("[analytics] calendario", error);
    known = null;
    return [];
  }
}
