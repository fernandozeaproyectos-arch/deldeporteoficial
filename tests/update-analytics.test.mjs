import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { csvMatches, decide, parseCsv, wikiBoxes, wikiGrid } from "../scripts/update-analytics-core.mjs";

const CODES = { AAA: "Alfa", BBB: "Beta", CCC: "Gama" };
const base = [[2026, "2026-12-01", "Alfa", "Beta", 2, 1, 1, 0], [2026, "2026-12-05", "Beta", "Gama", 0, 0, null, null]];
const csv = (...more) => [
  { home: "Alfa", away: "Beta", date: "2026-12-01", score: [2, 1], half: [1, 0] },
  { home: "Beta", away: "Gama", date: "2026-12-05", score: [0, 0], half: [null, null] }, ...more];
const fresh = { home: "Gama", away: "Alfa", date: "2026-12-12", score: [1, 3], half: [0, 2] };
const wiki = (...more) => new Map([["Alfa|Beta", { score: [2, 1] }], ["Beta|Gama", { score: [0, 0] }], ...more]);
const run = (over) => decide({ rows: base, csv: csv(fresh), wiki: wiki(["Gama|Alfa", { score: [1, 3] }]), cup: false, today: "2026-12-14", ...over });

test("a result enters only when both sources give the same score", () => {
  assert.deepEqual(run().added, [[2026, "2026-12-12", "Gama", "Alfa", 1, 3, 0, 2]]);
  assert.equal(run().checked, 2);
  for (const over of [{ wiki: wiki() }, { csv: csv() }, { wiki: wiki(["Gama|Alfa", { score: [3, 1] }]) }]) {
    const r = run(over);
    assert.deepEqual([r.added.length, r.pending.length, r.stop.length], [0, 1, 0]);
  }
});
test("any doubt about published results stops the competition", () => {
  const changed = csv(fresh).map((m, i) => (i ? m : { ...m, score: [2, 2] }));
  assert.match(run({ csv: changed }).stop[0], /publicado 2-1, ahora una fuente dice 2-2/);
  assert.match(run({ wiki: wiki(["Alfa|Beta", { score: [1, 1] }]) }).stop[0], /ahora una fuente dice 1-1/);
  assert.match(run({ csv: [] }).stop[0], /Jingbifen solo reconoce 0 de 2/);
  assert.match(run({ wiki: new Map() }).stop[0], /Wikipedia solo reconoce 0 de 2/);
  assert.match(run({ today: "2026-12-11" }).stop[0], /fecha futura/);
  assert.match(run({ csv: csv({ ...fresh, date: "2026-12-06" }) }).stop[0], /dos veces/);
  assert.match(run({ csv: csv(fresh, { ...fresh, score: [0, 0] }) }).stop[0], /marcadores distintos/);
});
test("cup matches settled in extra time stay out", () => {
  const boxes = [...csv(), { ...fresh, extra: true }].map((m) => ({ ...m }));
  const r = run({ cup: true, wiki: boxes });
  assert.deepEqual([r.added.length, r.extra.length, r.stop.length], [0, 1, 0]);
});
test("both formats are read strictly", () => {
  const cell = "|match_AAA_BBB=2–1|match_AAA_CCC=\n".replace("|match_AAA_CCC", "\n|match_AAA_CCC") + "|match_BBB_CCC=<!-- 5–5 -->0–0<ref>x 9–9</ref>\n";
  assert.deepEqual([...wikiGrid(cell, CODES)], [["Alfa|Beta", { score: [2, 1] }], ["Beta|Gama", { score: [0, 0] }]]);
  assert.throws(() => wikiGrid(cell + "|match_AAA_ZZZ=1–1\n", CODES), /ZZZ/);
  assert.throws(() => wikiGrid("vacía", CODES), /0 de 3 equipos/);
  const box = "{{#invoke:Football box|main\n|date={{Start date|2026|12|9|df=y}}\n|team1=[[Alfa FC|A]]\n|score=[http://x 1–2]\n|aet=yes\n|team2=[[Beta]]\n}}";
  assert.deepEqual(wikiBoxes(box, { A: "Alfa" }, new Set(["Alfa", "Beta"])), [{ home: "Alfa", away: "Beta", date: "2026-12-09", score: [1, 2], extra: true }]);
  assert.throws(() => wikiBoxes(box, {}, new Set(["Alfa", "Beta"])), /sin interpretar/);
  const rows = parseCsv('date,kickoff_time,league,home_team,away_team,home_score,away_score,home_ht_score,away_ht_score\r\n2026-12-13,04:00:00,"Liga, A","A ""x""",Beta,1,0,2,0\r\n');
  const source = { jingbifen: "Liga, A", timezone: "Europe/Madrid", names: { 'A "x"': "Alfa" } };
  assert.deepEqual(csvMatches(rows, source, new Set(["Alfa", "Beta"]), "2026-08-01"), [{ home: "Alfa", away: "Beta", date: "2026-12-12", score: [1, 0], half: [null, null] }]);
  assert.throws(() => csvMatches(rows, { ...source, names: {} }, new Set(["Alfa", "Beta"]), "2026-08-01"), /sin equivalencia/);
  assert.throws(() => parseCsv("otra,cosa\n1,2\n"), /formato/);
});
test("the club tables point only to clubs of the current season", () => {
  const { leagues, cups } = JSON.parse(readFileSync("scripts/analytics-sources.json", "utf8"));
  for (const [id, s] of [...Object.entries(leagues), ...Object.entries(cups)]) {
    const clubs = new Set(JSON.parse(readFileSync(`src/lib/analytics/archives/${id}.json`, "utf8")).rows.filter((r) => r[0] === 2026).flatMap((r) => [r[2], r[3]]));
    for (const table of [s.names, s.codes ?? s.articles]) for (const n of Object.values(table)) assert.ok(clubs.has(n), `${id}: ${n}`);
    if (s.codes) assert.deepEqual(new Set(Object.values(s.codes)), clubs);
  }
});
