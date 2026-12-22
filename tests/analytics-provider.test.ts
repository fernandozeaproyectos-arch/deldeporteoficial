import { expect, test } from "bun:test";
import { buildAnalysis, type AnalysisFilters } from "../src/lib/analytics/football";
import { archiveSnapshot } from "../src/lib/analytics/football.server";
import { normalizeFixture, overdue, phaseOf, planUpdate, toMatch, type ProviderRow } from "../src/lib/analytics/provider";
import { latestResults, publicAnalysis } from "../src/lib/analytics/public-view";

const raw = (over: any = {}) => ({
  fixture: { id: 10, timestamp: 1_790_000_000, status: { short: "FT" }, ...over.fixture },
  league: { id: 262, season: 2026, round: "Apertura - 5", ...over.league },
  teams: over.teams ?? { home: { id: 1, name: "A" }, away: { id: 2, name: "B" } },
  goals: over.goals ?? { home: 2, away: 1 },
  score: over.score ?? { halftime: { home: 1, away: 0 }, fulltime: { home: 2, away: 1 } },
});
const row = (over: any = {}): ProviderRow => {
  const r = normalizeFixture(raw(over));
  if (!r.ok) throw Error(r.reason);
  return r.row;
};

test("a finished match keeps its 90-minute score and its tournament", () => {
  expect(row()).toMatchObject({ home_regulation: 2, away_regulation: 1, half_home: 1, half_away: 0, phase: "apertura", state: "final" });
  const extra = row({ fixture: { id: 11, status: { short: "PEN" } }, goals: { home: 3, away: 3 }, score: { halftime: { home: 0, away: 0 }, fulltime: { home: 1, away: 1 } } });
  expect(toMatch(extra, "2026-12-22T00:00:00Z")).toMatchObject({ status_short: "FT", home_score: 1, away_score: 1 });
});
test("doubtful data is rejected with a reason, never repaired", () => {
  const reason = (over: any) => { const r = normalizeFixture(raw(over)); return r.ok ? "ok" : r.reason; };
  expect(reason({ goals: { home: 4, away: 1 } })).toBe("marcadores contradictorios");
  expect(reason({ score: { fulltime: { home: null, away: null } } })).toBe("terminado sin marcador de los 90 minutos");
  expect(reason({ fixture: { status: { short: "XX" } } })).toBe("estado desconocido: XX");
  expect(reason({ league: { id: 242 } })).toBe("competición no admitida");
  expect(reason({ teams: { home: { id: 1, name: "A" }, away: { id: 1, name: "A" } } })).toBe("equipos no válidos");
  expect(normalizeFixture(null).ok).toBe(false);
  expect(row({ score: { halftime: { home: 3, away: 0 }, fulltime: { home: 2, away: 1 } } }).half_home).toBeNull();
});
test("postponed, awarded and cancelled matches never become results", () => {
  for (const short of ["PST", "CANC", "AWD", "WO", "ABD"]) {
    const m = toMatch(row({ fixture: { status: { short } } }), "2026-12-22T00:00:00Z");
    expect([m.status_short === "FT", m.home_score]).toEqual([false, null]);
  }
});
test("rounds are told apart", () => {
  expect(["Clausura - 3", "Apertura - Semi-finals", "1st Phase - 2", "2nd Phase - 9", "Regular Season - 17", "League Stage - 6", "Round of 16"].map(phaseOf))
    .toEqual(["clausura", "knockout", "apertura", "clausura", "regular", "regular", "knockout"]);
});
test("the update is incremental, repeatable and notices corrections", () => {
  const pending = row({ fixture: { status: { short: "NS" } } });
  const first = planUpdate([], [pending, pending]);
  expect([first.insert.length, first.recalculate]).toEqual([1, []]);
  const final = planUpdate([pending], [row()]);
  expect([final.update.length, final.corrected.length, final.recalculate]).toEqual([1, 0, [262]]);
  const again = planUpdate([row()], [row()]);
  expect([again.unchanged, again.update.length, again.recalculate]).toEqual([1, 0, []]);
  const fixed = planUpdate([row()], [row({ goals: { home: 2, away: 2 }, score: { fulltime: { home: 2, away: 2 } } })]);
  expect(fixed.corrected).toEqual([{ fixture_id: 10, before: "2-1", after: "2-2" }]);
  const back = planUpdate([row()], [pending]);
  expect([back.update.length, back.review.length]).toEqual([0, 1]);
});
test("a match without a result hours later is reported", () => {
  const pending = row({ fixture: { status: { short: "NS" } } });
  const start = Date.parse(pending.kickoff_at);
  expect(overdue([pending, row()], start + 7 * 3_600_000)).toHaveLength(1);
  expect(overdue([pending], start + 3_600_000)).toHaveLength(0);
});
test("asking for every team, rival, venue, window and season cannot rebuild the provider's data", () => {
  const { rows } = archiveSnapshot(140);
  const latest = latestResults(rows);
  const now = Date.parse("2026-12-22T18:00:00Z");
  const teams = [...new Set(rows.map((r) => r.home_team_id!))];
  const seen = { open: new Set<number>(), provider: new Set<number>() };
  for (const season of [undefined, 2025, 2026])
    for (const venue of ["all", "home", "away"] as const)
      for (let i = 0; i < teams.length; i++) {
        // Every ordered neighbour is enough: rows of A do not depend on B, and head-to-heads are covered by both lists.
        const filters: AnalysisFilters = { league: 140, window: 20, venue, season, teamA: teams[i], teamB: teams[(i + 1) % teams.length] };
        const a = buildAnalysis(rows, filters, now);
        for (const kind of ["open", "provider"] as const) {
          const out = publicAnalysis(a, kind, latest);
          for (const g of [...(out.a?.summary.games ?? []), ...(out.b?.summary.games ?? []), ...out.h2h]) seen[kind].add(g.id);
        }
      }
  console.log(`visible: open ${seen.open.size}/${rows.length}, provider ${seen.provider.size}/${rows.length}`);
  expect(seen.open.size / rows.length).toBeGreaterThan(0.9);
  expect(seen.provider.size / rows.length).toBeLessThan(0.1);
});

import { currentSeasonRows, type StoredFixture } from "../src/lib/analytics/provider.server";
import { crestUrl } from "../src/lib/analytics/crests";
import { analyticsPageFilters } from "../src/lib/analytics/query";
import { filterByLeague } from "../src/lib/football-leagues";
import { activeMinutesLeft, quotaInterval } from "../src/lib/football-refresh-policy";

const stored = (i: number, over: Partial<StoredFixture> = {}): StoredFixture => ({
  fixture_id: 5000 + i, league_id: 262, season: 2026, kickoff_at: new Date(Date.parse("2026-10-01T00:00:00Z") + i * 86_400_000).toISOString(),
  status_short: "FT", status_long: "Match Finished", home_team_id: 2283, away_team_id: 2278,
  home_team_name: "Atlas", away_team_name: "Guadalajara Chivas", home_score: 1, away_score: 0, updated_at: "2026-12-11T04:40:02Z", ...over,
});
test("the current season keeps shared team links and hides provider identifiers", () => {
  const out = currentSeasonRows(262, [
    ...Array.from({ length: 40 }, (_, i) => stored(i)),
    stored(90, { status_long: "ESPN: Full Time" }), stored(91, { season: 2025 }),
  ])!;
  expect(out.rows).toHaveLength(40);
  const archive = archiveSnapshot(262).rows.find((r) => r.home_team_name === "Atlas Guadalajara")!;
  expect(out.rows[0].home_team_id).toBe(archive.home_team_id);
  expect(out.rows[0].away_team_name).toBe("Deportivo Guadalajara");
  expect(crestUrl(out.rows[0].away_team_name)).not.toBeNull();
  expect(out.rows.some((r) => r.fixture_id >= 5000 && r.fixture_id < 5100)).toBe(false);
  expect(out.latest.size).toBe(5);
  expect(currentSeasonRows(262, [stored(1)])).toBeNull();
  expect(currentSeasonRows(262, [])).toBeNull();
});
test("short seasons open with five matches unless the reader chooses", () => {
  expect(analyticsPageFilters({ league: 262 }).window).toBe(5);
  expect(analyticsPageFilters({ league: 262, window: 10 }).window).toBe(10);
  expect(analyticsPageFilters({ league: 140 }).window).toBe(10);
});
test("Colombia's filter finds its matches", () => {
  expect(filterByLeague([{ league_id: 239 }, { league_id: 262 }], 242)).toEqual([{ league_id: 239 }]);
});
test("the free quota always lasts the day and a paid plan keeps its pace", () => {
  const start = Date.parse("2026-12-26T00:00:00Z");
  // The busiest possible day: a match under way every single minute.
  const kickoffs = Array.from({ length: 24 }, (_, h) => new Date(start + h * 3_600_000).toISOString());
  let remaining = 97, now = start, calls = 0;
  while (now < start + 86_400_000) {
    const wait = quotaInterval(5, remaining, activeMinutesLeft(kickoffs, now));
    expect(wait).toBeLessThanOrEqual(15);
    remaining--; calls++; now += wait * 60_000;
  }
  expect(remaining).toBeGreaterThanOrEqual(0);
  expect(quotaInterval(5, 7000, 1440)).toBe(5);
  expect(quotaInterval(5, 97, 400)).toBe(5);
  expect(quotaInterval(10, null, 1440)).toBe(10);
  // Overlapping matches are counted once.
  expect(activeMinutesLeft(["2026-12-26T02:00:00Z", "2026-12-26T02:00:00Z"], start)).toBe(140);
});
