import { expect, test } from "bun:test";
import calendar from "../src/lib/analytics/calendar.json";
import { plannedRows, storedPairs } from "../src/lib/analytics/planned.server";
import { archiveSnapshot } from "../src/lib/analytics/football.server";

const now = Date.parse("2026-12-27T14:00:00Z");
test("solo calendario abierto, sin horas ni resultados", () => {
  expect(calendar.license).toBe("CC0-1.0");
  expect((calendar.rows as unknown[][]).every((r) => r.length === 5 && /^20\d\d-\d\d-\d\d$/.test(String(r[2])))).toBe(true);
});
test("nunca ofrece hoy, nada ya jugado y respeta la ventana", () => {
  for (const league of [140, 39, 135, 78, 61]) {
    const rows = plannedRows(league, now, new Set());
    expect(rows.length).toBeGreaterThan(0);
    const season = archiveSnapshot(league).rows.filter((r) => r.season === 2026);
    for (const m of rows) {
      expect(m.date > "2026-12-27" && m.date <= "2027-01-17").toBe(true);
      expect(season.some((r) => r.home_team_name === m.home && r.away_team_name === m.away)).toBe(false);
      // The link opens the comparator with these two clubs.
      expect(season.some((r) => r.home_team_id === m.homeId) && season.some((r) => r.away_team_id === m.awayId)).toBe(true);
    }
  }
  expect(plannedRows(262, now, new Set())).toEqual([]);
});
test("un partido ya guardado por el portal no se repite", () => {
  const first = plannedRows(140, now, new Set())[0]!;
  const stored = storedPairs([{ league_id: 140, home_team_name: first.home, away_team_name: first.away }]);
  expect(plannedRows(140, now, stored).some((m) => m.id === first.id)).toBe(false);
  expect(storedPairs([{ league_id: 140, home_team_name: "Real Betis", away_team_name: "Alaves" }]).has("140|Real Betis Balompié|Deportivo Alavés")).toBe(true);
});
