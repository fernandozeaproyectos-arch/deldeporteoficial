import { expect, test } from "bun:test";
import { compareCard } from "../src/lib/analytics/compare-card";
import { archiveSnapshot } from "../src/lib/analytics/football.server";
import { describeMatch } from "../src/lib/analytics/match.server";

const fixture = (over = {}) => ({
  fixture_id: 1557529, league_id: 39, season: 2026, round: "Regular Season - 17", venue: "Selhurst Park", kickoff_at: "2026-12-27T19:00:00Z",
  status_short: "2H", status_long: "Second Half" as string | null, home_team_name: "Crystal Palace", away_team_name: "Arsenal",
  home_score: 1 as number | null, away_score: 1 as number | null, ...over,
});
const history = { rows: archiveSnapshot(39).rows, latest: new Set<number>(), open: true, upcoming: [] };
const NOW = Date.parse("2026-12-27T20:10:00Z");
const card = (over = {}) => compareCard(describeMatch(fixture(over), history, NOW))!;

test("the card has both clubs, their latest matches first and every line", () => {
  const c = card();
  expect(c.league).toBe("Premier League");
  expect(c.sides.map((s) => s.name)).toEqual(["Crystal Palace", "Arsenal"]);
  for (const s of c.sides) {
    expect(s.games.length).toBe(5);
    expect(s.games.map((g) => g.date)).toEqual(s.games.map((g) => g.date).sort().reverse());
  }
  expect(c.lines.map((l) => l.label)).toEqual(["Power", "Goles a favor por partido", "Goles en contra por partido", "Más de 2.5 goles", "Ambos anotaron"]);
  expect(c.estimate!.home + c.estimate!.draw + c.estimate!.away).toBe(100);
});
test("goals, minute and final whistle change nothing in the figures", () => {
  expect(card({ home_score: 4, away_score: 0 })).toEqual(card());
  expect(card({ status_short: "FT", status_long: "ESPN: Full Time" })).toEqual(card());
  expect(card({ status_short: "NS", home_score: null, away_score: null })).toEqual(card());
});
test("unknown clubs have no card", () => {
  expect(compareCard(describeMatch(fixture({ home_team_name: "Club Inventado" }), history, NOW))).toBeNull();
});
