/** Analytics is observational: only confirmed regulation-time results are comparable. */
export const ANALYTICS_LEAGUES = [
  { id: 2, name: "Champions League", region: "Europa" },
  { id: 262, name: "Liga MX", region: "México" },
  { id: 140, name: "LaLiga", region: "España" },
  { id: 39, name: "Premier League", region: "Inglaterra" },
  { id: 135, name: "Serie A", region: "Italia" },
  { id: 78, name: "Bundesliga", region: "Alemania" },
  { id: 61, name: "Ligue 1", region: "Francia" },
  { id: 253, name: "MLS", region: "Estados Unidos y Canadá" },
  { id: 128, name: "Liga Argentina", region: "Argentina" },
  { id: 239, name: "Liga Colombia", region: "Colombia" },
] as const;
export type WindowSize = 5 | 10 | 20;
export type Venue = "all" | "home" | "away";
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
  updated_at: string;
};
export type Team = { id: number; name: string; games: number };
export type Game = {
  id: number;
  date: string;
  opponent: string;
  venue: "home" | "away";
  gf: number;
  ga: number;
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
  unbeatenStreak: number;
  winStreak: number;
  scoringStreak: number;
  games: Game[];
  previous: { sample: number; pointsAvg: number; gfAvg: number; gaAvg: number } | null;
  home: { sample: number; wins: number; draws: number; losses: number };
  away: { sample: number; wins: number; draws: number; losses: number };
};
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
        opponent: home ? r.away_team_name : r.home_team_name,
        venue: home ? "home" : "away",
        gf,
        ga,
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
    home: record(recent.filter((g) => g.venue === "home")),
    away: record(recent.filter((g) => g.venue === "away")),
  };
}
export function buildAnalysis(
  rows: Match[],
  filters: AnalysisFilters,
  now: number,
  truncated = false,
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
  const profile = (team: Team | null) =>
    !team
      ? null
      : { team, summary: summarize(teamGames(historical, team.id, filters.venue), filters.window) };
  const a = profile(chosenA),
    b = profile(second);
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
  const ranking = catalog
    .map((team) => ({
      team,
      summary: summarize(teamGames(historical, team.id, filters.venue), filters.window),
    }))
    .filter((t) => t.summary.sample >= filters.window)
    .sort(
      (a, b) =>
        (b.summary.pointsAvg ?? 0) - (a.summary.pointsAvg ?? 0) ||
        (b.summary.gfAvg ?? 0) - (a.summary.gfAvg ?? 0) ||
        a.team.name.localeCompare(b.team.name, "es"),
    )
    .slice(0, 8)
    .map(({ team, summary: s }) => ({
      team,
      sample: s.sample,
      pointsAvg: s.pointsAvg,
      gfAvg: s.gfAvg,
      gaAvg: s.gaAvg,
      unbeatenStreak: s.unbeatenStreak,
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
    source:
      "Historial de marcadores de DelDeporte (API-Football y respaldo cuando está identificado).",
    methodology:
      "Solo partidos FT con ambos marcadores e IDs válidos. Ventanas de encuentros disponibles en esta competición; no incluye prórrogas ni penales. Local/visita se refiere a la designación del proveedor. Los datos faltantes no se estiman.",
  };
}
export type Analysis = ReturnType<typeof buildAnalysis>;
