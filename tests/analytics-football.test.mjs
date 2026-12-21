import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ANALYTICS_LEAGUES,
  confirmedMatches,
  teamGames,
  summarize,
  buildAnalysis,
} from "../src/lib/analytics/football.ts";
import { analyticsQuery } from "../src/lib/analytics/query.ts";
const now = Date.parse("2026-12-21T18:00:00Z");
const make = (i, over = {}) => ({
  fixture_id: i,
  league_id: 262,
  season: 2026,
  kickoff_at: new Date(now - i * 86400000).toISOString(),
  status_short: "FT",
  home_team_id: 1,
  away_team_id: 2,
  home_team_name: "A",
  away_team_name: "B",
  home_score: 2,
  away_score: 0,
  updated_at: new Date(now - 1000).toISOString(),
  ...over,
});
const base = { league: 262, window: 5, venue: "all" };
test("the requested competitions are prioritized exactly, Colombia uses fixture ID 239", () =>
  assert.deepEqual(
    ANALYTICS_LEAGUES.map((l) => l.id),
    [2, 262, 140, 39, 135, 78, 61, 253, 128, 239],
  ));
test("strict query accepts only supported leagues, windows and bounded IDs", () => {
  assert.equal(analyticsQuery.parse({ league: "239", window: "20" }).window, 20);
  for (const input of [
    { league: 242 },
    { league: 999 },
    { window: 100 },
    { teamA: -1 },
    { venue: "x" },
    { force: 1 },
  ])
    assert.equal(analyticsQuery.safeParse(input).success, false);
});
test("only final regulation games with both IDs and scores; excludes future, duplicates, extra time and penalties", () => {
  const rows = [
    make(1),
    make(1),
    make(2, { home_score: null }),
    make(3, { status_short: "PEN" }),
    make(4, { status_short: "AET" }),
    make(5, { status_short: "1H" }),
    make(-1),
    make(6, { away_team_id: null }),
    make(7, { home_score: -1 }),
    make(8, { home_score: 0, away_score: 0 }),
  ];
  assert.deepEqual(
    confirmedMatches(rows, now).map((r) => r.fixture_id),
    [1, 8],
  );
});
test("orientation, averages, points, scoreless, clean sheets and incomplete samples", () => {
  const rows = confirmedMatches(
    [
      make(1),
      make(2, {
        home_team_id: 2,
        away_team_id: 1,
        home_team_name: "B",
        away_team_name: "A",
        home_score: 3,
        away_score: 1,
      }),
      make(3, { home_score: 0, away_score: 0 }),
    ],
    now,
  );
  const a = summarize(teamGames(rows, 1), 5);
  assert.deepEqual(
    [a.sample, a.wins, a.draws, a.losses, a.gf, a.ga, a.cleanSheets, a.failedToScore, a.pointsAvg],
    [3, 1, 1, 1, 3, 3, 2, 1, 1.33],
  );
  assert.equal(a.winRate, 33.3);
  assert.equal(a.previous, null);
  assert.equal(summarize(teamGames(rows, 1, "away"), 5).losses, 1);
  assert.equal(summarize([], 5).pointsAvg, null);
});
test("prior windows and streaks are chronological and require equal full samples", () => {
  const rows = confirmedMatches(
    Array.from({ length: 10 }, (_, i) =>
      make(i + 1, { home_score: i < 5 ? 2 : 0, away_score: i < 5 ? 0 : 2 }),
    ),
    now,
  );
  const a = summarize(teamGames(rows, 1), 5);
  assert.equal(a.winStreak, 5);
  assert.equal(a.unbeatenStreak, 5);
  assert.equal(a.previous.pointsAvg, 0);
  assert.equal(a.pointsAvg, 3);
});
test("scope, sample ranking and H2H are restricted to the competition and season", () => {
  const rows = [
    ...Array.from({ length: 5 }, (_, i) => make(i + 1)),
    make(10, { league_id: 39 }),
    make(11, { season: 2025 }),
  ];
  const result = buildAnalysis(rows, { ...base, season: 2026, teamA: 1, teamB: 2 }, now);
  assert.equal(result.coverage.matches, 5);
  assert.equal(result.h2h.length, 5);
  assert.equal(result.ranking.length, 2);
  assert.equal(result.ranking[0].team.id, 1);
  assert.equal(result.a.summary.sample, 5);
});
test("pre-match selection uses upcoming fixture and no future or live results", () => {
  const upcoming = make(-1, {
    status_short: "NS",
    home_score: null,
    away_score: null,
    home_team_id: 3,
    away_team_id: 4,
    home_team_name: "C",
    away_team_name: "D",
  });
  const result = buildAnalysis([make(1), upcoming, make(-2)], { ...base, fixture: -1 }, now);
  assert.equal(result.fixture.fixture_id, -1);
  assert.equal(result.a.team.id, 3);
  assert.equal(result.b.team.id, 4);
  assert.equal(result.a.summary.sample, 0);
  assert.equal(result.coverage.matches, 1);
  assert.equal(result.requestedFixtureUnavailable, false);
});
test("partial samples do not qualify for leaderboard; no invented metrics for empty data", () => {
  const result = buildAnalysis([make(1)], { ...base, window: 20 }, now);
  assert.equal(result.ranking.length, 0);
  assert.equal(result.a.summary.sample, 1);
  assert.equal(buildAnalysis([], base, now).a, null);
});
