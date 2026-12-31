import { describe, expect, it } from "bun:test";
import { estimate, fixtureFor, goalsFromEvents, matchStatus, numberGoals, voteMonths } from "../src/lib/promesa";

const g = (id: string, at: string, hidden = false) => ({ id, scored_at: at, fixture_id: 1, minute: 10, team: "Al-Nassr", opponent: "X", opponent_logo: null, competition: "SPL", penalty: false, source: "auto" as const, hidden });

describe("promesa", () => {
  it("numera desde la base y salta los ocultos", () => {
    const r = numberGoals(950, [g("b", "2026-02-01T00:00:00Z"), g("a", "2026-01-10T00:00:00Z"), g("c", "2026-01-20T00:00:00Z", true)]);
    expect(r.map((x) => [x.id, x.n])).toEqual([["a", 951], ["b", 952]]);
  });
  it("cuenta goles normales y penaltis; no autogoles, fallos, tandas ni anulados", () => {
    const ev = (elapsed: number, type: string, detail: string, comments: string | null = null, id = 874) => ({ time: { elapsed, extra: null }, team: { id: 2939 }, player: { id }, type, detail, comments });
    const out = goalsFromEvents(9, [
      ev(10, "Goal", "Normal Goal"), ev(30, "Goal", "Penalty"), ev(40, "Goal", "Own Goal"), ev(50, "Goal", "Missed Penalty"),
      ev(60, "Goal", "Normal Goal"), ev(60, "Var", "Goal cancelled"), ev(120, "Goal", "Penalty", "Penalty Shootout"), ev(70, "Goal", "Normal Goal", null, 1),
    ]);
    expect(out.map((x) => [x.minute, x.penalty])).toEqual([[10, false], [30, true]]);
    expect(new Set(out.map((x) => x.event_key)).size).toBe(2);
  });
  it("estima con ritmo y exige 3 goles", () => {
    const now = Date.parse("2026-03-01T00:00:00Z");
    const goals = numberGoals(990, [g("a", "2026-01-15T00:00:00Z"), g("b", "2026-02-01T00:00:00Z"), g("c", "2026-02-20T00:00:00Z")]);
    const e = estimate(goals, 1000, "2026-01-01", now)!;
    expect(e.perWeek).toBeGreaterThan(0);
    expect(e.date > "2026-03-01").toBe(true);
    expect(estimate(goals.slice(0, 2), 1000, "2026-01-01", now)).toBeNull();
  });
  it("sabe si juega ahora, hoy o después", () => {
    const f = (k: string) => ({ fixture_id: 1, kickoff: k, team: "Al-Nassr", opponent: "Y", opponent_logo: null, competition: "SPL", home: true });
    const now = Date.parse("2026-03-01T18:00:00Z");
    expect(matchStatus([f("2026-03-01T17:00:00Z")], now).state).toBe("live");
    expect(matchStatus([f("2026-03-01T20:00:00Z")], now).state).toBe("today");
    expect(matchStatus([f("2026-03-05T20:00:00Z")], now).state).toBe("next");
    expect(matchStatus([], now).state).toBe("none");
  });
  it("partido visto desde Cristiano y meses de apuesta", () => {
    const x = fixtureFor(27, { fixture: { id: 5, timestamp: 1767225600 }, league: { name: "Nations" }, teams: { home: { id: 9, name: "España", logo: "l" }, away: { id: 27, name: "Portugal" } } })!;
    expect([x.team, x.opponent, x.home]).toEqual(["Portugal", "España", false]);
    expect(voteMonths(Date.parse("2026-11-15T00:00:00Z")).slice(0, 3)).toEqual(["2026-11", "2026-12", "2027-01"]);
  });
});
