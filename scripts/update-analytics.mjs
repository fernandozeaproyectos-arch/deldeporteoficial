// Weekly update of the open archives. Run from the repository root:
//   node scripts/update-analytics.mjs            review only, writes nothing in src
//   node scripts/update-analytics.mjs --apply    writes archives, catalogue and calendars
// Optional: --cache DIR (reuse downloads) and --report FILE (report in Spanish).
// Sources: Jingbifen (CC BY 4.0) and Wikipedia (CC BY-SA 4.0). It never publishes anything.
import fs from "node:fs";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { SEASON, csvMatches, decide, parseCsv, sortRows, wikiBoxes, wikiGrid } from "./update-analytics-core.mjs";

const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const APPLY = process.argv.includes("--apply"), CACHE = arg("--cache"), REPORT = arg("--report");
const REPO = "marksixdata/football-basketball-results", LICENSE = "d54e82be7f6a85007566a1a00c6b1a3f6cd64256";
const NAMES = { 39: "Premier League", 140: "LaLiga", 135: "Serie A", 78: "Bundesliga", 61: "Ligue 1", 2: "Champions League", 3: "Europa League", 848: "Conference League" };
const DIR = "src/lib/analytics/", at = (id) => `${DIR}archives/${id}.json`;
const today = new Date().toISOString().slice(0, 10);
const blob = (b) => createHash("sha1").update(`blob ${b.length}\0`).update(b).digest("hex");
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
const problems = [];

async function download(name, url) {
  const file = CACHE && `${CACHE}/${name}`;
  if (file && fs.existsSync(file)) return fs.readFileSync(file);
  for (let i = 0; ; i++) {
    const r = await fetch(url, { headers: { "user-agent": "PortalDeportivoBot/1.0" }, signal: AbortSignal.timeout(30000) }).catch(() => null);
    const body = r?.ok ? Buffer.from(await r.arrayBuffer()) : null;
    // Wikipedia answers 200 with an error when its servers are lagging.
    if (body && !(name === "wiki.json" && !body.includes('"pages"'))) {
      if (file) { fs.mkdirSync(CACHE, { recursive: true }); fs.writeFileSync(file, body); }
      return body;
    }
    if (i === 3) throw Error(`no se pudo descargar ${name} (${r?.status ?? "sin respuesta"})`);
    await wait(Math.max(Number(r?.headers.get("retry-after")) || 0, 5 * (i + 1)) * 1000);
  }
}
const { leagues, cups } = JSON.parse(fs.readFileSync("scripts/analytics-sources.json", "utf8"));
const raw = `https://raw.githubusercontent.com/${REPO}/HEAD/`;
const titles = [...Object.values(leagues).map((x) => x.wikipedia), ...Object.values(cups).flatMap((x) => x.wikipedia)];
const api = "https://en.wikipedia.org/w/api.php?" + new URLSearchParams({ action: "query", prop: "revisions", rvprop: "content|ids", rvslots: "main", format: "json", formatversion: "2", redirects: "1", maxlag: "5", titles: titles.join("|") });
const [csvFile, license, wikiFile] = await Promise.all([download("football-results.csv", raw + "football-results.csv"), download("LICENSE", raw + "LICENSE"), download("wiki.json", api)]);
if (blob(license) !== LICENSE) throw Error("Jingbifen cambió su licencia: hay que revisarla antes de usar sus datos");
const csv = parseCsv(csvFile.toString("utf8"));
const { query } = JSON.parse(wikiFile.toString("utf8"));
const alias = new Map([...(query.normalized ?? []), ...(query.redirects ?? [])].map((x) => [x.from, x.to]));
const page = (t) => { while (alias.has(t)) t = alias.get(t); return query.pages.find((p) => p.title === t)?.revisions?.[0]; };

const report = [], write = new Map();
for (const [id, source] of [...Object.entries(leagues), ...Object.entries(cups)]) {
  const cup = id in cups, archive = JSON.parse(fs.readFileSync(at(id), "utf8"));
  const clubs = new Set(archive.rows.filter((r) => r[0] === SEASON).flatMap((r) => [r[2], r[3]]));
  const before = archive.rows.at(-1)[1];
  try {
    const pages = [source.wikipedia].flat().map((t) => [t, page(t)]);
    if (!pages[0][1]) throw Error(`Wikipedia ya no tiene la página ${pages[0][0]}`);
    const wiki = cup
      ? pages.flatMap(([, p]) => (p ? wikiBoxes(p.slots.main.content, source.articles, clubs) : []))
      : wikiGrid(pages[0][1].slots.main.content, source.codes);
    const found = decide({ rows: archive.rows, csv: csvMatches(csv, source, clubs, `${SEASON}-08-01`), wiki, cup, today });
    report.push({ id, before, ...found });
    if (found.stop.length || !found.added.length) continue;
    sortRows(archive.rows.push(...found.added) && archive.rows);
    archive.retrieved = today;
    // One entry per source and season, so the list does not grow every week.
    const stamp = (repo, path, sha, license, added) => {
      const old = archive.sources.find((s) => s.repo === repo && s.path === path && s.season === SEASON);
      const rows = (old?.rows ?? 0) + added, total = found.checked + found.added.length;
      const next = { repo, path, blob: sha, season: SEASON, rows, totalEntries: total, excluded: total - rows, license };
      if (old) Object.assign(old, next); else archive.sources.push(next);
    };
    if (cup && archive.license === "CC-BY-SA-4.0")
      for (const [t, p] of pages) if (p) stamp("en.wikipedia.org", t, String(p.revid), "CC-BY-SA-4.0", t === pages[0][0] ? found.added.length : 0);
    stamp(REPO, "football-results.csv", blob(csvFile), "CC-BY-4.0", archive.license === "CC-BY-SA-4.0" ? 0 : found.added.length);
    write.set(id, archive);
  } catch (e) {
    report.push({ id, before, added: [], pending: [], extra: [], stop: [e.message], checked: 0 });
  }
}
if (APPLY) {
  for (const [id, archive] of write) fs.writeFileSync(at(id), JSON.stringify(archive) + "\n");
  if (write.size) {
    const cover = {};
    for (const f of fs.readdirSync(DIR + "archives").filter((x) => /^\d+\.json$/.test(x))) {
      const { rows } = JSON.parse(fs.readFileSync(`${DIR}archives/${f}`, "utf8"));
      cover[f.slice(0, -5)] = { last: rows.reduce((d, r) => (r[1] > d ? r[1] : d), ""), matches: rows.length };
    }
    const file = DIR + "archive-catalog.ts", text = fs.readFileSync(file, "utf8");
    fs.writeFileSync(file, text.slice(0, text.indexOf("= {") + 2) + JSON.stringify(cover, null, 2) + ";\n");
  }
  const calendars = ["calendar", "calendar-champions", "calendar-europa"].map((n) => `${DIR}${n}.json`);
  const old = calendars.map((f) => fs.readFileSync(f));
  try { execFileSync(process.execPath, ["scripts/update-calendar.mjs"], { stdio: ["ignore", "pipe", "pipe"], timeout: 120000 }); }
  catch (e) {
    calendars.forEach((f, i) => fs.writeFileSync(f, old[i]));
    problems.push(`Los próximos partidos no se actualizaron y quedan como estaban: ${/Error: (.*)/.exec(e.stderr?.toString() ?? "")?.[1] ?? e.message}`);
  }
}
const line = (x) => `  - ${x}`, out = [];
const total = report.reduce((n, r) => n + (r.stop.length ? 0 : r.added.length), 0);
out.push(`# Actualización de Analytics, ${today}`, "", `${total} resultados nuevos, iguales en las dos fuentes.${APPLY ? "" : " Revisión sin cambios: no se escribió nada."}`, "",
  "| Competición | Nuevos | Datos hasta | En espera | Revisados sin diferencias |", "|---|---|---|---|---|");
for (const r of report) out.push(`| ${NAMES[r.id]} | ${r.stop.length ? "detenida" : r.added.length} | ${r.stop.length ? r.before : (r.added.at(-1)?.[1] ?? r.before) > r.before ? r.added.at(-1)[1] : r.before} | ${r.pending.length} | ${r.checked} |`);
const block = (title, rows) => { if (rows.length) out.push("", `## ${title}`, "", ...rows); };
block("Detenidas: no se cambió nada y necesitan revisión", report.filter((r) => r.stop.length).flatMap((r) => [`- **${NAMES[r.id]}**`, ...r.stop.slice(0, 10).map(line)]));
block("En espera: se cargarán cuando coincidan las dos fuentes", report.filter((r) => r.pending.length).flatMap((r) => [`- **${NAMES[r.id]}**`, ...r.pending.map((p) => line(`${p.label}: ${p.why}`))]));
block("Fuera por prórroga", report.filter((r) => r.extra.length).flatMap((r) => [`- **${NAMES[r.id]}**`, ...r.extra.map(line)]));
block("Avisos", problems.map((x) => `- ${x}`));
const text = out.join("\n") + "\n";
if (REPORT) fs.writeFileSync(REPORT, text);
console.log(text);
// 0: ready · 2: something needs a person
process.exitCode = problems.length || report.some((r) => r.stop.length) ? 2 : 0;
