import { expect, test } from "bun:test";
import { ANALYTICS_LEAGUES } from "../src/lib/analytics/football";
import { archiveSnapshot } from "../src/lib/analytics/football.server";
import { MATCH_LEAGUES, matchId, matchSlug, roundLabel } from "../src/lib/analytics/match-link";
import { describeMatch } from "../src/lib/analytics/match.server";
import { clubIdentity, upcomingRows } from "../src/lib/analytics/provider.server";
import { latestResults, VISIBLE_RESULTS } from "../src/lib/analytics/public-view";

/** Club names as the provider writes them, season 2026. */
const PROVIDER: Record<number, string> = {
  2: "AEK Athens FC;AS Roma;Arsenal;Aston Villa;Atletico Madrid;Barcelona;Bayern München;Bodo/Glimt;Borussia Dortmund;Club Brugge KV;Como;FC Porto;Fenerbahçe;Feyenoord;Galatasaray;Inter;Lask Linz;Lens;Lille;Liverpool;Manchester City;Manchester United;Napoli;PSV Eindhoven;Paris Saint Germain;RB Leipzig;Real Betis;Real Madrid;Sabah FA;Shakhtar Donetsk;Slavia Praha;Slovan Bratislava;Sporting CP;VfB Stuttgart;Viking;Villarreal",
  39: "Arsenal;Aston Villa;Bournemouth;Brentford;Brighton;Chelsea;Coventry;Crystal Palace;Everton;Fulham;Hull City;Ipswich;Leeds;Liverpool;Manchester City;Manchester United;Newcastle;Nottingham Forest;Sunderland;Tottenham",
  61: "Angers;Auxerre;Estac Troyes;Le Havre;Le Mans;Lens;Lille;Lorient;Lyon;Marseille;Monaco;Nice;Paris FC;Paris Saint Germain;Rennes;Stade Brestois 29;Strasbourg;Toulouse",
  78: "1. FC Köln;1899 Hoffenheim;Bayer Leverkusen;Bayern München;Borussia Dortmund;Borussia Mönchengladbach;Eintracht Frankfurt;FC Augsburg;FC Schalke 04;FSV Mainz 05;Hamburger SV;RB Leipzig;SC Freiburg;SC Paderborn 07;SV Elversberg;Union Berlin;VfB Stuttgart;Werder Bremen",
  135: "AC Milan;AS Roma;Atalanta;Bologna;Cagliari;Como;Fiorentina;Frosinone;Genoa;Inter;Juventus;Lazio;Lecce;Monza;Napoli;Parma;Sassuolo;Torino;Udinese;Venezia",
  140: "Alaves;Athletic Club;Atletico Madrid;Barcelona;Celta Vigo;Deportivo La Coruna;Elche;Espanyol;Getafe;Levante;Malaga;Osasuna;Racing Santander;Rayo Vallecano;Real Betis;Real Madrid;Real Sociedad;Sevilla;Valencia;Villarreal",
};
const fixture = (over = {}) => ({
  fixture_id: 1234567, league_id: 140, season: 2026, round: "Regular Season - 18", venue: "Estadio", kickoff_at: "2026-12-20T20:00:00Z",
  status_short: "NS", status_long: null as string | null, home_team_name: "Barcelona", away_team_name: "Real Madrid",
  home_score: null as number | null, away_score: null as number | null, ...over,
});
const open = (league: number) => ({ rows: archiveSnapshot(league).rows, latest: new Set<number>(), open: true, upcoming: [] });
const NOW = Date.parse("2026-12-19T12:00:00Z");

test("every provider club is matched with exactly one current club of the archive", () => {
  for (const [id, list] of Object.entries(PROVIDER)) {
    const league = Number(id);
    const current = new Set(archiveSnapshot(league).rows.filter((r) => r.season === 2026).flatMap((r) => [r.home_team_id, r.away_team_id]));
    const found = list.split(";").map((name) => {
      const club = clubIdentity(league)(name);
      expect(club ? "ok" : `${league} ${name}`).toBe("ok");
      return club!.id;
    });
    expect(new Set(found)).toEqual(current as Set<number>);
    expect(new Set(found).size).toBe(found.length);
  }
});
test("an unknown club is never guessed", () => {
  expect(clubIdentity(140)("Real Madrid Castilla")).toBeNull();
  const row = { ...fixture({ home_team_name: "Desconocido" }), home_team_id: 1, away_team_id: 2, updated_at: "2026-12-19T00:00:00Z" };
  expect(upcomingRows([row])).toEqual([]);
  expect(describeMatch(fixture({ home_team_name: "Desconocido" }), open(140), NOW).analysis).toBeNull();
});
test("addresses: the final number identifies the match", () => {
  expect(MATCH_LEAGUES).toEqual(new Set(ANALYTICS_LEAGUES.map((l) => l.id)));
  expect(matchSlug("Atlético de Madrid", "FK Bodø/Glimt", 987)).toBe("atletico-de-madrid-vs-fk-bodo-glimt-987");
  expect(matchId("barcelona-vs-real-madrid-987")).toBe(987);
  for (const bad of ["", "barcelona", "x-0", "1e9", "a-9999999999999999", "../1"]) expect(matchId(bad) === null || bad === "../1").toBe(true);
  expect(roundLabel("Regular Season - 18")).toBe("Jornada 18");
  expect(roundLabel("Apertura - Final")).toBeNull();
});
test("a finished match is described only with earlier matches", () => {
  // Archive dates have no time: the same day is excluded, including this very match.
  const own = archiveSnapshot(140).rows.filter((r) => r.season === 2026).sort((a, b) => b.kickoff_at.localeCompare(a.kickoff_at))[0];
  const played = fixture({ kickoff_at: own.kickoff_at.slice(0, 10) + "T20:00:00Z", status_short: "FT", home_team_name: own.home_team_name, away_team_name: own.away_team_name, home_score: own.home_score, away_score: own.away_score });
  const d = describeMatch(played, open(140), Date.parse("2026-12-25T00:00:00Z"));
  expect(d.match.state).toBe("final");
  expect(d.analysis!.coverage.last! < own.kickoff_at.slice(0, 10)).toBe(true);
  expect([...d.analysis!.a!.summary.games, ...d.analysis!.h2h].some((g) => g.id === own.fixture_id)).toBe(false);
  expect(d.analysis!.a!.team.name).toBe(own.home_team_name);
  // The result itself changes nothing in the estimate.
  const other = describeMatch({ ...played, home_score: 9, away_score: 0 }, open(140), Date.parse("2026-12-25T00:00:00Z"));
  expect(other.estimate).toEqual(d.estimate);
});
test("the estimate adds up to 100 and needs enough matches of both clubs", () => {
  const e = describeMatch(fixture(), open(140), NOW).estimate!;
  expect(e.home + e.draw + e.away).toBe(100);
  expect(e.home).toBeGreaterThan(e.away);
  const early = describeMatch(fixture({ kickoff_at: "2025-08-20T20:00:00Z", season: 2025 }), open(140), NOW);
  expect(early.estimate).toBeNull();
});
test("states: postponed, a started match is not a result and a backup final says so", () => {
  const state = (over: object) => describeMatch(fixture(over), null, Date.parse("2026-12-20T21:00:00Z")).match;
  expect(state({ status_short: "PST" }).state).toBe("off");
  expect(state({ status_short: "1H", home_score: 1, away_score: 0 })).toMatchObject({ state: "started", score: null });
  expect(state({ status_short: "FT", status_long: "ESPN: Full Time", home_score: 1, away_score: 0 })).toMatchObject({ state: "final", score: [1, 0], backup: true });
  expect(state({ status_short: "PEN", home_score: 1, away_score: 1 })).toMatchObject({ state: "final", score: [1, 1], decided: "Se definió en penales" });
});
test("with provider data, browsing every match reveals no more than the latest results of each club", () => {
  const rows = archiveSnapshot(262).rows;
  const latest = latestResults(rows);
  const seen = new Set<number>();
  for (const r of rows.slice(-120)) {
    const d = describeMatch(fixture({ league_id: 262, season: r.season, kickoff_at: r.kickoff_at, home_team_name: r.home_team_name, away_team_name: r.away_team_name }), { rows, latest, open: false, upcoming: [] }, NOW);
    for (const g of [...(d.analysis?.a?.summary.games ?? []), ...(d.analysis?.b?.summary.games ?? []), ...(d.analysis?.h2h ?? [])]) seen.add(g.id);
  }
  expect([...seen].every((id) => latest.has(id))).toBe(true);
  expect(seen.size).toBeLessThanOrEqual(latest.size);
  expect(VISIBLE_RESULTS).toBe(5);
});
