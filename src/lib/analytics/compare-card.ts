import { tr } from "@/lib/i18n/core";
import type { MatchCenter } from "./match.server";

/** Figures shown under a live score: everything was known before kick-off, so a goal never changes them. */
export function compareCard({ match, analysis, estimate }: MatchCenter) {
  const sides = analysis?.a && analysis.b ? ([analysis.a, analysis.b] as const) : null;
  if (!analysis || !sides || !sides.some((s) => s.summary.sample > 0)) return null;
  const power = sides.map((s) => analysis.power.find((r) => r.id === s.team.id)?.power ?? null);
  const market = (id: string) => analysis.markets.find((m) => m.id === id);
  const lines: { label: string; values: [number | null, number | null]; percent?: true }[] = [
    { label: tr("Power"), values: [power[0], power[1]] },
    { label: tr("Goles a favor por partido"), values: [sides[0].summary.gfAvg, sides[1].summary.gfAvg] },
    { label: tr("Goles en contra por partido"), values: [sides[0].summary.gaAvg, sides[1].summary.gaAvg] },
    ...(["over25", "btts"] as const).map((id) => ({
      label: id === "btts" ? tr("Ambos anotaron") : tr("Más de 2.5 goles"),
      values: [market(id)?.a.rate ?? null, market(id)?.b.rate ?? null] as [number | null, number | null],
      percent: true as const,
    })),
  ];
  return {
    league: match.league.name,
    round: match.round,
    estimate,
    last: analysis.coverage.last,
    sides: sides.map((s) => ({
      name: s.team.name,
      sample: s.summary.sample,
      games: s.summary.games.slice(0, 5).map((g) => ({ id: g.id, date: g.date, opponent: g.opponent, gf: g.gf, ga: g.ga, result: g.result })),
    })),
    lines: lines.filter((l) => l.values.every((v) => v !== null)) as { label: string; values: [number, number]; percent?: true }[],
  };
}
export type CompareCard = NonNullable<ReturnType<typeof compareCard>>;
