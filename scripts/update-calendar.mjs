// Season calendar of the five open leagues, from OpenFootball (CC0-1.0). Run: node scripts/update-calendar.mjs [folder with es.json, en.json…, ucl.json, uel.json already downloaded]
// Champions and Europa League: league phase from Wikipedia (CC BY-SA 4.0), with day and time.
// In the leagues only pairings, matchday and planned day are kept: kick-off times are not reliable there.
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

/** Wikipedia name → name of the results archive. */
const CLUB = {
  2: { LASK: "LASK Linz", "Club Brugge": "Club Brugge KV (BEL)", "Borussia Dortmund": "Borussia Dortmund (GER)", Villarreal: "Villarreal CF (ESP)", Porto: "FC Porto", "Manchester City": "Manchester City FC (ENG)", "Real Madrid": "Real Madrid CF (ESP)", "Inter Milan": "FC Internazionale Milano (ITA)", Barcelona: "FC Barcelona (ESP)", Feyenoord: "Feyenoord Rotterdam", Viking: "Viking FK", Liverpool: "Liverpool FC (ENG)", "Atlético Madrid": "Club Atlético de Madrid (ESP)", "Paris Saint-Germain": "Paris Saint-Germain FC (FRA)", "Sporting CP": "Sporting Clube de Portugal (POR)", Galatasaray: "Galatasaray SK (TUR)", Napoli: "SSC Napoli (ITA)", Arsenal: "Arsenal FC (ENG)", "Fenerbahçe": "Fenerbahce", Roma: "AS Roma", "PSV Eindhoven": "PSV (NED)", "Bayern Munich": "FC Bayern München (GER)", "Bodø/Glimt": "FK Bodø/Glimt (NOR)", Sabah: "Sabah FK", "Slavia Prague": "SK Slavia Praha (CZE)" },
  3: {"Bayer Leverkusen":"Bayer 04 Leverkusen","Benfica":"Sport Lisboa e Benfica","Bournemouth":"AFC Bournemouth","Celta Vigo":"RC Celta de Vigo","Lyon":"Olympique Lyonnais","Marseille":"Olympique de Marseille","Milan":"AC Milan","Olympiacos":"PAE Olympiakos","Real Sociedad":"Real Sociedad de Fútbol","Rennes":"Stade Rennais FC 1901","TSG Hoffenheim":"TSG 1899 Hoffenheim","Union Saint-Gilloise":"Royale Union Saint-Gilloise"},
};
for (const [league, name, file] of [[2, "Champions", "champions"], [3, "Europa", "europa"]]) {
const TITLE = `2026–27 UEFA ${name} League league phase`;
const url = new URL("https://en.wikipedia.org/w/api.php");
url.search = new URLSearchParams({ action: "query", prop: "revisions", rvprop: "content|timestamp|ids", rvslots: "main", format: "json", formatversion: "2", redirects: "1", maxlag: "5", titles: TITLE }).toString();
const wiki = process.argv[2] ? JSON.parse(fs.readFileSync(`${process.argv[2]}/${file === "europa" ? "uel" : "ucl"}.json`, "utf8")) : await (await fetch(url, { headers: { "user-agent": "PortalDeportivoBot/1.0" }, signal: AbortSignal.timeout(30000) })).json();
const rev = wiki.query.pages[0].revisions[0];
const past = JSON.parse(fs.readFileSync(new URL(`../src/lib/analytics/archives/${league}.json`, import.meta.url), "utf8")).rows.filter((r) => r[0] === 2026);
const clubs = new Set(past.flatMap((r) => [r[2], r[3]])), results = new Map(past.map((r) => [r[2] + "|" + r[3], r]));
const cup = []; let checked = 0;
for (const part of rev.slots.main.content.split(/(?=^===?\s*Matchday \d)/m)) {
  const round = Number(/^===?\s*Matchday (\d)/.exec(part)?.[1]);
  if (!round) continue;
  for (const box of part.split(/\{\{#invoke:Football box\|main/i).slice(1)) {
    const field = (k) => new RegExp(`^\\|\\s*${k}\\s*=\\s*(.*)$`, "m").exec(box)?.[1] ?? "";
    const team = (k) => { const m = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/.exec(field(k).replace(/\{\{fbaicon[^}]*\}\}/g, "")); const n = m?.[2] ?? m?.[1]; return CLUB[league][n] ?? n; };
    const [, y, mo, d] = /Start date\|(\d+)\|(\d+)\|(\d+)/.exec(field("date")) ?? [], time = /\d\d:\d\d/.exec(field("time"))?.[0];
    const home = team("team1"), away = team("team2");
    if (!y || !clubs.has(home) || !clubs.has(away)) throw Error(`${name}: partido sin interpretar (${home} - ${away})`);
    const date = `${y}-${mo.padStart(2, "0")}-${d.padStart(2, "0")}`, done = results.get(home + "|" + away);
    if (done) {
      const goals = /(\d+)[–−-](\d+)/.exec(field("score"));
      if (done[1] !== date || Number(goals?.[1]) !== done[4] || Number(goals?.[2]) !== done[5]) throw Error(`${name}: ${home} - ${away} no coincide con el archivo`);
      else checked++;
    } else if (date >= today) {
      // UEFA publishes Central European Time: UTC+1 from November to March, when these are played.
      if (!time || !/-(11|12|01|02|03)-/.test(date)) throw Error(`${name}: revisar el horario de ` + date);
      cup.push([league, round, date, home, away, new Date(`${date}T${time}:00+01:00`).toISOString()]);
    }
  }
}
console.log(name + ": iguales al archivo", checked, "de", past.length, "| por jugar", cup.length);
fs.writeFileSync(new URL(`../src/lib/analytics/calendar-${file}.json`, import.meta.url), JSON.stringify({ license: "CC-BY-SA-4.0", source: "https://en.wikipedia.org/wiki/" + encodeURIComponent(TITLE.replaceAll(" ", "_")), revision: rev.revid, updated: rev.timestamp.slice(0, 10), retrieved: today, rows: cup }) + "\n");
}
