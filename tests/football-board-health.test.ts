import { expect, test } from "bun:test";
import { boardFixtures, boardState, pendingBoardFixtures, type Fixture } from "../src/lib/football";
const now = Date.parse("2026-12-20T16:43:00Z");
const minute = 60_000;
function match(id: number, league_id: number, status_short: string, kickoff: number, updated: number): Fixture {
  return {
    fixture_id: id, league_id, league_name: "League", league_logo: null, country: null,
    season: 2026, round: null, kickoff_at: new Date(kickoff).toISOString(),
    status_short, status_long: null, elapsed: null, home_team_name: "Local",
    home_team_logo: null, away_team_name: "Visitante", away_team_logo: null,
    home_score: null, away_score: null, venue: null, updated_at: new Date(updated).toISOString(),
  };
}
test("no muestra como en vivo los datos de una fuente congelada", () => {
  const stale = match(1, 39, "1H", now - 120 * minute, now - 100 * minute);
  const late = match(2, 78, "NS", now - 10 * minute, now - 100 * minute);
  expect(boardState(stale, now)).toBeNull();
  expect(boardState(late, now)).toBeNull();
  expect(pendingBoardFixtures([stale, late], now).map(f => f.fixture_id)).toEqual([1, 2]);
});
test("un partido en curso de otra liga aparece antes de una liga prioritaria próxima", () => {
  const live = match(1, 78, "2H", now - 60 * minute, now - minute);
  const prox = match(2, 39, "NS", now + minute, now - 3 * minute);
  expect(boardFixtures([prox, live], now).map(f => f.fixture_id)).toEqual([1, 2]);
});
test("al restablecerse la fuente, un encuentro vuelve al tablero real", () => {
  const restored = match(1, 135, "HT", now - 45 * minute, now - 2 * minute);
  expect(boardState(restored, now)).toBe("live");
  expect(pendingBoardFixtures([restored], now)).toEqual([]);
});

import { readFileSync as readScoreBar } from "node:fs";
test("barra de marcadores: cada partido lleva a su análisis y la barra vacía a la página de partidos", () => {
  const src = readScoreBar("src/components/ScoreBar.tsx", "utf8");
  expect(src).toContain('to="/analytics/partido/$slug"');
  expect(src).toContain("matchSlug(f.home_team_name, f.away_team_name, f.fixture_id)");
  expect(src.match(/to="\/en-vivo"/g)?.length).toBeGreaterThanOrEqual(3);
});
