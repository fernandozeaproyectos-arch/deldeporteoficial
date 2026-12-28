import { describe, expect, test } from "bun:test";
import catalog from "../src/lib/profiles/catalog.json";
import { CLUBS } from "../src/lib/profiles/clubs";
import { score, typos } from "../src/lib/profiles/search";
import { ageOn, directory, isAbout, nearlyComplete, pointsPath, searchProfiles, squadFigures, squadOf, standings } from "../src/lib/profiles/profiles.server";
import { joinSpells } from "../src/components/profiles/Career";
import { archiveSnapshot } from "../src/lib/analytics/football.server";
import { PROVIDER_LEAGUES } from "../src/lib/analytics/football";

const players = Object.values(catalog.players) as any[];
const match = (h: number, a: number, hs: number | null, as: number | null, day = 1, status = "FT") => ({ fixture_id: h * 100 + a, league_id: 140, season: 2026, home_team_id: h, away_team_id: a, home_team_name: "E" + h, away_team_name: "E" + a, home_score: hs, away_score: as, status_short: status, kickoff_at: `2026-09-0${day}T12:00:00Z` }) as any;

describe("catálogo de perfiles", () => {
  test("cada club usa el nombre de Analytics y una dirección única", () => {
    expect(new Set(CLUBS.map((c) => c.slug)).size).toBe(CLUBS.length);
    for (const c of CLUBS.filter((x) => !PROVIDER_LEAGUES.has(x.league)))
      expect(archiveSnapshot(c.league).rows.some((r) => r.home_team_name === c.name), c.slug).toBe(true);
  });
  test("ningún menor, direcciones únicas y sin datos económicos ni fotos", () => {
    expect(new Set(players.map((p) => p.slug)).size).toBe(players.length);
    expect(players.every((p) => ageOn(p.born, Date.parse(catalog.retrieved)) >= 18)).toBe(true);
    expect(/salar|value|market|foto|image|photo/i.test(Object.keys(players[0]).join())).toBe(false);
  });
  test("la nacionalidad principal es la deportiva", () => {
    const of = (slug: string) => players.find((p) => p.slug === slug).countries[0];
    expect([of("vinicius-junior"), of("rodrygo"), of("kylian-mbappe"), of("jude-bellingham"), of("denzel-dumfries")]).toEqual(["Brasil", "Brasil", "Francia", "Inglaterra", "Países Bajos"]);
  });
  test("una plantilla incompleta no se publica", () => {
    expect(squadOf("real-madrid")!.length).toBeGreaterThan(20);
    expect(squadOf("millonarios")).toBeNull();
    // Most of the squad is known: it is listed, without averages.
    expect(squadOf("al-nassr")!.some((p) => p.slug === "cristiano-ronaldo")).toBe(true);
    expect([nearlyComplete("al-nassr"), nearlyComplete("sao-paulo"), nearlyComplete("flamengo")]).toEqual([false, false, true]);
    expect(directory().flatMap((g) => g.clubs).length).toBe(CLUBS.length);
  });
});
describe("cálculos", () => {
  const rows = [match(1, 2, 2, 0, 1), match(2, 1, 1, 1, 2), match(3, 1, 0, 1, 3), match(2, 3, 9, 0, 4, "NS"), match(3, 2, null, null, 5)];
  test("la tabla solo cuenta partidos terminados", () => {
    expect(standings(rows).map((r) => [r.id, r.played, r.points, r.gf, r.ga])).toEqual([[1, 3, 7, 4, 1], [2, 2, 1, 1, 3], [3, 1, 0, 0, 1]]);
  });
  test("los puntos se suman en orden de fecha", () => expect(pointsPath([...rows].reverse(), 1)).toEqual([3, 4, 7]));
  test("la edad cambia el día del cumpleaños", () => {
    expect(ageOn("1998-12-20", Date.parse("2026-12-19T12:00:00Z"))).toBe(27);
    expect(ageOn("1998-12-20", Date.parse("2026-12-20T12:00:00Z"))).toBe(28);
  });
  test("las franjas de edad suman la plantilla", () => {
    for (const c of CLUBS) { const s = squadOf(c.slug); if (s) expect(squadFigures(s).bands.reduce((a, b) => a + b.count, 0)).toBe(s.length); }
  });
  test("etapas seguidas en un club se unen", () => {
    const e = (team: string, from: number, to: number | null) => ({ team, from, to, national: false });
    expect(joinSpells([e("PSG", 2017, 2018), e("PSG", 2018, 2024), e("RM", 2024, null)])).toEqual([e("PSG", 2017, 2024), e("RM", 2024, null)]);
  });
});
describe("buscador y noticias", () => {
  const first = (q: string) => { const r = searchProfiles(q); return r.players[0]?.slug ?? r.clubs[0]?.slug; };
  test("tolera acentos, errores y apodos", () => {
    expect(["mbape", "belingham", "vinicus"].map(first)).toEqual(["kylian-mbappe", "jude-bellingham", "vinicius-junior"]);
    expect(["barsa", "real madrd", "rayados", "chivas"].map((q) => searchProfiles(q).clubs[0]?.slug)).toEqual(["barcelona", "real-madrid", "monterrey", "chivas"]);
    expect(searchProfiles("zzzzqq")).toEqual({ clubs: [], players: [], leagues: [] });
    expect(score("a", ["América"])).toBe(0);
    expect(typos("mbape", "mbappe", 2)).toBe(1);
  });
  test("una noticia solo se asocia si nombra al jugador sin duda", () => {
    const p = players.find((x) => x.slug === "kylian-mbappe"), v = players.find((x) => x.slug === "vinicius-junior");
    expect(isAbout(p, "Kylian Mbappé firma un doblete")).toBe(true);
    expect(isAbout(p, "Mbappé rescata al Real Madrid")).toBe(true);
    expect(isAbout(p, "Ethan Mbappé brilla con el Lille")).toBe(false);
    expect(isAbout(p, "Mbappé, protagonista del Lille contra el Real Madrid")).toBe(false);
    expect(isAbout(v, "Junior de Barranquilla ganó al Real Cartagena")).toBe(false);
  });
});

describe("clubs board", () => {
  test("supporters' names and duels point to real clubs", async () => {
    const { DUELS, fanName } = await import("../src/lib/profiles/clubs");
    for (const slug of DUELS.flat()) expect(CLUBS.some((c) => c.slug === slug)).toBe(true);
    expect(["Deportivo Guadalajara", "FC Internazionale Milano", "Villarreal", "Levante UD", "FC Porto"].map(fanName)).toEqual(["Chivas", "Inter", "Villarreal", "Levante", "Porto"]);
  });
});
