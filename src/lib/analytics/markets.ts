import type { Game, Match, Venue } from "./football";

export type MarketGroup = "Goles" | "Resultado" | "Equipo" | "Descanso";
type Spec = { id: string; group: MarketGroup; label: string; hit: (g: Game) => boolean | null };
const half = (g: Game): [number, number] | null =>
  g.htGf != null && g.htGa != null && g.htGf >= 0 && g.htGa >= 0 && g.htGf <= g.gf && g.htGa <= g.ga
    ? [g.htGf, g.htGa]
    : null;
const atHalf = (test: (gf: number, ga: number) => boolean) => (g: Game) => {
  const score = half(g);
  return score && test(...score);
};
/** Settled on regulation-time archive scores; null means the score needed is missing. */
export const MARKETS: Spec[] = [
  ...[0.5, 1.5, 2.5, 3.5, 4.5].map(
    (line): Spec => ({
      id: `over${line * 10}`,
      group: "Goles",
      label: `Más de ${line} goles`,
      hit: (g) => g.gf + g.ga > line,
    }),
  ),
  { id: "btts", group: "Goles", label: "Ambos anotan", hit: (g) => g.gf > 0 && g.ga > 0 },
  { id: "win", group: "Resultado", label: "Gana", hit: (g) => g.gf > g.ga },
  { id: "draw", group: "Resultado", label: "Empata", hit: (g) => g.gf === g.ga },
  { id: "winDraw", group: "Resultado", label: "Gana o empata", hit: (g) => g.gf >= g.ga },
  { id: "noDraw", group: "Resultado", label: "Gana cualquiera", hit: (g) => g.gf !== g.ga },
  { id: "team05", group: "Equipo", label: "Anota 1 o más", hit: (g) => g.gf > 0 },
  { id: "team15", group: "Equipo", label: "Anota 2 o más", hit: (g) => g.gf > 1 },
  { id: "clean", group: "Equipo", label: "No recibe gol", hit: (g) => g.ga === 0 },
  { id: "htWin", group: "Descanso", label: "Gana al descanso", hit: atHalf((gf, ga) => gf > ga) },
  {
    id: "htDraw",
    group: "Descanso",
    label: "Empata al descanso",
    hit: atHalf((gf, ga) => gf === ga),
  },
  {
    id: "ht05",
    group: "Descanso",
    label: "Gol en 1.er tiempo",
    hit: atHalf((gf, ga) => gf + ga > 0),
  },
  {
    id: "ht15",
    group: "Descanso",
    label: "2+ goles en 1.er tiempo",
    hit: atHalf((gf, ga) => gf + ga > 1),
  },
];
export type Tally = { hits: number; of: number; rate: number | null };
export function tally(games: Game[], hit: Spec["hit"]): Tally {
  let hits = 0,
    of = 0;
  for (const game of games) {
    const result = hit(game);
    if (result === null) continue;
    of++;
    if (result) hits++;
  }
  return { hits, of, rate: of ? Math.round((1000 * hits) / of) / 10 : null };
}
/** Every team appearance of the competition for a venue: the reference for team markets. */
export function appearances(
  matches: Match[],
  venue: Venue,
  games: (matches: Match[], id: number) => Game[],
): Game[] {
  return matches.flatMap((m) => [
    ...(venue === "away" ? [] : games([m], m.home_team_id!)),
    ...(venue === "home" ? [] : games([m], m.away_team_id!)),
  ]);
}
export type Market = {
  id: string;
  group: MarketGroup;
  label: string;
  a: Tally;
  b: Tally;
  leagueA: number | null;
  leagueB: number | null;
};
export function compareMarkets(a: Game[], b: Game[], leagueA: Game[], leagueB: Game[]): Market[] {
  return MARKETS.map(({ id, group, label, hit }) => ({
    id,
    group,
    label,
    a: tally(a, hit),
    b: tally(b, hit),
    leagueA: tally(leagueA, hit).rate,
    leagueB: tally(leagueB, hit).rate,
  }));
}
