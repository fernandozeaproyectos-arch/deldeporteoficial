import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ANALYTICS_LEAGUES,
  confirmedMatches,
  teamGames,
  summarize,
  buildAnalysis,
  leagueBaseline,
} from "../src/lib/analytics/football.ts";
import { outcome, powerRanking } from "../src/lib/analytics/power.ts";
import { impliedProbability } from "../src/lib/analytics/odds.ts";
import { analyticsQuery, analyticsPageSearch, analyticsPageFilters } from "../src/lib/analytics/query.ts";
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
    [2, 3, 848, 262, 140, 39, 135, 78, 61, 253, 128, 239, 71, 13, 11, 307],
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

test("the canonical page has no forced query parameters; valid supplied filters are retained", () => {
  assert.deepEqual(analyticsPageSearch({}), {});
  assert.deepEqual(analyticsPageSearch({ league: "262", window: "10", utm_source: "test" }), { league: 262, window: 10 });
  assert.deepEqual(analyticsPageSearch({ window: 99 }), {});
  assert.deepEqual(analyticsQuery.parse(analyticsPageSearch({})), { league: 2, window: 10, venue: "all" });
});

test("radar frequencies use only confirmed scores and half-time denominators", () => {
  const games = confirmedMatches([
    make(1,{home_score:2,away_score:1,half_home:1,half_away:0}),
    make(2,{home_score:0,away_score:0,half_home:0,half_away:0}),
    make(3,{home_score:1,away_score:1,half_home:null,half_away:null}),
    make(4,{home_score:3,away_score:0,half_home:0,half_away:0}),
    make(5,{home_score:1,away_score:0,half_home:2,half_away:0}),
  ],now);
  const s = summarize(teamGames(games,1),5);
  assert.equal(s.bothScoredRate,40);
  assert.equal(s.over25Rate,40);
  assert.equal(s.drawRate,40);
  assert.equal(s.halfSample,3);
  assert.equal(s.firstHalfGoalRate,33.3);
  assert.equal(s.secondHalfGoalRate,66.7);
  const data=buildAnalysis(games,base,now);
  assert.equal(data.radar.find(x=>x.id==="over25").entries.length,2);
  assert.equal(data.radar.find(x=>x.id==="firstHalf").entries.length,0);
});

test("the isolated beta provides all licensed archives with matching coverage and no upcoming games", async () => {
  const { archiveSnapshot,getFootballAnalytics }=await import("../src/lib/analytics/football.server.ts");
  const { ARCHIVE_COVERAGE }=await import("../src/lib/analytics/archive-catalog.ts");
  let total=0;
  const oldFetch=globalThis.fetch;
  globalThis.fetch=()=>{throw Error("Analytics archive must not call any provider")};
  try {
    for(const league of ANALYTICS_LEAGUES) {
      const {rows,info}=archiveSnapshot(league.id);
      assert.ok(["CC0-1.0", "CC0-1.0 + CC-BY-4.0", "CC-BY-SA-4.0"].includes(info.license));
      assert.ok(info.sources.every(x=>(/^(en|fr)\.wikipedia\.org$/.test(x.repo) && x.license === "CC-BY-SA-4.0" && info.license === "CC-BY-SA-4.0" && /^\d+$/.test(x.blob)) || /^[0-9a-f]{40}$/.test(x.blob) && (x.repo.startsWith("openfootball/") || (x.repo === "marksixdata/football-basketball-results" && x.license === "CC-BY-4.0"))));
      assert.ok(rows.length>0);
      assert.equal(new Set(rows.map(x=>x.fixture_id)).size,rows.length);
      for(const row of rows) {
        assert.equal(row.status_short,"FT");
        assert.ok(row.home_team_id!==row.away_team_id);
        assert.ok(Number.isInteger(row.home_score)&&row.home_score>=0);
        assert.ok(Number.isInteger(row.away_score)&&row.away_score>=0);
      }
      const data=await getFootballAnalytics({league:league.id,window:5,venue:"all"});
      assert.equal(data.coverage.matches,ARCHIVE_COVERAGE[league.id].matches);
      assert.equal(data.coverage.last.slice(0,10),ARCHIVE_COVERAGE[league.id].last);
      assert.equal(data.upcoming.length,0);
      assert.equal(data.archive.license,info.license);
      assert.equal(data.radar.length,10);
      assert.ok(data.radar.every(x=>x.entries.every(v=>v.sample===5)));
      total+=rows.length;
    }
  } finally {globalThis.fetch=oldFetch;}
  // The weekly update adds matches; it must never lose any.
  assert.ok(total>=5888);
  assert.equal(total,Object.values(ARCHIVE_COVERAGE).reduce((n,x)=>n+x.matches,0));
});

test("page render accepts tracking parameters and preserves valid filters even when others are invalid", () => {
  assert.deepEqual(analyticsPageFilters({ utm_source: "chatgpt.com" }), { league: 2, window: 10, venue: "all" });
  assert.deepEqual(analyticsPageFilters({ league: "262", window: "10", utm_source: "chatgpt.com", fbclid: "abc", venue: "home", teamA: -1 }), { league: 262, window: 10, venue: "home" });
  assert.deepEqual(analyticsPageFilters({ league: 999, window: 99, utm_campaign: "test" }), { league: 2, window: 10, venue: "all" });
  assert.equal(analyticsQuery.safeParse({ utm_source: "chatgpt.com" }).success, false);
});

test("updated European competitions use licensed, deduplicated recent rows with valid half-time scores", async () => {
  const { archiveSnapshot } = await import("../src/lib/analytics/football.server.ts");
  for (const id of [2, 39, 61, 78, 135, 140]) {
    const { rows, info } = archiveSnapshot(id);
    assert.equal(info.license, "CC0-1.0 + CC-BY-4.0");
    assert.ok(info.sources.some(s => s.repo === "marksixdata/football-basketball-results" && s.license === "CC-BY-4.0"));
    assert.ok(rows.some(r => r.season === 2026 && r.kickoff_at.startsWith("2026-12")));
    assert.equal(new Set(rows.map(r => `${r.kickoff_at}/${r.home_team_id}/${r.away_team_id}`)).size, rows.length);
    for (const r of rows) if (r.half_home != null && r.half_away != null) {
      assert.ok(r.half_home <= r.home_score && r.half_away <= r.away_score);
    }
  }
  for (const id of [262, 128, 239, 253]) assert.equal(archiveSnapshot(id).info.license, "CC0-1.0");
});

test("league baseline counts observed scorelines and goal lines, with venue-aware clean sheets", () => {
  const rows = confirmedMatches([
    make(1, { home_score: 2, away_score: 0 }),
    make(2, { home_score: 1, away_score: 1 }),
    make(3, { home_score: 0, away_score: 6 }),
    make(4, { home_score: 3, away_score: 0 }),
  ], now);
  const all = leagueBaseline(rows);
  assert.deepEqual([all.matches, all.goalsAvg, all.homeWinRate, all.drawRate, all.awayWinRate], [4, 3.25, 50, 25, 25]);
  assert.equal(all.bothScoredRate, 25);
  assert.deepEqual(all.lines.map((l) => l.rate), [100, 100, 50, 25, 25]);
  assert.equal(all.scores[0][5], 1);
  assert.equal(all.scores.flat().reduce((a, b) => a + b, 0), 4);
  assert.deepEqual(["all", "home", "away"].map((v) => leagueBaseline(rows, v).cleanSheetRate), [37.5, 50, 25]);
  assert.equal(leagueBaseline([]).goalsAvg, null);
});

test("rankings exclude teams absent from the latest season and disclose ties", () => {
  const rows = [
    ...Array.from({ length: 5 }, (_, i) => make(i + 1)),
    ...Array.from({ length: 5 }, (_, i) => make(i + 300, { season: 2025, home_team_id: 8, away_team_id: 9, home_team_name: "Old", away_team_name: "Older", home_score: 9 })),
  ];
  const data = buildAnalysis(rows, base, now);
  for (const m of data.radar) assert.ok(m.entries.every((e) => [1, 2].includes(e.team.id)));
  assert.equal(data.radar.find((m) => m.id === "over25").leaders, 2);
  assert.equal(data.radar.find((m) => m.id === "form").leaders, 1);
  assert.equal(data.radar.find((m) => m.id === "firstHalf").leaders, 0);
  assert.ok(buildAnalysis(rows, { ...base, season: 2025 }, now).radar[0].entries.some((e) => e.team.id === 8));
});

test("markets count only settled games and split compares home A with away B", () => {
  const rows = [
    make(1, { home_score: 2, away_score: 1, half_home: 0, half_away: 1 }),
    make(2, { home_score: 0, away_score: 0, half_home: null, half_away: null }),
    make(3, { home_team_id: 2, away_team_id: 1, home_team_name: "B", away_team_name: "A", home_score: 4, away_score: 0, half_home: 2, half_away: 0 }),
  ];
  const at = (venue) => {
    const d = buildAnalysis(rows, { ...base, venue, teamA: 1, teamB: 2 }, now);
    return { d, m: Object.fromEntries(d.markets.map((x) => [x.id, x])) };
  };
  const { m } = at("all");
  assert.deepEqual(m.over25.a, { hits: 2, of: 3, rate: 66.7 });
  assert.deepEqual(m.winDraw.a, { hits: 2, of: 3, rate: 66.7 });
  assert.deepEqual(m.htWin.b, { hits: 2, of: 2, rate: 100 });
  assert.equal(m.over25.leagueA, 66.7);
  const split = at("split");
  assert.equal(split.d.a.summary.sample, 2);
  assert.equal(split.d.b.summary.sample, 2);
  assert.ok(split.d.a.summary.games.every((g) => g.venue === "home"));
  assert.ok(split.d.b.summary.games.every((g) => g.venue === "away"));
  assert.deepEqual([split.m.win.leagueA, split.m.win.leagueB], [66.7, 0]);
  assert.equal(split.d.baseline.cleanSheetRate, at("all").d.baseline.cleanSheetRate);
});

test("implied probability parses decimal and signed American prices only", () => {
  assert.equal(impliedProbability("2"), 0.5);
  assert.equal(impliedProbability("1,25"), 0.8);
  assert.equal(impliedProbability("+150"), 0.4);
  assert.equal(impliedProbability("-150"), 0.6);
  for (const bad of ["", "1", "0.5", "150", "-50", "abc", "1e3", "2.5.1"]) assert.equal(impliedProbability(bad), null, bad);
});

test("display names are uniform and never merge two clubs", async () => {
  const { archiveSnapshot, displayName } = await import("../src/lib/analytics/football.server.ts");
  assert.equal(displayName(2, "Real Madrid CF (ESP)"), "Real Madrid");
  assert.equal(displayName(253, "Los Angeles FC"), "Los Angeles FC");
  assert.equal(displayName(61, "Paris FC"), "Paris FC");
  for (const { id } of ANALYTICS_LEAGUES) {
    const names = new Map();
    for (const r of archiveSnapshot(id).rows) for (const [k, n] of [[r.home_team_id, r.home_team_name], [r.away_team_id, r.away_team_name]]) names.set(k, n);
    assert.equal(new Set(names.values()).size, names.size, String(id));
  }
});

test("the sortable table lists every ranked team and agrees with the radar", () => {
  const data = buildAnalysis(Array.from({ length: 5 }, (_, i) => make(i + 1)), base, now);
  assert.equal(data.table.length, 2);
  for (const m of data.radar) for (const e of m.entries) assert.equal(data.table.find((t) => t.team.id === e.team.id).values[m.id], e.value);
  assert.equal(data.table[0].values.firstHalf, null);
});

test("season outlook is reproducible, adds up and only covers current seasons", async () => {
  const { seasonOutlook, archiveSnapshot } = await import("../src/lib/analytics/football.server.ts");
  const { buildLeague } = await import("../scripts/build-analytics-outlook.ts");
  const { OUTLOOK_RULES } = await import("../src/lib/analytics/outlook-model.ts");
  const stored = JSON.parse(readFileSync("src/lib/analytics/outlook.json", "utf8"));
  // Fails when an archive is updated without regenerating the outlook.
  assert.deepEqual(buildLeague(61), stored[61]);
  const near = (rows, key, total) => assert.ok(Math.abs(rows.reduce((n, r) => n + r[key], 0) - total) < 1.5, key);
  for (const { id } of ANALYTICS_LEAGUES) {
    const o = seasonOutlook(id);
    const rule = OUTLOOK_RULES[id];
    assert.equal(o !== null, id in OUTLOOK_RULES);
    if (!o) continue;
    const { rows } = archiveSnapshot(id);
    assert.equal(o.asOf, rows.map((r) => r.kickoff_at.slice(0, 10)).sort().at(-1));
    near(o.rows, "title", 100);
    near(o.rows, "top", rule.kind === "league" ? 400 : 800);
    near(o.rows, "down", rule.kind === "league" ? rule.relegated * 100 : 1200);
    for (const r of o.rows) {
      const games = rows.filter((m) => m.season === o.season && [m.home_team_id, m.away_team_id].includes(o.ids[r.name]));
      assert.equal(games.length, r.played, r.name);
      const points = games.reduce((n, m) => n + (m.home_score === m.away_score ? 1 : (m.home_score > m.away_score) === (m.home_team_id === o.ids[r.name]) ? 3 : 0), 0);
      assert.equal(points, r.points, r.name);
      assert.ok(r.expected >= r.points);
    }
  }
});

test("a decided season gives certain outcomes", async () => {
  const { simulate } = await import("../src/lib/analytics/outlook-model.ts");
  const teams = ["A", "B", "C", "D", "E", "F"];
  const results = teams.flatMap((h, i) => teams.filter((a) => a !== h).map((a) => ({ season: 1, date: "2026-01-01", home: h, away: a, hg: i < teams.indexOf(a) ? 2 : 0, ag: i < teams.indexOf(a) ? 0 : 1 })));
  const rows = simulate(results, 1, { kind: "league", relegated: 1, playoff: 1 }, 50);
  assert.deepEqual(rows.filter((r) => r.title).map((r) => [r.name, r.title]), [["A", 100]]);
  assert.deepEqual(rows.filter((r) => r.down).map((r) => [r.name, r.down]), [["F", 100]]);
  assert.deepEqual(rows.filter((r) => r.playoff).map((r) => r.name), ["E"]);
});

test("every club of the archives has a crest, except two without a verified one", async () => {
  const { archiveSnapshot } = await import("../src/lib/analytics/football.server.ts");
  const { crestUrl } = await import("../src/lib/analytics/crests.ts");
  const missing = new Set(ANALYTICS_LEAGUES.flatMap(({ id }) => archiveSnapshot(id).rows.flatMap((r) => [r.home_team_name, r.away_team_name])).filter((n) => !crestUrl(n)));
  assert.deepEqual([...missing].sort(), ["Envigado FC", "La Equidad"]);
});

/** Double round robin: club 1 beats everyone 3-0, club 6 always loses, the rest draw 1-1. */
const tournament = () => {
  let i = 0;
  const rows = [];
  for (let h = 1; h <= 6; h++)
    for (let a = 1; a <= 6; a++) {
      if (h === a) continue;
      const [home_score, away_score] = h === 1 || a === 6 ? [3, 0] : a === 1 || h === 6 ? [0, 3] : [1, 1];
      rows.push(make(++i, { home_team_id: h, away_team_id: a, home_team_name: "T" + h, away_team_name: "T" + a, home_score, away_score }));
    }
  return rows;
};
test("power ranking orders clubs by strength, keeps 100 as average and needs a minimum sample", () => {
  const rows = powerRanking(confirmedMatches(tournament(), now));
  assert.equal(rows[0].name, "T1");
  assert.equal(rows.at(-1).name, "T6");
  assert.ok(rows[0].attack > 100 && rows[0].defence > 100 && rows.at(-1).attack < 100 && rows.at(-1).defence < 100);
  assert.ok(rows.every((r) => r.power > 0 && r.power < 100 && r.sample === 10));
  assert.deepEqual(powerRanking([]), []);
  assert.deepEqual(powerRanking(confirmedMatches([make(1), make(2)], now)), []);
  // Only two of six clubs reach the minimum: no partial table.
  const few = confirmedMatches([...tournament().slice(0, 5), ...[70, 71, 72, 73, 74].map((i) => make(i))], now);
  assert.deepEqual(powerRanking(few), []);
  const [w, d, l] = outcome(1.4, 1.1);
  assert.ok(Math.abs(w + d + l - 1) < 1e-9 && w > l);
});
test("power ranking ignores window and venue, and never sees matches after a selected fixture", () => {
  const rows = tournament();
  const power = (over) => buildAnalysis(rows, { ...base, ...over }, now).power;
  assert.deepEqual(power({ window: 5 }), power({ window: 20, venue: "home" }));
  const later = make(99, { kickoff_at: new Date(now + 86400000).toISOString(), home_team_id: 6, away_team_id: 1, home_score: 9 });
  assert.deepEqual(powerRanking(confirmedMatches([...rows, later], now)), powerRanking(confirmedMatches(rows, now)));
});

test("the South American and Saudi archives are complete and agree with the published tables", async () => {
  const { archiveSnapshot } = await import("../src/lib/analytics/football.server.ts");
  const { FINISHED } = await import("../src/lib/analytics/football.ts");
  const { standings } = await import("../src/lib/profiles/profiles.server.ts");
  const season = (id, y) => archiveSnapshot(id).rows.filter((r) => r.season === y);
  assert.deepEqual([71, 13, 11, 307].map((id) => [season(id, 2025).length, season(id, 2026).length]), [[380, 380], [155, 155], [157, 157], [306, 144]]);
  for (const id of [71, 13, 11, 307]) for (const r of season(id, 2026)) if (r.half_home != null) assert.ok(r.half_home <= r.home_score && r.half_away <= r.away_score);
  const brazil = standings(season(71, 2026));
  assert.deepEqual([brazil[0].name, brazil[0].points, brazil[0].gf - brazil[0].ga], ["Flamengo", 82, 43]);
  assert.equal(brazil[0].name, FINISHED[71].champion);
  assert.deepEqual(brazil.slice(-4).map((r) => r.name), ["Botafogo", "Internacional", "Remo", "Chapecoense"]);
  assert.equal(brazil.reduce((n, r) => n + r.gf, 0), 1011);
  assert.deepEqual([3, 848].map((id) => season(id, 2025).length), [184, 151]);
  for (const id of [3, 848]) assert.ok(season(id, 2026).length >= 108);
  for (const id of [13, 11]) {
    const last = season(id, 2026).at(-1), winner = last.home_score > last.away_score ? last.home_team_name : last.away_team_name;
    assert.equal(winner, FINISHED[id].champion);
  }
});
test("a match without a confirmed day shows its round or months, never a date", async () => {
  const { archiveSnapshot } = await import("../src/lib/analytics/football.server.ts");
  const { teamGames } = await import("../src/lib/analytics/football.ts");
  const { when } = await import("../src/lib/analytics/format.ts");
  const count = (id, y) => archiveSnapshot(id).rows.filter((r) => r.season === y && r.when !== undefined).length;
  assert.deepEqual([count(71, 2025) + count(71, 2026), count(307, 2025), count(307, 2026)], [7, 93, 69]);
  const rows = archiveSnapshot(307).rows, open = rows.find((r) => typeof r.when === "number");
  const game = teamGames(rows, open.home_team_id).find((g) => g.id === open.fixture_id);
  assert.equal(when(game), "Jornada " + open.when);
  assert.match(when({ date: "2026-03-27T12:00:00Z", when: "2026-02/2026-05" }), /^feb.*–may.* 2026$/);
  assert.equal(when({ date: "2026-12-21T12:00:00Z" }).includes("2026"), true);
});
