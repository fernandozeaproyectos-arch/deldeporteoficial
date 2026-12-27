// Season calendar of the five open leagues, from OpenFootball (CC0-1.0). Run: node scripts/update-calendar.mjs [folder with es.json, en.json… already downloaded]
// Only pairings, matchday and planned day are kept: kick-off times are not reliable there.
import fs from "node:fs";
import { createHash } from "node:crypto";
const SEASON = "2026-27", FILES = { 140: "es", 39: "en", 135: "it", 78: "de", 61: "fr" };
const today = new Date().toISOString().slice(0, 10);
const sources = [], rows = [];
for (const [league, code] of Object.entries(FILES)) {
  const path = `${SEASON}/${code}.1.json`;
  const local = process.argv[2] && `${process.argv[2]}/${code}.json`;
  const get = async () => local ? new Response(fs.readFileSync(local)) : fetch(`https://raw.githubusercontent.com/openfootball/football.json/master/${path}`, { signal: AbortSignal.timeout(30000) });
  let r = await get();
  for (let i = 1; r.status >= 500 && i <= 3; i++) { await new Promise((ok) => setTimeout(ok, i * 5000)); r = await get(); }
  if (!r.ok) throw Error(`${path}: ${r.status}`);
  const body = Buffer.from(await r.arrayBuffer());
  const { matches } = JSON.parse(body.toString("utf8"));
  // The names have to be those of the results archive; otherwise the calendar would point to other clubs.
  const known = new Set(JSON.parse(fs.readFileSync(new URL(`../src/lib/analytics/archives/${league}.json`, import.meta.url), "utf8")).rows.flatMap((x) => [x[2], x[3]]));
  const next = matches.filter((m) => m.date >= today);
  const strange = next.flatMap((m) => [m.team1, m.team2]).filter((t) => !known.has(t));
  if (strange.length) throw Error(`${path}: nombres sin equivalencia: ${[...new Set(strange)].join(", ")}`);
  for (const m of next) rows.push([Number(league), Number(/\d+/.exec(m.round)?.[0]) || null, m.date, m.team1, m.team2]);
  sources.push({ repo: "openfootball/football.json", path, blob: createHash("sha1").update(`blob ${body.length}\0`).update(body).digest("hex") });
  console.log(path, next.length);
}
fs.writeFileSync(new URL("../src/lib/analytics/calendar.json", import.meta.url), JSON.stringify({ license: "CC0-1.0", retrieved: today, sources, rows }) + "\n");
