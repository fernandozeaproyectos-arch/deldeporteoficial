/**
 * Season outlook: a Poisson goal model fitted to the licensed archive, then a Monte Carlo of
 * the matches still to be played. It is a model ESTIMATE, kept apart from every observed
 * frequency of the page. It runs offline (scripts/build-analytics-outlook.ts), never per request.
 */
export type Result = {
  season: number;
  date: string;
  home: string;
  away: string;
  hg: number;
  ag: number;
};
export type OutlookRules =
  | { kind: "league"; relegated: number; playoff: number }
  | { kind: "champions"; matches: number };
/** Leagues whose archive covers the current season. Playoff = the place that defends its spot in a play-off. */
export const OUTLOOK_RULES: Record<number, OutlookRules> = {
  2: { kind: "champions", matches: 8 },
  3: { kind: "champions", matches: 8 },
  848: { kind: "champions", matches: 6 },
  39: { kind: "league", relegated: 3, playoff: 0 },
  140: { kind: "league", relegated: 3, playoff: 0 },
  135: { kind: "league", relegated: 3, playoff: 0 },
  78: { kind: "league", relegated: 2, playoff: 1 },
  61: { kind: "league", relegated: 2, playoff: 1 },
  307: { kind: "league", relegated: 3, playoff: 0 },
};
export type OutlookRow = {
  name: string;
  played: number;
  points: number;
  gd: number;
  expected: number;
  title: number;
  /** Top 4 in leagues; top 8 of the league phase in the Champions League. */
  top: number;
  playoff: number;
  /** Direct relegation; in the Champions League, out in the league phase. */
  down: number;
};
export type Params = { halfLife: number; prior: number; spread: number };
export const PARAMS: Params = { halfLife: 240, prior: 8, spread: 0.12 };

export function random(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const DAY = 86400000;
export type Fit = {
  base: number;
  home: number;
  attack: Map<string, number>;
  defence: Map<string, number>;
};
/** Time-weighted attack/defence rates, shrunk to the league average by `prior` average matches. */
export function fit(results: Result[], asOf: string, p: Params = PARAMS): Fit {
  const now = Date.parse(asOf);
  const w = results.map((r) => 0.5 ** ((now - Date.parse(r.date)) / DAY / p.halfLife));
  let sum = 0,
    hg = 0,
    ag = 0;
  results.forEach((r, i) => {
    sum += w[i];
    hg += w[i] * r.hg;
    ag += w[i] * r.ag;
  });
  const base = ag / sum,
    home = hg / ag;
  const names = [...new Set(results.flatMap((r) => [r.home, r.away]))].sort();
  let attack = new Map(names.map((n) => [n, 1])),
    defence = new Map(names.map((n) => [n, 1]));
  const mean = (base * (1 + home)) / 2;
  for (let round = 0; round < 40; round++) {
    const step = (own: "attack" | "defence") => {
      const other = own === "attack" ? defence : attack;
      const top = new Map(names.map((n) => [n, p.prior * mean])),
        bottom = new Map(names.map((n) => [n, p.prior * mean]));
      const add = (n: string, goals: number, expected: number) => {
        top.set(n, top.get(n)! + goals);
        bottom.set(n, bottom.get(n)! + expected);
      };
      results.forEach((r, i) => {
        if (own === "attack") {
          add(r.home, w[i] * r.hg, w[i] * base * home * other.get(r.away)!);
          add(r.away, w[i] * r.ag, w[i] * base * other.get(r.home)!);
        } else {
          add(r.away, w[i] * r.hg, w[i] * base * home * other.get(r.home)!);
          add(r.home, w[i] * r.ag, w[i] * base * other.get(r.away)!);
        }
      });
      return new Map(names.map((n) => [n, top.get(n)! / bottom.get(n)!]));
    };
    attack = step("attack");
    defence = step("defence");
  }
  return { base, home, attack, defence };
}
type Line = { p: number; gd: number; gf: number; luck: number };
export function simulate(
  results: Result[],
  season: number,
  rules: OutlookRules,
  runs = 20000,
  seed = 2026,
  params: Params = PARAMS,
): OutlookRow[] {
  const current = results.filter((r) => r.season === season);
  const names = [...new Set(current.flatMap((r) => [r.home, r.away]))].sort();
  const n = names.length,
    at = new Map(names.map((x, i) => [x, i]));
  const asOf = results.reduce((d, r) => (r.date > d ? r.date : d), "");
  const model = fit(results, asOf, params);
  const played = names.map(() => 0);
  const start: Line[] = names.map(() => ({ p: 0, gd: 0, gf: 0, luck: 0 }));
  const met = new Set<string>();
  const add = (t: Line[], h: number, a: number, hg: number, ag: number) => {
    t[h].gf += hg;
    t[a].gf += ag;
    t[h].gd += hg - ag;
    t[a].gd += ag - hg;
    if (hg > ag) t[h].p += 3;
    else if (hg < ag) t[a].p += 3;
    else {
      t[h].p++;
      t[a].p++;
    }
  };
  for (const r of current) {
    const h = at.get(r.home)!,
      a = at.get(r.away)!;
    add(start, h, a, r.hg, r.ag);
    played[h]++;
    played[a]++;
    met.add(`${h}-${a}`);
  }
  const rng = random(seed);
  const goals = (mean: number) => {
    const limit = Math.exp(-mean);
    let k = 0,
      x = rng();
    while (x > limit) {
      k++;
      x *= rng();
    }
    return k;
  };
  const normal = () => Math.sqrt(-2 * Math.log(1 - rng())) * Math.cos(2 * Math.PI * rng());
  const fixtures: [number, number][] = [];
  if (rules.kind === "league")
    for (let h = 0; h < n; h++)
      for (let a = 0; a < n; a++) if (h !== a && !met.has(`${h}-${a}`)) fixtures.push([h, a]);
  const tally = names.map(() => ({ title: 0, top: 0, playoff: 0, down: 0, points: 0 }));
  const order = names.map((_, i) => i);
  for (let run = 0; run < runs; run++) {
    // Strengths are uncertain: every run draws its own version of each team.
    const att = names.map((x) => (model.attack.get(x) ?? 1) * Math.exp(params.spread * normal()));
    const def = names.map((x) => (model.defence.get(x) ?? 1) * Math.exp(params.spread * normal()));
    const play = (h: number, a: number, neutral = false): [number, number] => {
      const edge = neutral ? Math.sqrt(model.home) : 1;
      return [
        goals((model.base * model.home * att[h] * def[a]) / edge),
        goals(model.base * att[a] * def[h] * edge),
      ];
    };
    const table = start.map((x) => ({ ...x, luck: rng() }));
    if (rules.kind === "league") for (const [h, a] of fixtures) add(table, h, a, ...play(h, a));
    else {
      // The archive has no fixture list: missing league-phase rivals are drawn at random.
      const left = played.map((x) => Math.max(0, rules.matches - x));
      while (left.some((x) => x > 0)) {
        const pool = names.map((_, i) => i).filter((i) => left[i] > 0);
        for (let i = pool.length - 1; i > 0; i--) {
          const j = Math.floor(rng() * (i + 1));
          [pool[i], pool[j]] = [pool[j], pool[i]];
        }
        if (pool.length < 2) break;
        for (let i = 0; i + 1 < pool.length; i += 2) {
          add(table, pool[i], pool[i + 1], ...play(pool[i], pool[i + 1]));
          left[pool[i]]--;
          left[pool[i + 1]]--;
        }
      }
    }
    order.sort((x, y) => {
      const a = table[x],
        b = table[y];
      return b.p - a.p || b.gd - a.gd || b.gf - a.gf || b.luck - a.luck;
    });
    order.forEach((t) => (tally[t].points += table[t].p));
    if (rules.kind === "league") {
      tally[order[0]].title++;
      for (let i = 0; i < 4; i++) tally[order[i]].top++;
      for (let i = n - rules.relegated; i < n; i++) tally[order[i]].down++;
      for (let i = 0; i < rules.playoff; i++) tally[order[n - rules.relegated - 1 - i]].playoff++;
      continue;
    }
    for (let i = 0; i < 8; i++) tally[order[i]].top++;
    for (let i = 8; i < 24; i++) tally[order[i]].playoff++;
    for (let i = 24; i < n; i++) tally[order[i]].down++;
    const tie = (x: number, y: number) => {
      const [a1, b1] = play(x, y),
        [b2, a2] = play(y, x);
      const diff = a1 + a2 - b1 - b2;
      return diff > 0 || (diff === 0 && rng() < 0.5) ? x : y;
    };
    // Seeded bracket: 1/2 meet 15/16 or 17/18, 3/4 meet 13/14 or 19/20, and so on.
    const flip = () => (rng() < 0.5 ? 0 : 1);
    const sides: number[][] = [[], []];
    for (const [seed8, high, low] of [
      [0, 14, 16],
      [6, 8, 22],
      [2, 12, 18],
      [4, 10, 20],
    ]) {
      const s = flip(),
        l = flip(),
        o = flip();
      for (const side of [0, 1])
        sides[side].push(
          tie(order[seed8 + (side ^ s)], tie(order[high + (side ^ o)], order[low + (side ^ l)])),
        );
    }
    const finalists = sides.map((s) => tie(tie(s[0], s[1]), tie(s[2], s[3])));
    const [x, y] = play(finalists[0], finalists[1], true);
    tally[x > y || (x === y && rng() < 0.5) ? finalists[0] : finalists[1]].title++;
  }
  const pct = (v: number) => Math.round((1000 * v) / runs) / 10;
  return names
    .map((name, i) => ({
      name,
      played: played[i],
      points: start[i].p,
      gd: start[i].gd,
      expected: Math.round((10 * tally[i].points) / runs) / 10,
      title: pct(tally[i].title),
      top: pct(tally[i].top),
      playoff: pct(tally[i].playoff),
      down: pct(tally[i].down),
    }))
    .sort((a, b) => b.title - a.title || b.expected - a.expected || a.name.localeCompare(b.name));
}
