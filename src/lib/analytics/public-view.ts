import type { Planned } from "./planned.server";
import type { Analysis, Summary } from "./football";

/** API-Sports allows "selected results": the last few of each club, never a way to list a season. */
export const VISIBLE_RESULTS = 5;

/**
 * What may leave the server. Open archives (CC0 / CC BY) are returned whole. With provider data only
 * each club's latest results stay as rows; everything older survives as calculated figures.
 * `latest` holds the fixture ids of the latest results of each club, ignoring every filter, so that
 * combining seasons, venues, windows and rivals does not reveal more matches.
 */
export function publicAnalysis(analysis: Analysis, source: "open" | "provider", latest: ReadonlySet<number> = new Set()) {
  const h2hRecord = {
    sample: analysis.h2h.length,
    wins: analysis.h2h.filter((g) => g.result === "G").length,
    draws: analysis.h2h.filter((g) => g.result === "E").length,
    losses: analysis.h2h.filter((g) => g.result === "P").length,
    gf: analysis.h2h.reduce((s, g) => s + g.gf, 0),
    ga: analysis.h2h.reduce((s, g) => s + g.ga, 0),
  };
  if (source === "open") return { ...analysis, h2hRecord, visibleResults: null as number | null, planned: [] as Planned[] };
  const pick = (games: Summary["games"]) => games.filter((g) => latest.has(g.id)).slice(0, VISIBLE_RESULTS);
  const side = (p: Analysis["a"]) => p && { ...p, summary: { ...p.summary, games: pick(p.summary.games) } };
  return { ...analysis, a: side(analysis.a), b: side(analysis.b), h2h: pick(analysis.h2h), h2hRecord, visibleResults: VISIBLE_RESULTS as number | null, planned: [] as Planned[] };
}

export type PublicAnalysis = ReturnType<typeof publicAnalysis>;

/** Ids of the latest results of every club in the newest season of a competition. */
export function latestResults(rows: ReadonlyArray<{ fixture_id: number; season: number | null; kickoff_at: string; status_short: string; home_team_id: number | null; away_team_id: number | null }>) {
  const final = rows.filter((r) => r.status_short === "FT").sort((a, b) => Date.parse(b.kickoff_at) - Date.parse(a.kickoff_at));
  const season = Math.max(...final.map((r) => r.season ?? -Infinity));
  const seen = new Map<number, number>(), ids = new Set<number>();
  for (const r of final) {
    if (r.season !== season) continue;
    const teams = [r.home_team_id, r.away_team_id].filter((id): id is number => id !== null);
    // Both clubs must still have room: otherwise a busy rival would push the limit up.
    if (teams.some((id) => (seen.get(id) ?? 0) >= VISIBLE_RESULTS)) continue;
    teams.forEach((id) => seen.set(id, (seen.get(id) ?? 0) + 1));
    ids.add(r.fixture_id);
  }
  return ids;
}
