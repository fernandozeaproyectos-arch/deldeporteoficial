import { SHORT_CUPS, type Match } from "./football";
import { fit, type Fit, type Result } from "./outlook-model";

/**
 * DelDeporte's own indices, derived from the season model (attack/defence rates adjusted to the
 * rival and weighted by date). They are model ESTIMATES, kept apart from observed frequencies.
 * Validation without future data: scripts/backtest-analytics-power.ts
 */
export type PowerRow = {
  id: number;
  name: string;
  /** Matches of the newest season behind the row. */
  sample: number;
  /** 0–100: share of the points it would be expected to take from an average rival on neutral ground. */
  power: number;
  /** 100 = league average; higher is better in both. */
  attack: number;
  defence: number;
  /** Points per match in the last FORM matches minus what the model expected from those rivals. */
  form: number;
  /** Places gained (+) or lost (-) since TREND_DAYS before the last match; null without enough data then. */
  move: number | null;
};
export const FORM = 5;
export const TREND_DAYS = 28;
export const MIN_SAMPLE = 5;
/** Early in a season a table with only some of the clubs would mislead: it waits until most qualify. */
export const MIN_SHARE = 0.75;
/** In a cup with qualifying rounds many clubs leave after two matches and never qualify. */
export const MIN_CUP_SHARE = 0.5;
const DAY = 86400000;
const round = (n: number, digits: number) => Math.round(n * 10 ** digits) / 10 ** digits;

const FACTORIAL = Array.from({ length: 13 }, (_, k) => {
  let f = 1;
  for (let i = 2; i <= k; i++) f *= i;
  return f;
});
/** Win, draw and loss chances of two independent Poisson goal counts. */
export function outcome(home: number, away: number): [number, number, number] {
  const p = (mean: number) => FACTORIAL.map((f, k) => (Math.exp(-mean) * mean ** k) / f);
  const h = p(home),
    a = p(away);
  let win = 0,
    draw = 0,
    total = 0;
  h.forEach((x, i) =>
    a.forEach((y, j) => {
      total += x * y;
      if (i > j) win += x * y;
      else if (i === j) draw += x * y;
    }),
  );
  return [win / total, draw / total, (total - win - draw) / total];
}
/** Expected goals of a match; unknown clubs count as average. */
export function expectedGoals(m: Fit, home: string, away: string): [number, number] {
  const att = (x: string) => m.attack.get(x) ?? 1,
    def = (x: string) => m.defence.get(x) ?? 1;
  return [m.base * m.home * att(home) * def(away), m.base * att(away) * def(home)];
}
export function powerOf(m: Fit, team: string) {
  const mean = m.base * Math.sqrt(m.home);
  const [win, draw] = outcome(mean * (m.attack.get(team) ?? 1), mean * (m.defence.get(team) ?? 1));
  return (100 * (3 * win + draw)) / 3;
}

const toResults = (matches: Match[]): Result[] =>
  matches.map((m) => ({
    season: m.season ?? 0,
    date: m.kickoff_at,
    home: String(m.home_team_id),
    away: String(m.away_team_id),
    hg: m.home_score!,
    ag: m.away_score!,
  }));

/** Whole percentages for home win, draw and away win; they always add up to 100. */
export function matchEstimate(matches: Match[], home: number, away: number) {
  const model = fit(toResults(matches), matches[0].kickoff_at);
  const [win, draw] = outcome(...expectedGoals(model, String(home), String(away)));
  const first = Math.round(100 * win),
    middle = Math.round(100 * draw);
  return { home: first, draw: middle, away: 100 - first - middle };
}

/** `matches`: confirmed results of one competition, newest first. Venue and window filters do not apply. */
export function powerRanking(matches: Match[]): PowerRow[] {
  if (!matches.length) return [];
  const season = Math.max(...matches.map((m) => m.season ?? 0));
  const last = matches[0].kickoff_at;
  const names = new Map<string, string>();
  for (const m of matches) {
    if ((m.season ?? 0) !== season) continue;
    names.set(String(m.home_team_id), m.home_team_name);
    names.set(String(m.away_team_id), m.away_team_name);
  }
  const rank = (list: Match[], asOf: string) => {
    const results = toResults(list);
    // A competition without away goals has no usable scale yet.
    if (!results.some((r) => r.ag > 0) || !results.some((r) => r.hg > 0)) return null;
    const model = fit(results, asOf);
    const own = (id: string) =>
      results.filter((r) => r.season === season && (r.home === id || r.away === id));
    const rows = [...names.keys()]
      .map((id) => ({ id, games: own(id), power: powerOf(model, id) }))
      .filter((r) => r.games.length >= MIN_SAMPLE)
      .sort((a, b) => b.power - a.power || names.get(a.id)!.localeCompare(names.get(b.id)!, "es"));
    return { model, rows };
  };
  const now = rank(matches, last);
  if (!now || now.rows.length < (SHORT_CUPS.has(matches[0].league_id) ? MIN_CUP_SHARE : MIN_SHARE) * names.size) return [];
  const cut = Date.parse(last) - TREND_DAYS * DAY;
  const earlier = matches.filter((m) => Date.parse(m.kickoff_at) <= cut);
  const before = earlier.length ? rank(earlier, new Date(cut).toISOString()) : null;
  // Places are only comparable when both tables hold the same clubs.
  const places =
    before?.rows.length === now.rows.length ? new Map(before.rows.map((r, i) => [r.id, i])) : null;
  return now.rows.map(({ id, games, power }, place) => {
    const recent = games.slice(0, FORM).map((g) => {
      const home = g.home === id;
      const [eh, ea] = expectedGoals(now.model, g.home, g.away);
      const [win, draw, loss] = outcome(eh, ea);
      const diff = home ? g.hg - g.ag : g.ag - g.hg;
      return {
        points: diff > 0 ? 3 : diff === 0 ? 1 : 0,
        expected: 3 * (home ? win : loss) + draw,
      };
    });
    const old = places?.get(id);
    return {
      id: Number(id),
      name: names.get(id)!,
      sample: games.length,
      power: round(power, 1),
      attack: Math.round(100 * now.model.attack.get(id)!),
      defence: Math.round(100 / now.model.defence.get(id)!),
      form: round(recent.reduce((s, g) => s + g.points - g.expected, 0) / recent.length, 2),
      move: old === undefined ? null : old - place,
    };
  });
}
