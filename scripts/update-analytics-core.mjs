// Pure rules of the weekly Analytics update. No network and no disk: see update-analytics.mjs.
const MONTHS = "january february march april may june july august september october november december".split(" ");
const two = (n) => String(n).padStart(2, "0");
export const SEASON = 2026;

/** Date of a Wikipedia field: "{{Start date|2026|9|17}}" or "17 September 2026". */
export function wikiDate(s = "") {
  let m = /start date[^|]*\|\s*(?:df=\w+\|)?\s*(\d{4})\|(\d+)\|(\d+)/i.exec(s);
  if (m) return `${m[1]}-${two(m[2])}-${two(m[3])}`;
  m = /(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/.exec(s);
  const month = m ? MONTHS.indexOf(m[2].toLowerCase()) + 1 : 0;
  return month ? `${m[3]}-${two(month)}-${two(m[1])}` : null;
}
const goals = (s = "") => {
  const m = /(\d+)\s*(?:[–−-]|&ndash;)\s*(\d+)/.exec(s.replace(/<!--[\s\S]*?-->|<ref[\s\S]*?(?:<\/ref>|\/>)|<[^>]+>/g, ""));
  return m ? [Number(m[1]), Number(m[2])] : null;
};
const article = (s = "") => {
  const m = /\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/.exec(s);
  return (m?.[2] ?? m?.[1] ?? "").trim();
};
/** League results grid: every "match_HOME_AWAY = 2–1" of the season page. */
export function wikiGrid(text, codes) {
  const out = new Map(), seen = new Set();
  for (const m of text.matchAll(/\|\s*match_([^\s_=|]+)_([^\s_=|]+)[ \t]*=[ \t]*([^\n]*)/g)) {
    for (const code of [m[1], m[2]]) {
      if (!codes[code]) throw Error(`sigla desconocida en Wikipedia: ${code}`);
      seen.add(code);
    }
    const score = goals(m[3].replace(/\{\{.*?\}\}|\[\[[^\]|]*\|/g, ""));
    if (score) out.set(`${codes[m[1]]}|${codes[m[2]]}`, { score });
  }
  if (seen.size !== Object.keys(codes).length) throw Error(`Wikipedia muestra ${seen.size} de ${Object.keys(codes).length} equipos`);
  return out;
}
/** Cup matches ("football box") of the league phase and knockout pages. */
export function wikiBoxes(text, names, clubs) {
  const out = [];
  for (const part of text.split(/\{\{\s*(?:#invoke:\s*)?football ?box(?=[\s|])/i).slice(1)) {
    const field = (k) => new RegExp(`^\\|\\s*${k}\\s*=[ \\t]*(.*)$`, "mi").exec(part)?.[1] ?? "";
    const score = goals(field("score"));
    if (!score) continue;
    const [home, away] = ["team1", "team2"].map((k) => { const n = article(field(k)); return names[n] ?? n; });
    const date = wikiDate(field("date"));
    if (!date || !clubs.has(home) || !clubs.has(away)) throw Error(`partido de Wikipedia sin interpretar: ${home} - ${away}`);
    out.push({ home, away, date, score, extra: /yes/i.test(field("aet")) });
  }
  return out;
}
export function parseCsv(text) {
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) { if (c !== '"') cell += c; else if (text[i + 1] === '"') { cell += c; i++; } else quoted = false; }
    else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n") { row.push(cell.replace(/\r$/, "")); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  const [head, ...body] = rows;
  const need = ["date", "kickoff_time", "league", "home_team", "away_team", "home_score", "away_score", "home_ht_score", "away_ht_score"];
  if (!need.every((k) => head?.includes(k))) throw Error("Jingbifen cambió el formato de su archivo");
  return body.filter((r) => r.length === head.length).map((r) => Object.fromEntries(head.map((k, i) => [k, r[i]])));
}
const whole = (s) => (/^\d{1,2}$/.test(s) ? Number(s) : null);
/** Jingbifen dates are Chinese time; the archive keeps the local day of the competition. */
export function csvMatches(rows, source, clubs, from) {
  const out = [];
  for (const r of rows) {
    if (r.league !== source.jingbifen) continue;
    const at = Date.parse(`${r.date}T${r.kickoff_time}+08:00`);
    if (!Number.isFinite(at)) throw Error(`fecha ilegible en Jingbifen: ${r.date} ${r.kickoff_time}`);
    const date = new Intl.DateTimeFormat("sv-SE", { timeZone: source.timezone }).format(at);
    if (date < from) continue;
    const [home, away] = [r.home_team, r.away_team].map((n) => source.names[n] ?? n);
    if (!clubs.has(home) || !clubs.has(away)) throw Error(`equipo sin equivalencia en Jingbifen: ${home} - ${away}`);
    const score = [whole(r.home_score), whole(r.away_score)];
    if (score.includes(null)) continue;
    let half = [whole(r.home_ht_score), whole(r.away_ht_score)];
    if (half.includes(null) || half[0] > score[0] || half[1] > score[1]) half = [null, null];
    out.push({ home, away, date, score, half });
  }
  return out;
}
const same = (a, b) => a[0] === b[0] && a[1] === b[1];
const days = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;

/**
 * Decides what enters a competition. A result needs both sources with the same score;
 * a published result is never rewritten: any disagreement with it stops the competition.
 */
export function decide({ rows, csv, wiki, cup, today }) {
  const current = rows.filter((r) => r[0] === SEASON);
  const key = (h, a, d) => (cup ? `${h}|${a}|${d}` : `${h}|${a}`);
  const known = new Map(current.map((r) => [key(r[2], r[3], r[1]), r]));
  const first = new Map(), result = { added: [], pending: [], extra: [], stop: [], checked: 0 };
  for (const m of csv) {
    const k = key(m.home, m.away, m.date), old = first.get(k);
    if (old && !same(old.score, m.score)) result.stop.push(`${m.home} - ${m.away}: Jingbifen lo repite con marcadores distintos`);
    first.set(k, m);
  }
  const second = cup ? new Map(wiki.map((m) => [key(m.home, m.away, m.date), m])) : wiki;
  for (const [k, r] of known) {
    const saved = [r[4], r[5]], found = [first.get(k), second.get(k)].filter(Boolean);
    const other = found.find((m) => !same(m.score, saved));
    if (other) result.stop.push(`${r[2]} - ${r[3]} (${r[1]}): publicado ${saved.join("-")}, ahora una fuente dice ${other.score.join("-")}`);
    else if (found.length) result.checked++;
  }
  // Without this, an emptied page or file would look like a quiet week.
  for (const [name, source] of [["Jingbifen", first], ["Wikipedia", second]]) {
    const n = [...known.keys()].filter((k) => source.has(k)).length;
    if (n < known.size * 0.9) result.stop.push(`${name} solo reconoce ${n} de ${known.size} resultados ya publicados`);
  }
  const fresh = [];
  for (const k of new Set([...first.keys(), ...second.keys()])) {
    if (known.has(k)) continue;
    const a = first.get(k), b = second.get(k), [home, away] = k.split("|"), date = a?.date ?? b?.date ?? null;
    const label = `${home} - ${away}${date ? ` (${date})` : ""}`;
    if (b?.extra) { result.extra.push(label); continue; }
    if (!a || !b) { result.pending.push({ label, date, why: `solo aparece en ${a ? "Jingbifen" : "Wikipedia"}` }); continue; }
    if (!same(a.score, b.score)) { result.pending.push({ label, date, why: `Jingbifen dice ${a.score.join("-")} y Wikipedia ${b.score.join("-")}` }); continue; }
    if (date > today) { result.stop.push(`${label}: tiene resultado con fecha futura`); continue; }
    fresh.push([SEASON, date, home, away, ...a.score, ...a.half]);
  }
  fresh.sort((x, y) => x[1].localeCompare(y[1]) || x[2].localeCompare(y[2]) || x[3].localeCompare(y[3]));
  const played = [...current];
  for (const r of fresh) {
    const clash = played.find((p) => days(p[1], r[1]) < 2 && [p[2], p[3]].some((t) => t === r[2] || t === r[3]));
    if (clash) result.stop.push(`${r[2]} - ${r[3]} (${r[1]}): un equipo jugaría dos veces en menos de dos días`);
    played.push(r);
  }
  result.added = fresh;
  return result;
}
export const sortRows = (rows) => rows.sort((a, b) => a[1].localeCompare(b[1]) || a[2].localeCompare(b[2]) || a[3].localeCompare(b[3]));
