// Regenerates src/lib/analytics/outlook.json from the licensed archives.
// Run it after every archive update: npx tsx scripts/build-analytics-outlook.ts
import { readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { OUTLOOK_RULES, simulate, type Result } from "../src/lib/analytics/outlook-model";

export const RUNS = 20000;
export function buildLeague(id: number) {
  const { rows } = JSON.parse(readFileSync(`src/lib/analytics/archives/${id}.json`, "utf8")) as {
    rows: unknown[][];
  };
  const results = rows.map(
    ([season, date, home, away, hg, ag]) => ({ season, date, home, away, hg, ag }) as Result,
  );
  const season = Math.max(...results.map((r) => r.season));
  const current = results.filter((r) => r.season === season);
  return {
    season,
    asOf: current.reduce((d, r) => (r.date > d ? r.date : d), ""),
    runs: RUNS,
    kind: OUTLOOK_RULES[id].kind,
    rows: simulate(results, season, OUTLOOK_RULES[id], RUNS),
  };
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const out = Object.fromEntries(
    Object.keys(OUTLOOK_RULES).map((id) => [id, buildLeague(Number(id))]),
  );
  writeFileSync("src/lib/analytics/outlook.json", JSON.stringify(out) + "\n");
}
