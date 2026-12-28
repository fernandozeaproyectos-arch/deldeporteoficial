// Walk-forward check of the Power Ranking: every match is judged only with earlier matches.
// npx tsx scripts/backtest-analytics-power.ts
import { readFileSync } from "node:fs";
import { fit, type Result } from "../src/lib/analytics/outlook-model";
import { expectedGoals, outcome, powerOf } from "../src/lib/analytics/power";

const LEAGUES = [2, 3, 848, 39, 61, 78, 128, 135, 140, 239, 253, 262, 71, 13, 11, 307];
type Case = {
  league: number;
  result: 0 | 1 | 2;
  model: number[];
  base: number[];
  signals: Record<string, number>;
  residual: number;
  form: number;
};
const cases: Case[] = [];
const halves: [number, number][] = [];
for (const league of LEAGUES) {
  const { rows } = JSON.parse(
    readFileSync(`src/lib/analytics/archives/${league}.json`, "utf8"),
  ) as { rows: unknown[][] };
  // Without a confirmed day a match could leak into the past of another one.
  const all = rows
    .filter((r) => r[8] === undefined)
    .map(([season, date, home, away, hg, ag]) => ({ season, date, home, away, hg, ag }) as Result)
    .sort((a, b) => a.date.localeCompare(b.date));
  for (const day of [...new Set(all.map((r) => r.date))]) {
    const past = all.filter((r) => r.date < day);
    const today = all.filter((r) => r.date === day);
    const season = today[0].season;
    const own = (t: string) =>
      past.filter((r) => r.season === season && (r.home === t || r.away === t));
    const ready = today.filter((r) => own(r.home).length >= 5 && own(r.away).length >= 5);
    if (!ready.length) continue;
    const m = fit(past, day);
    const rate = [0, 0, 0];
    past.forEach((r) => rate[r.hg > r.ag ? 0 : r.hg === r.ag ? 1 : 2]++);
    const pts = (t: string, n: number) => {
      const g = own(t).slice(-n);
      return (
        g.reduce((s, r) => s + (r.hg === r.ag ? 1 : r.hg > r.ag === (r.home === t) ? 3 : 0), 0) /
        g.length
      );
    };
    const luck = (t: string) => {
      const g = own(t).slice(-5);
      return (
        g.reduce((s, r) => {
          const [w, d, l] = outcome(...expectedGoals(m, r.home, r.away));
          const got = r.hg === r.ag ? 1 : r.hg > r.ag === (r.home === t) ? 3 : 0;
          return s + got - (3 * (r.home === t ? w : l) + d);
        }, 0) / g.length
      );
    };
    for (const r of ready) {
      const model = outcome(...expectedGoals(m, r.home, r.away));
      const result = r.hg > r.ag ? 0 : r.hg === r.ag ? 1 : 2;
      cases.push({
        league,
        result,
        model,
        base: rate.map((x) => x / past.length),
        signals: {
          power: powerOf(m, r.home) - powerOf(m, r.away),
          season: pts(r.home, 99) - pts(r.away, 99),
          last5: pts(r.home, 5) - pts(r.away, 5),
        },
        residual: (result === 0 ? 3 : result === 1 ? 1 : 0) - (3 * model[0] + model[1]),
        form: luck(r.home) - luck(r.away),
      });
    }
  }
  // Does steadiness persist? Mean gap in odd and even matches of each club, per season.
  for (const season of new Set(all.map((r) => r.season))) {
    const list = all.filter((r) => r.season === season);
    const m = fit(list, list.at(-1)!.date);
    for (const t of new Set(list.flatMap((r) => [r.home, r.away]))) {
      const gaps = list
        .filter((r) => r.home === t || r.away === t)
        .map((r) => {
          const [h, a] = expectedGoals(m, r.home, r.away);
          return Math.abs(r.hg - r.ag - h + a);
        });
      if (gaps.length < 14) continue;
      const mean = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length;
      halves.push([
        mean(gaps.filter((_, i) => i % 2 === 0)),
        mean(gaps.filter((_, i) => i % 2 === 1)),
      ]);
    }
  }
}
const avg = (x: number[]) => x.reduce((s, v) => s + v, 0) / x.length;
const corr = (x: [number, number][]) => {
  const a = avg(x.map((v) => v[0])),
    b = avg(x.map((v) => v[1]));
  const s = (f: (v: [number, number]) => number) => x.reduce((t, v) => t + f(v), 0);
  return (
    s((v) => (v[0] - a) * (v[1] - b)) /
    Math.sqrt(s((v) => (v[0] - a) ** 2) * s((v) => (v[1] - b) ** 2))
  );
};
const brier = (p: number[], r: number) =>
  p.reduce((s, v, i) => s + (v - (i === r ? 1 : 0)) ** 2, 0);
const log = (p: number[], r: number) => -Math.log(Math.max(p[r], 1e-9));
function report(name: string, list: Case[]) {
  const hit = (k: string) => {
    const d = list.filter((c) => c.result !== 1 && Math.abs(c.signals[k]) > 1e-9);
    return `${((100 * d.filter((c) => c.signals[k] > 0 === (c.result === 0)).length) / d.length).toFixed(1)}%`;
  };
  console.log(
    name.padEnd(8),
    "n",
    String(list.length).padStart(4),
    "| Brier",
    avg(list.map((c) => brier(c.model, c.result))).toFixed(4),
    "base",
    avg(list.map((c) => brier(c.base, c.result))).toFixed(4),
    "| log",
    avg(list.map((c) => log(c.model, c.result))).toFixed(4),
    "base",
    avg(list.map((c) => log(c.base, c.result))).toFixed(4),
    "| acierto power",
    hit("power"),
    "puntos",
    hit("season"),
    "ultimos5",
    hit("last5"),
  );
}
report("todas", cases);
for (const l of LEAGUES) {
  const x = cases.filter((c) => c.league === l);
  if (x.length) report(String(l), x);
}
const diff = cases.map((c) => brier(c.model, c.result) - brier(c.base, c.result));
const se = Math.sqrt(avg(diff.map((d) => (d - avg(diff)) ** 2)) / diff.length);
console.log("Brier modelo-base", avg(diff).toFixed(4), "+/-", (1.96 * se).toFixed(4));
console.log("calibracion (victoria local):");
for (let b = 0; b < 10; b++) {
  const x = cases.filter((c) => Math.floor(c.model[0] * 10) === b);
  if (x.length >= 20)
    console.log(
      ` ${b * 10}-${b * 10 + 10}%: estimado ${(100 * avg(x.map((c) => c.model[0]))).toFixed(0)} real ${(100 * avg(x.map((c) => (c.result === 0 ? 1 : 0)))).toFixed(0)} n ${x.length}`,
    );
}
console.log(
  "momento -> siguiente resultado: r",
  corr(cases.map((c) => [c.form, c.residual])).toFixed(3),
  "| regularidad entre mitades: r",
  corr(halves).toFixed(3),
  "n",
  halves.length,
  "| error r ~",
  (1.96 / Math.sqrt(cases.length)).toFixed(3),
);
