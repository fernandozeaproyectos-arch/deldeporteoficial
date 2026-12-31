import { describe, expect, it } from "bun:test";
import { estimate, fixtureFromEspn, goalsFromEspn, matchStatus, numberGoals, voteMonths, voteOptions } from "../src/lib/promesa";

const g = (id: string, at: string, hidden = false) => ({ id, scored_at: at, fixture_id: 1, minute: 10, team: "Al-Nassr", opponent: "X", opponent_logo: null, competition: "SPL", penalty: false, source: "auto" as const, hidden });

describe("promesa", () => {
  it("numera desde la base y salta los ocultos", () => {
    const r = numberGoals(950, [g("b", "2026-02-01T00:00:00Z"), g("a", "2026-01-10T00:00:00Z"), g("c", "2026-01-20T00:00:00Z", true)]);
    expect(r.map((x) => [x.id, x.n])).toEqual([["a", 951], ["b", 952]]);
  });
  it("cuenta goles y penaltis de Cristiano; no autogoles, asistencias, fallos ni tandas", () => {
    const k = (clock: string, type: string, names: string[], extra: Record<string, unknown> = {}) => ({
      type: { type }, clock: { displayValue: clock }, scoringPlay: type !== "penalty---missed",
      participants: names.map((n) => ({ athlete: { id: n === "Cristiano Ronaldo" ? "22774" : "1", displayName: n } })), ...extra,
    });
    const out = goalsFromEspn("9", [
      k("10'", "goal", ["Cristiano Ronaldo"]), k("30'", "penalty---scored", ["Cristiano Ronaldo"]), k("45'+2'", "goal---header", ["Cristiano Ronaldo", "Talisca"]),
      k("50'", "goal", ["João Félix", "Cristiano Ronaldo"]), k("60'", "own-goal", ["Cristiano Ronaldo"]), k("70'", "penalty---missed", ["Cristiano Ronaldo"]),
      k("120'", "penalty---scored", ["Cristiano Ronaldo"], { shootout: true }),
    ]);
    expect(out.map((x) => [x.minute, x.penalty])).toEqual([[10, false], [30, true], [45, false]]);
    expect(new Set(out.map((x) => x.event_key)).size).toBe(3);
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
    const f = (k: string) => ({ fixture_id: 1, league_slug: "ksa.1", kickoff: k, team: "Al-Nassr", opponent: "Y", opponent_logo: null, competition: "SPL", home: true });
    const now = Date.parse("2026-03-01T18:00:00Z");
    expect(matchStatus([f("2026-03-01T17:00:00Z")], now).state).toBe("live");
    expect(matchStatus([f("2026-03-01T20:00:00Z")], now).state).toBe("today");
    expect(matchStatus([f("2026-03-05T20:00:00Z")], now).state).toBe("next");
    expect(matchStatus([], now).state).toBe("none");
    const opts = voteOptions([f("2026-03-01T17:00:00Z"), f("2026-03-05T20:00:00Z")], now);
    expect(opts.map((o) => o.pick)).toEqual(["1", "later"]);
  });
  it("partido visto desde Cristiano y meses de apuesta", () => {
    const ev = (slug: string) => ({ id: "5", date: "2027-03-27T19:45Z", league: { slug, name: "UEFA Nations League" }, competitions: [{ competitors: [
      { homeAway: "home", team: { id: "449", displayName: "Netherlands", logos: [{ href: "l" }] } }, { homeAway: "away", team: { id: "482", displayName: "Portugal" } }] }] });
    const x = fixtureFromEspn("482", ev("uefa.nations"))!;
    expect([x.team, x.opponent, x.home, x.league_slug, x.opponent_logo]).toEqual(["Portugal", "Netherlands", false, "uefa.nations", "l"]);
    expect(fixtureFromEspn("482", ev("club.friendly"))).toBeNull();
    expect(voteMonths(Date.parse("2026-11-15T00:00:00Z")).slice(0, 3)).toEqual(["2026-11", "2026-12", "2027-01"]);
  });
});

describe("cifras de CR7", () => {
  it("suma al desglose de carrera solo los goles posteriores al corte y resume la temporada", async () => {
    const { cr7Stats } = await import("../src/lib/promesa");
    const mk = (id: string, at: string, team: string, opp: string, minute: number, penalty = false, fixture = 1) =>
      ({ id, scored_at: at, fixture_id: fixture, minute, team, opponent: opp, opponent_logo: null, competition: "Saudi Pro League", penalty, source: "auto" as const, n: 0 });
    const goals = [
      mk("a", "2026-10-29T18:00:00Z", "Al-Nassr", "Al Kholood", 66, false, 7), mk("b", "2026-10-29T18:10:00Z", "Al-Nassr", "Al Kholood", 72, false, 7),
      mk("c", "2026-10-29T18:20:00Z", "Al-Nassr", "Al Kholood", 81, true, 7), mk("d", "2027-01-01T17:00:00Z", "Al-Nassr", "Al Hilal", 30, false, 8),
      { ...mk("e", "2027-03-27T20:00:00Z", "Portugal", "Netherlands", 10, false, 9), competition: "UEFA Nations League" },
    ];
    const s = cr7Stats(goals, Date.parse("2027-04-01T00:00:00Z"));
    expect(s.total).toBe(994);
    expect(s.career.find((c) => c.team === "Al-Nassr")!.goals).toBe(146);
    expect(s.portugal).toBe(147);
    expect([s.seasonYear, s.season, s.matches]).toEqual([2027, 2, 2]);
    const old = cr7Stats(goals.slice(0, 3), Date.parse("2026-12-31T00:00:00Z"));
    expect([old.season, old.hatTricks, old.penalties, old.victims[0]]).toEqual([3, 1, 1, ["Al Kholood", 3]]);
    expect(old.byMinute.map((b) => b.goals)).toEqual([0, 0, 0, 0, 2, 1, 0]);
    expect(s.allTime.byCompetition.find(([k]) => k === "Saudi Pro League")![1]).toBe(116);
    expect(s.allTime.byCompetition.find(([k]) => k === "Torneos de selecciones")![1]).toBe(43);
    expect(s.allTime.byMinute[1].goals).toBe(144 + 1);
    expect(old.allTime.byCompetition.reduce((a, [, v]) => a + v, 0)).toBe(992);
  });
});

describe("videos de YouTube", () => {
  it("saca el id de cualquier formato de enlace", async () => {
    const { youtubeId } = await import("../src/lib/promesa");
    expect(youtubeId("https://www.youtube.com/watch?v=xmiZUO_xLU8")).toBe("xmiZUO_xLU8");
    expect(youtubeId("https://youtu.be/mmeLCAP74KA?t=3")).toBe("mmeLCAP74KA");
    expect(youtubeId("https://www.youtube.com/watch?feature=x&v=mmeLCAP74KA")).toBe("mmeLCAP74KA");
    expect(youtubeId("hola")).toBeNull();
  });
});
