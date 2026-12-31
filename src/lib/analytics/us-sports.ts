// DelDeporte Analytics para NFL, NBA y MLB: tipos, indicadores y cálculos (sin acceso a red).
// Los datos salen del calendario y las estadísticas públicas de ESPN; las fotos, de Wikimedia Commons.

export type UsSport = "nfl" | "nba" | "mlb";
export const US_SPORTS: UsSport[] = ["nfl", "nba", "mlb"];

export const SPORT_INFO: Record<UsSport, { name: string; full: string; path: string; unit: string; units: string; logo: string; group: string }> = {
  nfl: { name: "NFL", full: "National Football League", path: "football/nfl", unit: "punto", units: "puntos", logo: "https://a.espncdn.com/i/teamlogos/leagues/500/nfl.png", group: "Conferencia" },
  nba: { name: "NBA", full: "National Basketball Association", path: "basketball/nba", unit: "punto", units: "puntos", logo: "https://a.espncdn.com/i/teamlogos/leagues/500/nba.png", group: "Conferencia" },
  mlb: { name: "MLB", full: "Major League Baseball", path: "baseball/mlb", unit: "carrera", units: "carreras", logo: "https://a.espncdn.com/i/teamlogos/leagues/500/mlb.png", group: "Liga" },
};

export const isUsSport = (s: unknown): s is UsSport => typeof s === "string" && (US_SPORTS as string[]).includes(s);

/** Dónde se lee un dato: estadística de equipo (categoría, nombre), del rival, de la clasificación o calculado. */
export type Source =
  | { team: [string, string] }
  | { opp: [string, string] }
  | { standing: string }
  | { perGame: { team: [string, string] } | { opp: [string, string] } | { standing: string } };

export type Metric = {
  id: string;
  label: string;
  short: string;
  unit: "" | "%";
  digits: number;
  lower?: boolean;
  source: Source;
};

const t = (c: string, s: string) => ({ team: [c, s] as [string, string] });
const o = (c: string, s: string) => ({ opp: [c, s] as [string, string] });

export const METRICS: Record<UsSport, Metric[]> = {
  nfl: [
    { id: "pf", label: "Puntos por partido", short: "Pts", unit: "", digits: 1, source: { perGame: { standing: "pointsFor" } } },
    { id: "pa", label: "Puntos permitidos por partido", short: "Pts en contra", unit: "", digits: 1, lower: true, source: { perGame: { standing: "pointsAgainst" } } },
    { id: "diff", label: "Diferencial por partido", short: "Dif.", unit: "", digits: 1, source: { perGame: { standing: "pointDifferential" } } },
    { id: "yds", label: "Yardas por partido", short: "Yardas", unit: "", digits: 1, source: { perGame: t("rushing", "totalYards") } },
    { id: "ydsA", label: "Yardas permitidas por partido", short: "Yardas en contra", unit: "", digits: 1, lower: true, source: { perGame: o("rushing", "totalYards") } },
    { id: "pass", label: "Yardas por pase por partido", short: "Pase", unit: "", digits: 1, source: t("passing", "netPassingYardsPerGame") },
    { id: "rush", label: "Yardas por tierra por partido", short: "Tierra", unit: "", digits: 1, source: t("rushing", "rushingYardsPerGame") },
    { id: "qbr", label: "Rating de pasador", short: "Rating QB", unit: "", digits: 1, source: t("passing", "QBRating") },
    { id: "oqbr", label: "Rating de pasador rival", short: "Rating QB rival", unit: "", digits: 1, lower: true, source: o("passing", "QBRating") },
    { id: "third", label: "Conversión en tercera oportunidad", short: "3.ª op.", unit: "%", digits: 1, source: t("miscellaneous", "thirdDownConvPct") },
    { id: "red", label: "Touchdown en zona roja", short: "Zona roja", unit: "%", digits: 1, source: t("miscellaneous", "redzoneTouchdownPct") },
    { id: "to", label: "Diferencial de pérdidas de balón", short: "Pérdidas +/-", unit: "", digits: 0, source: t("miscellaneous", "turnOverDifferential") },
    { id: "sacks", label: "Capturas", short: "Capturas", unit: "", digits: 0, source: t("defensive", "sacks") },
    { id: "sacked", label: "Capturas recibidas", short: "Capturas rec.", unit: "", digits: 0, lower: true, source: t("passing", "sacks") },
    { id: "fg", label: "Efectividad en goles de campo", short: "Gol de campo", unit: "%", digits: 1, source: t("kicking", "fieldGoalPct") },
    { id: "pen", label: "Yardas de castigo por partido", short: "Castigos", unit: "", digits: 1, lower: true, source: { perGame: t("miscellaneous", "totalPenaltyYards") } },
  ],
  nba: [
    { id: "pf", label: "Puntos por partido", short: "Pts", unit: "", digits: 1, source: { standing: "avgPointsFor" } },
    { id: "pa", label: "Puntos permitidos por partido", short: "Pts en contra", unit: "", digits: 1, lower: true, source: { standing: "avgPointsAgainst" } },
    { id: "diff", label: "Diferencial por partido", short: "Dif.", unit: "", digits: 1, source: { standing: "differential" } },
    { id: "fg", label: "Porcentaje de tiros de campo", short: "% TC", unit: "%", digits: 1, source: t("offensive", "fieldGoalPct") },
    { id: "three", label: "Porcentaje de triples", short: "% 3P", unit: "%", digits: 1, source: t("offensive", "threePointPct") },
    { id: "threes", label: "Triples anotados por partido", short: "Triples", unit: "", digits: 1, source: t("offensive", "avgThreePointFieldGoalsMade") },
    { id: "ft", label: "Porcentaje de tiros libres", short: "% TL", unit: "%", digits: 1, source: t("offensive", "freeThrowPct") },
    { id: "reb", label: "Rebotes por partido", short: "Rebotes", unit: "", digits: 1, source: t("general", "avgRebounds") },
    { id: "oreb", label: "Rebotes ofensivos por partido", short: "Reb. of.", unit: "", digits: 1, source: t("offensive", "avgOffensiveRebounds") },
    { id: "ast", label: "Asistencias por partido", short: "Asist.", unit: "", digits: 1, source: t("offensive", "avgAssists") },
    { id: "tov", label: "Pérdidas por partido", short: "Pérdidas", unit: "", digits: 1, lower: true, source: t("offensive", "avgTurnovers") },
    { id: "astto", label: "Asistencias por pérdida", short: "Ast/Pérd.", unit: "", digits: 2, source: t("general", "assistTurnoverRatio") },
    { id: "stl", label: "Robos por partido", short: "Robos", unit: "", digits: 1, source: t("defensive", "avgSteals") },
    { id: "blk", label: "Tapones por partido", short: "Tapones", unit: "", digits: 1, source: t("defensive", "avgBlocks") },
  ],
  mlb: [
    { id: "pf", label: "Carreras por partido", short: "Carreras", unit: "", digits: 2, source: { standing: "avgPointsFor" } },
    { id: "pa", label: "Carreras permitidas por partido", short: "Carr. en contra", unit: "", digits: 2, lower: true, source: { standing: "avgPointsAgainst" } },
    { id: "diff", label: "Diferencial de carreras", short: "Dif.", unit: "", digits: 0, source: { standing: "pointDifferential" } },
    { id: "avg", label: "Promedio de bateo", short: "AVG", unit: "", digits: 3, source: t("batting", "avg") },
    { id: "obp", label: "Porcentaje de embasado", short: "OBP", unit: "", digits: 3, source: t("batting", "onBasePct") },
    { id: "slg", label: "Slugging", short: "SLG", unit: "", digits: 3, source: t("batting", "slugAvg") },
    { id: "ops", label: "OPS (embasado + slugging)", short: "OPS", unit: "", digits: 3, source: t("batting", "OPS") },
    { id: "hr", label: "Jonrones", short: "HR", unit: "", digits: 0, source: t("batting", "homeRuns") },
    { id: "sb", label: "Bases robadas", short: "BR", unit: "", digits: 0, source: t("batting", "stolenBases") },
    { id: "era", label: "Efectividad (ERA)", short: "ERA", unit: "", digits: 2, lower: true, source: t("pitching", "ERA") },
    { id: "whip", label: "WHIP (embasados por entrada)", short: "WHIP", unit: "", digits: 2, lower: true, source: t("pitching", "WHIP") },
    { id: "k9", label: "Ponches por 9 entradas", short: "K/9", unit: "", digits: 1, source: t("pitching", "strikeoutsPerNineInnings") },
    { id: "oavg", label: "Promedio de bateo rival", short: "AVG rival", unit: "", digits: 3, lower: true, source: t("pitching", "opponentAvg") },
    { id: "sv", label: "Salvamentos", short: "SV", unit: "", digits: 0, source: t("pitching", "saves") },
    { id: "fld", label: "Porcentaje de fildeo", short: "Fildeo", unit: "", digits: 3, source: t("fielding", "fieldingPct") },
    { id: "err", label: "Errores", short: "Errores", unit: "", digits: 0, lower: true, source: t("fielding", "errors") },
  ],
};

/** Seis ejes del radar del comparador: qué hace mejor cada equipo frente al resto de la liga. */
export const AXES: Record<UsSport, { id: string; label: string }[]> = {
  nfl: [
    { id: "pf", label: "Ataque" },
    { id: "pa", label: "Defensa" },
    { id: "pass", label: "Pase" },
    { id: "rush", label: "Carrera" },
    { id: "third", label: "3.ª oportunidad" },
    { id: "to", label: "Balón" },
  ],
  nba: [
    { id: "pf", label: "Ataque" },
    { id: "pa", label: "Defensa" },
    { id: "fg", label: "Tiro" },
    { id: "three", label: "Triples" },
    { id: "reb", label: "Rebote" },
    { id: "ast", label: "Asistencias" },
  ],
  mlb: [
    { id: "ops", label: "Bateo" },
    { id: "hr", label: "Poder" },
    { id: "pf", label: "Carreras" },
    { id: "era", label: "Pitcheo" },
    { id: "whip", label: "Control" },
    { id: "fld", label: "Defensa" },
  ],
};

/** Categorías de líderes por jugador que se muestran, en orden, con su formato. */
export const LEADER_CATEGORIES: Record<UsSport, { id: string; label: string; digits: number; lower?: boolean }[]> = {
  nfl: [
    { id: "passingYards", label: "Yardas por pase", digits: 0 },
    { id: "passingTouchdowns", label: "Pases de touchdown", digits: 0 },
    { id: "rushingYards", label: "Yardas por tierra", digits: 0 },
    { id: "receivingYards", label: "Yardas por recepción", digits: 0 },
    { id: "receptions", label: "Recepciones", digits: 0 },
    { id: "totalTouchdowns", label: "Touchdowns totales", digits: 0 },
    { id: "sacks", label: "Capturas", digits: 1 },
    { id: "interceptions", label: "Intercepciones", digits: 0 },
    { id: "totalTackles", label: "Tacleadas", digits: 0 },
    { id: "totalPoints", label: "Puntos anotados", digits: 0 },
  ],
  nba: [
    { id: "pointsPerGame", label: "Puntos por partido", digits: 1 },
    { id: "reboundsPerGame", label: "Rebotes por partido", digits: 1 },
    { id: "assistsPerGame", label: "Asistencias por partido", digits: 1 },
    { id: "3PointsMadePerGame", label: "Triples por partido", digits: 1 },
    { id: "stealsPerGame", label: "Robos por partido", digits: 1 },
    { id: "blocksPerGame", label: "Tapones por partido", digits: 1 },
    { id: "doubleDouble", label: "Dobles-dobles", digits: 0 },
    { id: "fieldGoalPercentage", label: "Porcentaje de tiros de campo", digits: 1 },
  ],
  mlb: [
    { id: "homeRuns", label: "Jonrones", digits: 0 },
    { id: "avg", label: "Promedio de bateo", digits: 3 },
    { id: "RBIs", label: "Carreras impulsadas", digits: 0 },
    { id: "OPS", label: "OPS", digits: 3 },
    { id: "hits", label: "Hits", digits: 0 },
    { id: "stolenBases", label: "Bases robadas", digits: 0 },
    { id: "ERA", label: "Efectividad (ERA)", digits: 2, lower: true },
    { id: "strikeouts", label: "Ponches", digits: 0 },
    { id: "wins", label: "Victorias de pitcher", digits: 0 },
    { id: "saves", label: "Salvamentos", digits: 0 },
  ],
};

export type Photo = { url: string; page: string; credit: string };

export type UsTeam = {
  id: string;
  abbr: string;
  name: string;
  short: string;
  color: string;
  logo: string;
  group: string;
  wins: number;
  losses: number;
  ties: number;
  games: number;
  pct: number;
  record: string;
  seed: number | null;
  behind: string | null;
  streak: string | null;
  home: string | null;
  road: string | null;
  lastTen: string | null;
  clincher: string | null;
  stats: Record<string, number | null>;
};

export type Leader = {
  athlete: { id: string; name: string; position: string | null };
  team: string;
  value: number;
  photo: Photo | null;
};

export type LeaderBoard = { id: string; label: string; digits: number; lower?: boolean; leaders: Leader[] };

export type Odds = {
  provider: string | null;
  details: string | null;
  overUnder: number | null;
  spread: number | null;
  homeMoneyline: string | null;
  awayMoneyline: string | null;
};

export type UsGame = {
  id: string;
  date: string;
  state: "pre" | "in" | "post";
  detail: string | null;
  venue: string | null;
  broadcast: string | null;
  home: { abbr: string; score: number | null };
  away: { abbr: string; score: number | null };
  odds: Odds | null;
};

export type UsAnalytics = {
  sport: UsSport;
  season: { year: number; type: number; label: string };
  updated: string;
  teams: UsTeam[];
  leaders: LeaderBoard[];
  games: UsGame[];
  /** Figura elegida de cada equipo (por ahora, NFL), con su foto libre. */
  stars: Record<string, { name: string; photo: Photo | null }>;
};

/** Lugar de cada equipo en un indicador, de 0 (peor) a 100 (mejor), con empates repartidos. */
export function percentiles(teams: UsTeam[], metric: Pick<Metric, "id" | "lower">) {
  const values = teams.map((x) => x.stats[metric.id]).filter((v): v is number => v !== null && Number.isFinite(v));
  const out = new Map<string, number | null>();
  for (const team of teams) {
    const v = team.stats[metric.id];
    if (v === null || v === undefined || !Number.isFinite(v) || values.length < 2) {
      out.set(team.abbr, null);
      continue;
    }
    const below = values.filter((x) => (metric.lower ? x > v : x < v)).length;
    const equal = values.filter((x) => x === v).length - 1;
    out.set(team.abbr, Math.round(((below + equal / 2) / (values.length - 1)) * 100));
  }
  return out;
}

/** Puesto de cada equipo en un indicador (1 = mejor), con empates en el mismo puesto. */
export function ranks(teams: UsTeam[], metric: Pick<Metric, "id" | "lower">) {
  const out = new Map<string, number | null>();
  for (const team of teams) {
    const v = team.stats[metric.id];
    out.set(
      team.abbr,
      v === null || v === undefined ? null : 1 + teams.filter((x) => x.stats[metric.id] !== null && (metric.lower ? x.stats[metric.id]! < v : x.stats[metric.id]! > v)).length,
    );
  }
  return out;
}

const recordPct = (r: string | null) => {
  const m = r && /^(\d+)-(\d+)(?:-(\d+))?/.exec(r);
  if (!m) return null;
  const [w, l, d] = [Number(m[1]), Number(m[2]), Number(m[3] ?? 0)];
  return w + l + d ? (w + d / 2) / (w + l + d) : null;
};

/** Rachas como número: W3 → 3, L2 → -2. */
export const streakValue = (s: string | null) => {
  const m = s && /^([WL])(\d+)$/.exec(s);
  return m ? (m[1] === "W" ? 1 : -1) * Number(m[2]) : 0;
};

export type PowerRow = { team: UsTeam; score: number; rank: number };
/**
 * Power DelDeporte: 50 % porcentaje de victorias, 35 % diferencial por partido y 15 % momento
 * (últimos 10 juegos si la fuente los da; si no, la racha). Escala 0-100 entre los equipos de la liga.
 */
export function power(teams: UsTeam[]): PowerRow[] {
  if (!teams.length) return [];
  const per = (f: (x: UsTeam) => number | null) => {
    const vals = teams.map(f);
    const ok = vals.filter((v): v is number => v !== null);
    const min = Math.min(...ok), max = Math.max(...ok);
    return vals.map((v) => (v === null || max === min ? 0.5 : (v - min) / (max - min)));
  };
  const pct = per((x) => x.pct);
  // pf y pa ya son promedios por partido en los tres deportes.
  const diff = per((x) => (x.stats.pf !== null && x.stats.pa !== null && x.stats.pf !== undefined && x.stats.pa !== undefined ? x.stats.pf - x.stats.pa : null));
  const form = per((x) => recordPct(x.lastTen) ?? streakValue(x.streak));
  const rows = teams.map((team, i) => ({ team, score: Math.round((pct[i]! * 0.5 + diff[i]! * 0.35 + form[i]! * 0.15) * 100), rank: 0 }));
  rows.sort((a, b) => b.score - a.score || b.team.pct - a.team.pct || a.team.name.localeCompare(b.team.name));
  rows.forEach((r, i) => (r.rank = i && rows[i - 1]!.score === r.score ? rows[i - 1]!.rank : i + 1));
  return rows;
}

/** Suma de los promedios de ambos equipos: anota uno y recibe el otro. Descriptivo, no un pronóstico. */
export function combinedAverage(home: UsTeam, away: UsTeam) {
  const h = home.stats.pf, a = away.stats.pf, hc = home.stats.pa, ac = away.stats.pa;
  if ([h, a, hc, ac].some((v) => v === null || v === undefined)) return null;
  const homePts = (h! + ac!) / 2;
  const awayPts = (a! + hc!) / 2;
  return { home: homePts, away: awayPts, total: homePts + awayPts };
}

export const teamBy = (data: Pick<UsAnalytics, "teams">, abbr: string | undefined | null) =>
  abbr ? data.teams.find((x) => x.abbr === abbr) ?? null : null;

/** Jugador más destacado de un equipo entre los líderes de la liga (primera aparición en el orden de categorías). */
export function teamStar(data: Pick<UsAnalytics, "leaders">, abbr: string) {
  let best: { leader: Leader; board: LeaderBoard; place: number } | null = null;
  for (const board of data.leaders)
    board.leaders.forEach((leader, place) => {
      if (leader.team === abbr && (!best || place < best.place)) best = { leader, board, place };
    });
  return best as { leader: Leader; board: LeaderBoard; place: number } | null;
}

/** Probabilidad implícita de una cuota americana (+150 → 40 %, -200 → 66,7 %). */
export function implied(odds: string | null) {
  const n = odds ? Number(odds.replace("+", "")) : NaN;
  if (!Number.isFinite(n) || n === 0) return null;
  return n < 0 ? (-n / (-n + 100)) * 100 : (100 / (n + 100)) * 100;
}
