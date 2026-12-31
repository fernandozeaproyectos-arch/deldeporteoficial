import { describe, expect, test } from "bun:test";
import { combinedAverage, implied, isUsSport, METRICS, AXES, percentiles, power, ranks, streakValue, teamStar, type UsTeam } from "@/lib/analytics/us-sports";
import { commonsThumbUrl } from "@/lib/analytics/us-sports.server";

const team = (abbr: string, pct: number, pf: number | null, pa: number | null, extra: Partial<UsTeam> = {}): UsTeam => ({
  id: abbr, abbr, name: abbr, short: abbr, color: "#000", logo: "", group: "A",
  wins: 0, losses: 0, ties: 0, games: 0, pct, record: "", seed: null, behind: null,
  streak: null, home: null, road: null, lastTen: null, clincher: null,
  stats: { pf, pa }, ...extra,
});

describe("analytics de NFL, NBA y MLB", () => {
  test("reconoce solo los tres deportes", () => {
    expect(isUsSport("nfl")).toBe(true);
    expect(isUsSport("mlb")).toBe(true);
    expect(isUsSport("futbol")).toBe(false);
  });

  test("cada eje del radar existe entre los indicadores del deporte", () => {
    for (const sport of ["nfl", "nba", "mlb"] as const) {
      const ids = new Set(METRICS[sport].map((m) => m.id));
      expect(AXES[sport]).toHaveLength(6);
      for (const axis of AXES[sport]) expect(ids.has(axis.id)).toBe(true);
    }
  });

  test("percentiles y puestos respetan los indicadores donde menos es mejor", () => {
    const teams = [team("A", 0.5, 30, 18), team("B", 0.5, 20, 25), team("C", 0.5, 25, 20)];
    expect(percentiles(teams, { id: "pf" }).get("A")).toBe(100);
    expect(percentiles(teams, { id: "pf" }).get("B")).toBe(0);
    expect(percentiles(teams, { id: "pa", lower: true }).get("A")).toBe(100);
    expect(ranks(teams, { id: "pa", lower: true }).get("B")).toBe(3);
    expect(ranks(teams, { id: "pf" }).get("C")).toBe(2);
  });

  test("los empates comparten puesto y un dato faltante queda vacío", () => {
    const teams = [team("A", 0.5, 20, 0), team("B", 0.5, 20, 0), team("C", 0.5, null, 0)];
    expect(ranks(teams, { id: "pf" }).get("A")).toBe(1);
    expect(ranks(teams, { id: "pf" }).get("B")).toBe(1);
    expect(percentiles(teams, { id: "pf" }).get("C")).toBeNull();
  });

  test("Power DelDeporte pone arriba al que gana más y por más", () => {
    const rows = power([team("MAL", 0.2, 17, 27, { streak: "L4" }), team("TOP", 0.85, 30, 18, { streak: "W5" }), team("MED", 0.5, 22, 22)]);
    expect(rows.map((r) => r.team.abbr)).toEqual(["TOP", "MED", "MAL"]);
    expect(rows[0]!.score).toBe(100);
    expect(rows[2]!.score).toBe(0);
  });

  test("rachas y promedio combinado", () => {
    expect(streakValue("W3")).toBe(3);
    expect(streakValue("L2")).toBe(-2);
    expect(streakValue(null)).toBe(0);
    const avg = combinedAverage(team("H", 0.5, 28, 20), team("V", 0.5, 22, 24))!;
    expect(avg.home).toBe(26);
    expect(avg.away).toBe(21);
    expect(avg.total).toBe(47);
    expect(combinedAverage(team("H", 0.5, null, 20), team("V", 0.5, 22, 24))).toBeNull();
  });

  test("la figura de un equipo es su mejor puesto entre los líderes", () => {
    const leaders = [
      { id: "a", label: "A", digits: 0, leaders: [{ athlete: { id: "1", name: "Uno", position: null }, team: "X", value: 9, photo: null }, { athlete: { id: "2", name: "Dos", position: null }, team: "Y", value: 8, photo: null }] },
      { id: "b", label: "B", digits: 0, leaders: [{ athlete: { id: "3", name: "Tres", position: null }, team: "Y", value: 7, photo: null }] },
    ];
    expect(teamStar({ leaders }, "Y")!.leader.athlete.name).toBe("Tres");
    expect(teamStar({ leaders }, "Z")).toBeNull();
  });

  test("probabilidad implícita de la cuota americana", () => {
    expect(implied("+150")).toBeCloseTo(40, 5);
    expect(implied("-200")).toBeCloseTo(66.667, 2);
    expect(implied(null)).toBeNull();
    expect(implied("EVEN")).toBeNull();
  });

  test("miniatura de Commons con la ruta MD5 y un ancho estándar", () => {
    expect(commonsThumbUrl("Jordan Love (2019).png", 330)).toBe(
      "https://upload.wikimedia.org/wikipedia/commons/thumb/f/fe/Jordan_Love_(2019).png/330px-Jordan_Love_(2019).png",
    );
  });
});
