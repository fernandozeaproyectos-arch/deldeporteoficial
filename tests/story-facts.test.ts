import { describe, expect, test } from "bun:test";
import { clubFacts, zoneTimes, MIN_SAMPLE } from "../src/lib/story-facts";

const now = Date.parse("2026-12-31T12:00:00Z");
const summary = {
  sample: 10, winStreak: 3, unbeatenStreak: 5, gfAvg: 2.1, gaAvg: 0.8,
  games: [{ result: "G" }, { result: "G" }, { result: "G" }, { result: "E" }, { result: "P" }, { result: "G" }] as { result: "G" | "E" | "P" }[],
};
const upcoming = [
  { kickoff_at: "2027-01-10T20:00:00Z", home_team_id: 9, away_team_id: 1, home_team_name: "Sevilla", away_team_name: "Real Madrid" },
  { kickoff_at: "2027-01-04T20:00:00Z", home_team_id: 1, away_team_id: 7, home_team_name: "Real Madrid", away_team_name: "Getafe" },
  { kickoff_at: "2026-12-20T20:00:00Z", home_team_id: 1, away_team_id: 8, home_team_name: "Real Madrid", away_team_name: "Old" },
];

describe("datos propios de una nota", () => {
  test("forma, Power y el próximo partido real del club", () => {
    const f = clubFacts({ id: 1, name: "Real Madrid" }, summary, [{ id: 4 }, { id: 1 }, { id: 9 }], upcoming, now)!;
    expect(f.form).toEqual(["P", "E", "G", "G", "G"]);
    expect(f.power).toEqual({ rank: 2, total: 3 });
    expect(f.next).toEqual({ opponent: "Getafe", home: true, kickoff: "2027-01-04T20:00:00Z" });
  });
  test("sin datos suficientes no se muestra nada", () => {
    expect(clubFacts({ id: 1, name: "X" }, { ...summary, sample: MIN_SAMPLE - 1 }, [], [], now)).toBeNull();
    expect(clubFacts({ id: 1, name: "X" }, null, [], [], now)).toBeNull();
  });
  test("sin Power ni partido próximo, esos datos quedan vacíos en lugar de inventarse", () => {
    const f = clubFacts({ id: 5, name: "Y" }, summary, [{ id: 1 }], upcoming, now)!;
    expect(f.power).toBeNull();
    expect(f.next).toBeNull();
  });
  test("horario en los cinco husos con cambio de día marcado", () => {
    const t = zoneTimes("2027-01-04T20:00:00Z");
    expect(t.map((z) => z.label)).toEqual(["ESP", "L.A.", "CDMX", "NY", "BS AS"]);
    expect(t[0].time).toBe("21:00");
    expect(t[1].time).toBe("12:00");
    expect(zoneTimes("2027-01-04T23:30:00Z")[0].time).toBe("00:30 (+1)");
    expect(zoneTimes("2027-01-04T23:30:00Z")[1].time).toBe("15:30");
  });
});
