import type { OutlookRow } from "./outlook-model";
import { appearances, compareMarkets } from "./markets";
import { powerRanking } from "./power";
/** Analytics is observational: only confirmed regulation-time results are comparable. */
export const ANALYTICS_LEAGUES = [
  { id: 2, name: "Champions League", region: "Europa" },
  { id: 3, name: "Europa League", region: "Europa" },
  { id: 848, name: "Conference League", region: "Europa" },
  { id: 262, name: "Liga MX", region: "México" },
  { id: 140, name: "LaLiga", region: "España" },
  { id: 39, name: "Premier League", region: "Inglaterra" },
  { id: 135, name: "Serie A", region: "Italia" },
  { id: 78, name: "Bundesliga", region: "Alemania" },
  { id: 61, name: "Ligue 1", region: "Francia" },
  { id: 253, name: "MLS", region: "Estados Unidos y Canadá" },
  { id: 128, name: "Liga Argentina", region: "Argentina" },
  { id: 239, name: "Liga Colombia", region: "Colombia" },
  { id: 71, name: "Brasileirão", region: "Brasil" },
  { id: 13, name: "Copa Libertadores", region: "Sudamérica" },
  { id: 11, name: "Copa Sudamericana", region: "Sudamérica" },
  { id: 307, name: "Saudi Pro League", region: "Arabia Saudita" },
] as const;
/** Their open archives stopped in May 2025: the current season comes from the portal's own match database. */
export const PROVIDER_LEAGUES: ReadonlySet<number> = new Set([262, 253, 128, 239]);
/** Seasons named by one year instead of two. */
export const CALENDAR_YEAR: ReadonlySet<number> = new Set([253, 128, 239, 71, 13, 11]);
export const seasonLabel = (league: number, season: number) =>
  CALENDAR_YEAR.has(league) ? String(season) : `${season}/${String(season + 1).slice(-2)}`;
/** Cups whose clubs mostly play six to ten matches: samples and rankings start at five. */
export const SHORT_CUPS: ReadonlySet<number> = new Set([13, 11, 3, 848]);
/** European cups open with one table of 36 clubs. */
export const LEAGUE_PHASE: ReadonlySet<number> = new Set([2, 3, 848]);
/** Competitions whose newest archived season is over, with its winner. Remove the line when a new season is added. */
export const FINISHED: Record<number, { season: number; champion: string }> = {
  71: { season: 2026, champion: "Flamengo" },
  13: { season: 2026, champion: "Palmeiras" },
  11: { season: 2026, champion: "Boca Juniors" },
};
export type WindowSize = 5 | 10 | 20;
/** "split" compares team A at home with team B away; rankings then use every match. */
export type Venue = "all" | "home" | "away" | "split";
export type Match = {
  fixture_id: number;
  league_id: number;
  season: number | null;
  kickoff_at: string;
  status_short: string;
  home_team_id: number | null;
  away_team_id: number | null;
  home_team_name: string;
  away_team_name: string;
  home_score: number | null;
  away_score: number | null;
  half_home?: number | null;
  half_away?: number | null;
  /** The source confirms the score but not the day: its round, or the months it was played in. */
  when?: number | string;
  updated_at: string;
};
export type Team = { id: number; name: string; games: number };
export type Game = {
  id: number;
  date: string;
  when?: number | string;
  opponent: string;
  venue: "home" | "away";
  gf: number;
  ga: number;
  htGf?: number | null;
  htGa?: number | null;
  result: "G" | "E" | "P";
};
export type Summary = {
  sample: number;
  requested: WindowSize;
  totalAvailable: number;
  first: string | null;
  last: string | null;
  wins: number;
  draws: number;
  losses: number;
  gf: number;
  ga: number;
  goalDifference: number;
  gfAvg: number | null;
  gaAvg: number | null;
  pointsAvg: number | null;
  winRate: number | null;
  cleanSheetRate: number | null;
  scoringRate: number | null;
  unbeatenRate: number | null;
  cleanSheets: number;
  scored: number;
  failedToScore: number;
  bothScored: number;
  bothScoredRate: number | null;
  over25Rate: number | null;
  over15Rate: number | null;
  drawRate: number | null;
  halfSample: number;
  firstHalfGoalRate: number | null;
  secondHalfGoalRate: number | null;
  homeWinRate: number | null;
  awayWinRate: number | null;
  unbeatenStreak: number;
  winStreak: number;
  scoringStreak: number;
  games: Game[];
  previous: { sample: number; pointsAvg: number; gfAvg: number; gaAvg: number } | null;
  home: { sample: number; wins: number; draws: number; losses: number };
  away: { sample: number; wins: number; draws: number; losses: number };
};
export type ArchiveInfo = {
  license: "CC0-1.0" | "CC0-1.0 + CC-BY-4.0" | "CC-BY-SA-4.0";
  retrieved: string;
  sources: Array<{ repo: string; path: string; blob: string; season: number; rows: number; totalEntries: number; excluded: number; license?: "CC-BY-4.0" | "CC-BY-SA-4.0" }>;
};
/** Model estimate for the rest of the season; `ids` links each club to the comparator. */
export type Outlook = {
  season: number;
  asOf: string;
  runs: number;
  kind: "league" | "champions";
  rows: OutlookRow[];
  ids: Record<string, number>;
};
/** Observed base rates of the selected archive: context for team samples, never a forecast. */
export type Baseline = {
  matches: number;
  goalsAvg: number | null;
  homeWinRate: number | null;
  drawRate: number | null;
  awayWinRate: number | null;
  bothScoredRate: number | null;
  /** Share of team appearances (for the selected venue) without conceding. */
  cleanSheetRate: number | null;
  lines: Array<{ line: number; rate: number | null }>;
  /** Regulation-time scorelines, [home][away]; index 5 groups five or more goals. */
  scores: number[][];
};
export const GOAL_LINES = [0.5, 1.5, 2.5, 3.5, 4.5] as const;
export type AnalysisFilters = {
  league: number;
  window: WindowSize;
  venue: Venue;
  season?: number;
  teamA?: number;
  teamB?: number;
  fixture?: number;
};
const average = (n: number, d: number) => (d ? Math.round((n / d) * 100) / 100 : null);
const percent = (n: number, d: number) => (d ? Math.round((1000 * n) / d) / 10 : null);
const validScore = (v: number | null): v is number => Number.isInteger(v) && v !== null && v >= 0;
const order = (a: Match, b: Match) =>
  Date.parse(b.kickoff_at) - Date.parse(a.kickoff_at) || b.fixture_id - a.fixture_id;
export function confirmedMatches(rows: Match[], cutoff: number): Match[] {
  const seen = new Set<number>();
  return rows
    .filter(
      (r) =>
        r.status_short === "FT" &&
        r.home_team_id != null &&
        r.away_team_id != null &&
        r.home_team_id !== r.away_team_id &&
        validScore(r.home_score) &&
        validScore(r.away_score) &&
        Number.isFinite(Date.parse(r.kickoff_at)) &&
        Date.parse(r.kickoff_at) < cutoff,
    )
    .sort(order)
    .filter((r) => !seen.has(r.fixture_id) && !!seen.add(r.fixture_id));
}
export function teamGames(matches: Match[], id: number, venue: Venue = "all"): Game[] {
  return matches.flatMap((r) => {
    const home = r.home_team_id === id,
      away = r.away_team_id === id;
    if (
      (!home && !away) ||
      (venue === "home" && !home) ||
      (venue === "away" && !away) ||
      !validScore(r.home_score) ||
      !validScore(r.away_score)
    )
      return [];
    const gf = home ? r.home_score : r.away_score,
      ga = home ? r.away_score : r.home_score;
    return [
      {
        id: r.fixture_id,
        date: r.kickoff_at,
        ...(r.when !== undefined && { when: r.when }),
        opponent: home ? r.away_team_name : r.home_team_name,
        venue: home ? "home" : "away",
        gf,
        ga,
        htGf: home ? r.half_home : r.half_away,
        htGa: home ? r.half_away : r.half_home,
        result: gf > ga ? "G" : gf === ga ? "E" : "P",
      } as Game,
    ];
  });
}
function record(games: Game[]) {
  const wins = games.filter((g) => g.result === "G").length,
    draws = games.filter((g) => g.result === "E").length;
  return { sample: games.length, wins, draws, losses: games.length - wins - draws };
}
function streak(games: Game[], predicate: (g: Game) => boolean) {
  const end = games.findIndex((g) => !predicate(g));
  return end === -1 ? games.length : end;
}
export function summarize(games: Game[], window: WindowSize): Summary {
  const recent = games.slice(0, window),
    n = recent.length,
    r = record(recent);
  const gf = recent.reduce((s, g) => s + g.gf, 0),
    ga = recent.reduce((s, g) => s + g.ga, 0);
  const cleanSheets = recent.filter((g) => g.ga === 0).length,
    scored = recent.filter((g) => g.gf > 0).length;
  const older = games.slice(window, window * 2);
  const pr = record(older);
  const half = recent.filter(g => g.htGf != null && g.htGa != null && validScore(g.htGf) && validScore(g.htGa) && g.htGf <= g.gf && g.htGa <= g.ga);
  const home = record(recent.filter(g => g.venue === "home"));
  const away = record(recent.filter(g => g.venue === "away"));
  return {
    ...r,
    requested: window,
    totalAvailable: games.length,
    first: recent.at(-1)?.date ?? null,
    last: recent[0]?.date ?? null,
    gf,
    ga,
    goalDifference: gf - ga,
    gfAvg: average(gf, n),
    gaAvg: average(ga, n),
    pointsAvg: average(3 * r.wins + r.draws, n),
    winRate: percent(r.wins, n),
    cleanSheets,
    scored,
    failedToScore: n - scored,
    cleanSheetRate: percent(cleanSheets, n),
    scoringRate: percent(scored, n),
    unbeatenRate: percent(r.wins + r.draws, n),
    bothScored: recent.filter((g) => g.gf > 0 && g.ga > 0).length,
    bothScoredRate: percent(recent.filter(g => g.gf > 0 && g.ga > 0).length, n),
    over25Rate: percent(recent.filter(g => g.gf + g.ga >= 3).length, n),
    over15Rate: percent(recent.filter(g => g.gf + g.ga >= 2).length, n),
    drawRate: percent(r.draws, n),
    halfSample: half.length,
    firstHalfGoalRate: percent(half.filter(g => g.htGf! + g.htGa! > 0).length, half.length),
    secondHalfGoalRate: percent(half.filter(g => g.gf + g.ga - g.htGf! - g.htGa! > 0).length, half.length),
    homeWinRate: percent(home.wins, home.sample),
    awayWinRate: percent(away.wins, away.sample),
    unbeatenStreak: streak(games, (g) => g.result !== "P"),
    winStreak: streak(games, (g) => g.result === "G"),
    scoringStreak: streak(games, (g) => g.gf > 0),
    games: recent,
    previous:
      n === window && older.length === window
        ? {
            sample: window,
            pointsAvg: average(3 * pr.wins + pr.draws, window)!,
            gfAvg: average(
              older.reduce((s, g) => s + g.gf, 0),
              window,
            )!,
            gaAvg: average(
              older.reduce((s, g) => s + g.ga, 0),
              window,
            )!,
          }
        : null,
    home,
    away,
  };
}
export function leagueBaseline(matches: Match[], venue: Venue = "all"): Baseline {
  const valid = matches.filter((m) => validScore(m.home_score) && validScore(m.away_score));
  const n = valid.length;
  const scores = Array.from({ length: 6 }, () => Array<number>(6).fill(0));
  let goals = 0,
    homeWins = 0,
    draws = 0,
    both = 0,
    homeClean = 0,
    awayClean = 0;
  for (const m of valid) {
    const h = m.home_score!,
      a = m.away_score!;
    goals += h + a;
    if (h > a) homeWins++;
    if (h === a) draws++;
    if (h > 0 && a > 0) both++;
    if (a === 0) homeClean++;
    if (h === 0) awayClean++;
    scores[Math.min(h, 5)][Math.min(a, 5)]++;
  }
  const clean =
    venue === "home" ? homeClean : venue === "away" ? awayClean : homeClean + awayClean;
  return {
    matches: n,
    goalsAvg: average(goals, n),
    homeWinRate: percent(homeWins, n),
    drawRate: percent(draws, n),
    awayWinRate: percent(n - homeWins - draws, n),
    bothScoredRate: percent(both, n),
    cleanSheetRate: percent(clean, venue === "all" ? 2 * n : n),
    lines: GOAL_LINES.map((line) => ({
      line,
      rate: percent(valid.filter((m) => m.home_score! + m.away_score! > line).length, n),
    })),
    scores,
  };
}
export function buildAnalysis(
  rows: Match[],
  filters: AnalysisFilters,
  now: number,
  truncated = false,
  archive: ArchiveInfo | null = null,
  outlook: Outlook | null = null,
) {
  const league = ANALYTICS_LEAGUES.find((l) => l.id === filters.league);
  if (!league) throw Error("Competición no disponible");
  const scoped = rows.filter((r) => r.league_id === league.id);
  const seasons = [...new Set(scoped.flatMap((r) => (r.season === null ? [] : [r.season])))].sort(
    (a, b) => b - a,
  );
  const upcoming = scoped
    .filter(
      (r) =>
        r.status_short === "NS" &&
        Date.parse(r.kickoff_at) > now &&
        r.home_team_id != null &&
        r.away_team_id != null &&
        (filters.season === undefined || r.season === filters.season),
    )
    .sort((a, b) => -order(a, b))
    .slice(0, 12);
  const fixture =
    filters.fixture === undefined
      ? undefined
      : upcoming.find((r) => r.fixture_id === filters.fixture);
  const qualified = scoped.filter(
    (r) => filters.season === undefined || r.season === filters.season,
  );
  const historical = confirmedMatches(
    qualified,
    fixture ? Math.min(now, Date.parse(fixture.kickoff_at)) : now,
  );
  const teams = new Map<number, Team>();
  for (const m of [...historical, ...upcoming]) {
    for (const [id, name] of [
      [m.home_team_id, m.home_team_name],
      [m.away_team_id, m.away_team_name],
    ] as const) {
      if (id === null) continue;
      if (!teams.has(id)) teams.set(id, { id, name, games: 0 });
    }
  }
  for (const m of historical)
    for (const id of [m.home_team_id!, m.away_team_id!]) teams.get(id)!.games++;
  const catalog = [...teams.values()].sort(
    (a, b) => b.games - a.games || a.name.localeCompare(b.name, "es"),
  );
  const chosenA = teams.get(fixture?.home_team_id ?? filters.teamA ?? -1) ?? catalog[0] ?? null;
  const chosenB = teams.get(fixture?.away_team_id ?? filters.teamB ?? -1);
  const second =
    chosenB && chosenB.id !== chosenA?.id
      ? chosenB
      : (catalog.find((t) => t.id !== chosenA?.id) ?? null);
  const split = filters.venue === "split";
  const rankVenue: Venue = split ? "all" : filters.venue;
  const venueA: Venue = split ? "home" : filters.venue,
    venueB: Venue = split ? "away" : filters.venue;
  const profile = (team: Team | null, venue: Venue) =>
    !team
      ? null
      : { team, summary: summarize(teamGames(historical, team.id, venue), filters.window) };
  const a = profile(chosenA, venueA),
    b = profile(second, venueB);
  const markets =
    a && b
      ? compareMarkets(
          a.summary.games,
          b.summary.games,
          appearances(historical, venueA, teamGames),
          appearances(historical, venueB, teamGames),
        )
      : [];
  // H2H scope is this competition/season, independent of the venue filter.
  const h2h =
    a && b
      ? teamGames(
          historical.filter(
            (r) =>
              [r.home_team_id, r.away_team_id].includes(a.team.id) &&
              [r.home_team_id, r.away_team_id].includes(b.team.id),
          ),
          a.team.id,
        ).slice(0, filters.window)
      : [];
  // Relegated or absent teams must not rank with months-old samples beside current ones.
  const latestSeason = historical.reduce<number | null>(
    (max, m) => (m.season !== null && (max === null || m.season > max) ? m.season : max),
    null,
  );
  const active = new Set(
    historical
      .filter((m) => latestSeason === null || m.season === latestSeason)
      .flatMap((m) => [m.home_team_id!, m.away_team_id!]),
  );
  const eligible = catalog
    .filter((team) => active.has(team.id))
    .map(team => ({ team, summary: summarize(teamGames(historical, team.id, rankVenue), filters.window) }))
    .filter(t => t.summary.sample >= filters.window);
  const byPoints = [...eligible].sort((a,b) =>
    (b.summary.pointsAvg ?? 0) - (a.summary.pointsAvg ?? 0) ||
    (b.summary.gfAvg ?? 0) - (a.summary.gfAvg ?? 0) ||
    a.team.name.localeCompare(b.team.name, "es"));
  const ranking = byPoints.slice(0,8).map(({team,summary:s}) => ({
    team,sample:s.sample,pointsAvg:s.pointsAvg,gfAvg:s.gfAvg,gaAvg:s.gaAvg,unbeatenStreak:s.unbeatenStreak,
  }));
  const metricSpecs = [
    { id:"form", label:"Regularidad", unit:"pts/partido", key:"pointsAvg", asc:false },
    { id:"attack", label:"Más goleadores", unit:"goles/partido", key:"gfAvg", asc:false },
    { id:"defense", label:"Defensas más sólidas", unit:"goles recibidos/partido", key:"gaAvg", asc:true },
    { id:"over25", label:"Más de 2.5 goles", unit:"%", key:"over25Rate", asc:false },
    { id:"btts", label:"Ambos equipos anotan", unit:"%", key:"bothScoredRate", asc:false },
    { id:"draw", label:"Empates frecuentes", unit:"%", key:"drawRate", asc:false },
    { id:"clean", label:"Porterías a cero", unit:"%", key:"cleanSheetRate", asc:false },
    { id:"unbeaten", label:"Partidos sin perder", unit:"%", key:"unbeatenRate", asc:false },
    { id:"firstHalf", label:"Gol en primera mitad", unit:"%", key:"firstHalfGoalRate", asc:false },
    { id:"secondHalf", label:"Gol en segunda mitad", unit:"%", key:"secondHalfGoalRate", asc:false },
  ] as const;
  const radar = metricSpecs.map((m) => {
    const ranked = eligible
      .filter(
        (t) =>
          t.summary[m.key] !== null &&
          (!(m.id === "firstHalf" || m.id === "secondHalf") ||
            t.summary.halfSample === filters.window),
      )
      .sort(
        (a, b) =>
          (m.asc ? 1 : -1) * (a.summary[m.key]! - b.summary[m.key]!) ||
          a.team.name.localeCompare(b.team.name, "es"),
      );
    return {
      id: m.id,
      label: m.label,
      unit: m.unit,
      lowerIsBetter: m.asc,
      /** Teams sharing the leading value; alphabetical order is not a tie-break. */
      leaders: ranked.filter((t) => t.summary[m.key] === ranked[0].summary[m.key]).length,
      entries: ranked.slice(0, 5).map((t) => ({
        team: t.team,
        value: t.summary[m.key]!,
        sample: t.summary.sample,
        first: t.summary.first,
        last: t.summary.last,
      })),
    };
  });
  const table = byPoints.map(({ team, summary: s }) => ({
    team,
    sample: s.sample,
    last: s.last,
    values: Object.fromEntries(
      metricSpecs.map((m) => [
        m.id,
        (m.id === "firstHalf" || m.id === "secondHalf") && s.halfSample !== filters.window
          ? null
          : s[m.key],
      ]),
    ) as Record<(typeof metricSpecs)[number]["id"], number | null>,
  }));
  const latest = historical.reduce<string | null>(
    (s, r) => (!s || r.updated_at > s ? r.updated_at : s),
    null,
  );
  return {
    league,
    filters,
    seasons,
    teams: catalog,
    a,
    b,
    h2h,
    ranking,
    radar,
    baseline: leagueBaseline(historical, rankVenue),
    markets,
    table,
    archive,
    outlook,
    power: powerRanking(historical),
    upcoming,
    fixture: fixture ?? null,
    requestedFixtureUnavailable: filters.fixture !== undefined && !fixture,
    coverage: {
      matches: historical.length,
      teams: catalog.length,
      first: historical.at(-1)?.kickoff_at ?? null,
      last: historical[0]?.kickoff_at ?? null,
      updatedAt: latest,
      truncated,
    },
    source: archive ? (archive.license === "CC-BY-SA-4.0" ? archive.sources.some((s) => s.license === "CC-BY-4.0") ? "Wikipedia (CC BY-SA 4.0), OpenFootball (CC0-1.0) y Jingbifen (CC BY 4.0) · resultados contrastados entre sí." : archive.sources.some((s) => !s.license) ? "Wikipedia (CC BY-SA 4.0) y OpenFootball (CC0-1.0) · resultados contrastados entre sí." : "Wikipedia (CC BY-SA 4.0) · resultados contrastados con la tabla de cada temporada." : archive.license === "CC0-1.0" ? "OpenFootball · archivos históricos de resultados (CC0-1.0)." : "OpenFootball (CC0-1.0) y Jingbifen (CC BY 4.0) · resultados de archivo.") : "Resultados de la temporada actual guardados por DelDeporte, con datos de API-Sports.",
    methodology:
      "Solo partidos FT con ambos marcadores e IDs válidos. Ventanas de encuentros disponibles en esta competición; no incluye prórrogas ni penales. Local/visita se refiere a la designación de la fuente. Los parciales solo se calculan con marcadores de medio tiempo válidos. Los datos faltantes no se estiman.",
  };
}
export type Analysis = ReturnType<typeof buildAnalysis>;
