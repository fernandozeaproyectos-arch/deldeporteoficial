// @ts-nocheck Rebuilds src/lib/profiles/catalog.json: bun scripts/build-profiles.ts [cache folder]
// Open sources only: Wikidata (CC0) for the facts of clubs and players, Wikipedia (CC BY-SA 4.0) for
// who is in each squad, shirt number and line. No API-Sports data may enter this file: the repository is public.
import fs from "node:fs";
import { CLUBS } from "../src/lib/profiles/clubs";

const UA = { "user-agent": "football-profile-builder/1.0 (scheduled manual run)" };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function retry(run) {
  for (let i = 0; ; i++) {
    try { return await run(); } catch (e) { if (i === 3) throw e; await wait(Math.max((e.after ?? 0) * 1000, 5000 * (i + 1))); }
  }
}
/** Both sites are free and shared: one request at a time, and never the same one twice while testing. */
const folder = process.argv[2];
let turn = Promise.resolve();
function polite(key, run) {
  const file = folder && `${folder}/${Bun.hash(key).toString(36)}.json`;
  if (file && fs.existsSync(file)) return Promise.resolve(JSON.parse(fs.readFileSync(file, "utf8")));
  const job = turn.then(() => retry(run)).then((v) => { if (file) fs.writeFileSync(file, JSON.stringify(v)); return v; });
  turn = job.catch(() => null).then(() => wait(1000));
  return job;
}
const refused = (site, r) => Object.assign(Error(`${site} ${r.status}`), { after: Number(r.headers.get("retry-after")) || 0 });
const chunks = (list, n) => Array.from({ length: Math.ceil(list.length / n) }, (_, i) => list.slice(i * n, (i + 1) * n));
const wiki = (params) => polite("w" + JSON.stringify(params), async () => {
  const r = await fetch("https://en.wikipedia.org/w/api.php?" + new URLSearchParams({ format: "json", formatversion: "2", action: "query", redirects: "1", maxlag: "5", ...params }), { headers: UA, signal: AbortSignal.timeout(50_000) });
  if (!r.ok) throw refused("wikipedia", r);
  return (await r.json()).query;
});
const sparql = (query) => polite("s" + query, async () => {
  const r = await fetch("https://query.wikidata.org/sparql?format=json", { method: "POST", headers: { ...UA, "content-type": "application/x-www-form-urlencoded", accept: "application/sparql-results+json" }, body: new URLSearchParams({ query }), signal: AbortSignal.timeout(58_000) });
  if (!r.ok) throw refused("wikidata", r);
  return (await r.json()).results.bindings.map((b) => Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value.replace("http://www.wikidata.org/entity/", "")])));
});
const LABEL = 'SERVICE wikibase:label{bd:serviceParam wikibase:language "es,mul,en".}';
const values = (ids) => ids.map((id) => "wd:" + id).join(" ");

/** Title → item, following redirects. */
async function items(titles) {
  const out = new Map();
  for (const part of chunks([...new Set(titles)], 50)) {
    const q = await wiki({ prop: "pageprops", ppprop: "wikibase_item", titles: part.join("|") });
    const next = new Map([...(q.normalized ?? []), ...(q.redirects ?? [])].map((x) => [x.from, x.to]));
    const found = new Map(q.pages.map((p) => [p.title, p.pageprops?.wikibase_item]));
    for (const t of part) {
      let at = t;
      for (let i = 0; i < 4 && next.has(at); i++) at = next.get(at);
      if (found.get(at)) out.set(t, found.get(at));
    }
  }
  return out;
}
/** First-team squad: the first group of player templates in the article. */
function squad(text) {
  const start = text.search(/\{\{\s*(?:fs start|football squad start)/i);
  if (start < 0) return [];
  const rest = text.slice(start);
  const end = rest.search(/\{\{\s*(?:fs end|football squad end)/i);
  return [...rest.slice(0, end < 0 ? 9000 : end).matchAll(/\{\{\s*(?:fs player|football squad player)\s*\|([\s\S]*?)\}\}(?=\s|$|\{|<)/gi)].flatMap(([, body]) => {
    const link = /name\s*=\s*(?:\{\{sortname\|([^|}]+)\|([^|}]+)(?:\|([^|}]+))?[^}]*\}\}|\[\[([^\]|]+)(?:\|[^\]]*)?\]\])/i.exec(body);
    if (!link) return [];
    const title = (link[4] ?? link[3] ?? `${link[1]} ${link[2]}`).trim();
    const no = Number(/\bno\s*=\s*(\d{1,2})\b/i.exec(body)?.[1]);
    const line = /\bpos\s*=\s*(GK|DF|MF|FW)/i.exec(body)?.[1]?.toUpperCase();
    return line ? [{ title, no: no || null, line, nat: nation(/\bnat\s*=\s*([^|}\n<]+)/i.exec(body)?.[1]) }] : [];
  });
}

/** Football nationality, by the FIFA code (or English name) of the squad list. */
const FIFA = "NIG Níger|SUD Sudán|PHI Filipinas|KVX Kosovo|SWI Suiza|CHE Suiza|ESP España|MEX México|ARG Argentina|ENG Inglaterra|ITA Italia|COL Colombia|FRA Francia|USA Estados Unidos|GER Alemania|BRA Brasil|URU Uruguay|NED Países Bajos|POR Portugal|BEL Bélgica|MAR Marruecos|SEN Senegal|CAN Canadá|UKR Ucrania|NGA Nigeria|ECU Ecuador|CRO Croacia|CIV Costa de Marfil|SWE Suecia|SUI Suiza|JPN Japón|DEN Dinamarca|CMR Camerún|ALG Argelia|SCO Escocia|PAR Paraguay|PRY Paraguay|GRE Grecia|CHI Chile|VEN Venezuela|TUR Turquía|POL Polonia|NOR Noruega|NIR Irlanda del Norte|WAL Gales|SRB Serbia|HUN Hungría|GHA Ghana|AUT Austria|KOR Corea del Sur|GEO Georgia|SVK Eslovaquia|MNE Montenegro|MLI Malí|KOS Kosovo|GUI Guinea|EGY Egipto|CZE República Checa|ALB Albania|SVN Eslovenia|RUS Rusia|ROU Rumanía|ROM Rumanía|KEN Kenia|JAM Jamaica|IRL Irlanda|FIN Finlandia|DOM República Dominicana|CRC Costa Rica|COD República Democrática del Congo|DRC República Democrática del Congo|ARM Armenia|ZIM Zimbabue|UZB Uzbekistán|TUN Túnez|PER Perú|PAN Panamá|MKD Macedonia del Norte|LUX Luxemburgo|KAZ Kazajistán|ISR Israel|ISL Islandia|IDN Indonesia|HON Honduras|HAI Haití|GUA Guatemala|GNB Guinea-Bisáu|GLP Guadalupe|GAB Gabón|CTA República Centroafricana|CPV Cabo Verde|BUL Bulgaria|BIH Bosnia y Herzegovina|BFA Burkina Faso|KSA Arabia Saudita|SAU Arabia Saudita|BOL Bolivia|AUS Australia|QAT Catar|IRQ Irak|IRN Irán|JOR Jordania|GAM Gambia|ANG Angola|RSA Sudáfrica|CGO República del Congo|TOG Togo|BEN Benín|CUW Curazao|SUR Surinam|NZL Nueva Zelanda|CYP Chipre|BLR Bielorrusia|MTN Mauritania|COM Comoras|MOZ Mozambique|ZAM Zambia|SLE Sierra Leona|LBY Libia|SYR Siria|PLE Palestina|SLV El Salvador|CUB Cuba|EQG Guinea Ecuatorial|EST Estonia|LVA Letonia|LTU Lituania|AZE Azerbaiyán|MDA Moldavia|FRO Islas Feroe|MAD Madagascar|YEM Yemen|SDN Sudán|LBR Liberia|UGA Uganda|TAN Tanzania|RWA Ruanda|BDI Burundi|CHA Chad|MTQ Martinica|TRI Trinidad y Tobago|NCA Nicaragua|SLO Eslovenia|SPA España|Spain España|Italy Italia|Bolivia Bolivia|Venezuela Venezuela|Morocco Marruecos|Panama Panamá|Angola Angola|Portugal Portugal|Belgium Bélgica|Guinea Guinea|Haiti Haití|New Zealand Nueva Zelanda|NGR Nigeria|GIN Guinea|SER Serbia|Mexico México|Argentina Argentina|Brazil Brasil|Uruguay Uruguay|Colombia Colombia|Paraguay Paraguay|France Francia|Ecuador Ecuador|Chile Chile|Peru Perú";
const NATIONS = new Map(FIFA.split("|").map((x) => { const [, code, name] = /^(New Zealand|\S+) (.+)$/.exec(x)!; return [code, name]; }));
const unknown = new Set();
function nation(code) { const k = code?.trim(); if (!k) return null; if (!NATIONS.has(k)) unknown.add(k); return NATIONS.get(k) ?? null; }
const PLAIN = { "Reino de los Países Bajos": "Países Bajos", "Reino de Dinamarca": "Dinamarca", "Estados Unidos de América": "Estados Unidos" };
const UK = ["Inglaterra", "Escocia", "Gales", "Irlanda del Norte"];
/** Football nationality first, then the other citizenships. Without it, only an unambiguous citizenship. */
function nations(football, f) {
  const civil = [...new Set(f.map((x) => PLAIN[x.countryLabel] ?? x.countryLabel).filter((x) => x && !/^Q\d+$/.test(x)))];
  if (!football) return civil.length === 1 ? civil : [];
  return [football, ...civil.filter((x) => x !== football && !(x === "Reino Unido" && UK.includes(football)))].slice(0, 2);
}

const clubItems = await items(CLUBS.map((c) => c.article));
const texts = new Map();
for (const part of chunks(CLUBS.map((c) => c.article), 10)) {
  const q = await wiki({ prop: "revisions", rvprop: "content|timestamp", rvslots: "main", titles: part.join("|") });
  const next = new Map([...(q.normalized ?? []), ...(q.redirects ?? [])].map((x) => [x.from, x.to]));
  for (const t of part) texts.set(t, q.pages.find((p) => p.title === (next.get(next.get(t)) ?? next.get(t) ?? t))?.revisions?.[0]);
}
const squads = new Map(CLUBS.map((c) => [c.slug, squad(texts.get(c.article)?.slots.main.content ?? "")]));
const playerItems = await items([...squads.values()].flat().map((p) => p.title));
const ids = [...new Set(playerItems.values())];

const [clubFacts, coaches] = await Promise.all([
  sparql(`SELECT ?c ?founded ?venueLabel ?cap ?cityLabel ?countryLabel WHERE{VALUES ?c{${values([...clubItems.values()])}} OPTIONAL{?c wdt:P571 ?founded} OPTIONAL{?c wdt:P115 ?venue. OPTIONAL{?venue wdt:P1083 ?cap}} OPTIONAL{?c wdt:P159 ?city} OPTIONAL{?c wdt:P17 ?country} ${LABEL}}`),
  sparql(`SELECT ?c ?coachLabel ?from ?rank WHERE{VALUES ?c{${values([...clubItems.values()])}} ?c p:P286 ?s. ?s ps:P286 ?coach; pq:P580 ?from; wikibase:rank ?rank. FILTER NOT EXISTS{?s pq:P582 ?to} FILTER(?rank!=wikibase:DeprecatedRank) ${LABEL}}`),
]);
const people = [], career = [];
for (const part of chunks(ids, 160)) {
  const [a, b] = await Promise.all([
    sparql(`SELECT ?p ?pLabel ?born ?prec ?height ?unit ?countryLabel ?cityLabel WHERE{VALUES ?p{${values(part)}} OPTIONAL{?p p:P569/psv:P569 [wikibase:timeValue ?born; wikibase:timePrecision ?prec]} OPTIONAL{?p p:P2048/psv:P2048 [wikibase:quantityAmount ?height; wikibase:quantityUnit ?unit]} OPTIONAL{?p wdt:P1532|wdt:P27 ?country} OPTIONAL{?p wdt:P19 ?city} ${LABEL}}`),
    sparql(`SELECT ?p ?t ?tLabel ?from ?to ?rank ?nation WHERE{VALUES ?p{${values(part)}} ?p p:P54 ?s. ?s ps:P54 ?t; wikibase:rank ?rank. FILTER(?rank!=wikibase:DeprecatedRank) OPTIONAL{?s pq:P580 ?from} OPTIONAL{?s pq:P582 ?to} BIND(EXISTS{?t wdt:P31/wdt:P279* wd:Q6979593} AS ?nation) ${LABEL}}`),
  ]);
  people.push(...a); career.push(...b);
}
const group = (rows, key) => rows.reduce((m, r) => m.set(r[key], [...(m.get(r[key]) ?? []), r]), new Map());
const facts = group(people, "p"), spells = group(career, "p"), venues = group(clubFacts, "c"), coach = group(coaches, "c");
const year = (v) => (v ? Number(v.slice(0, 4)) : null);
const one = (rows, key) => { const v = [...new Set((rows ?? []).map((r) => r[key]).filter((x) => x && !/^Q\d+$/.test(x)))]; return v.length === 1 ? v[0] : null; };
const slugOf = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ø/g, "o").replace(/ł/g, "l").replace(/ı/g, "i").replace(/đ/g, "d").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const today = new Date().toISOString().slice(0, 10);
const known = new Map(CLUBS.map((c) => [clubItems.get(c.article), c.name]));
const teamName = (item, label) => known.get(item) ?? label.replace(/^selección de fútbol /, "Selección ").replace(/ (?:F\.\s?C\.|FC|C\.F\.|CF)$/, "").replace(/^(?:F\.C\.|A\.S\.) /, "");
/** Contracts are sometimes stored with their future end: he is still there. */
const until = (v) => (year(v) > Number(today.slice(0, 4)) ? null : year(v));

const players = {}, clubs = {}, taken = new Set();
for (const c of CLUBS) {
  const q = clubItems.get(c.article), v = venues.get(q) ?? [];
  const now = [...new Set((coach.get(q) ?? []).map((x) => x.coachLabel))];
  const roster = [];
  for (const s of squads.get(c.slug)) {
    const id = playerItems.get(s.title), f = facts.get(id);
    if (!id || !f || /^Q\d+$/.test(f[0].pLabel)) continue;
    const born = [...new Set(f.filter((x) => x.prec === "11").map((x) => x.born.slice(0, 10)))];
    const age = born.length === 1 ? (Date.parse(today) - Date.parse(born[0])) / 31557600000 : null;
    // Minors never get a page; an impossible age means the wrong person.
    if (age === null || age < 18 || age > 45) continue;
    if (!players[id]) {
      // The usual name in the press is the one of the article, without its disambiguation.
      const name = s.title.replace(/ \(.*\)$/, "");
      let slug = slugOf(name);
      if (taken.has(slug)) slug += "-" + born[0].slice(0, 4);
      if (taken.has(slug)) slug += "-" + c.slug;
      taken.add(slug);
      const cm = f.filter((x) => x.height).map((x) => (x.unit === "Q174728" ? +x.height : x.unit === "Q11573" ? +x.height * 100 : NaN)).filter((n) => n > 150 && n < 215);
      const seen = new Set();
      const path = (spells.get(id) ?? []).filter((x) => !/^Q\d+$/.test(x.tLabel)).map((x) => ({ item: x.t, team: teamName(x.t, x.tLabel), from: year(x.from), to: until(x.to), national: x.nation === "true" }))
        .sort((x, y) => (x.from ?? 0) - (y.from ?? 0) || (x.to ?? 9999) - (y.to ?? 9999))
        .filter((x) => { const k = [x.team, x.from, x.to].join(); if (seen.has(k)) return false; seen.add(k); return true; });
      players[id] = { slug, name, full: f[0].pLabel === name ? null : f[0].pLabel, born: born[0], birthplace: one(f.filter((x) => !/hospital|clínica|maternidad/i.test(x.cityLabel ?? "")), "cityLabel")?.replace(/^Municipio de /, "") ?? null, countries: nations(s.nat, f), height: cm.length && Math.max(...cm) - Math.min(...cm) <= 3 ? Math.round(cm[0]) : null, line: s.line, no: s.no, club: c.slug,
        // Both sources place the player here today.
        confirmed: path.some((x) => x.item === q && x.to === null), career: path.map(({ item, ...x }) => x) };
    } else if (players[id].club !== c.slug) { (players[id].conflict ??= []).push(c.slug); }
    roster.push(id);
  }
  const caps = [...new Set(v.map((x) => Number(x.cap)).filter((n) => n >= 1000))];
  clubs[c.slug] = { item: q, founded: Number(one(v.map((x) => ({ y: String(year(x.founded) ?? "") })), "y")) || null, venue: one(v, "venueLabel"), capacity: caps.length === 1 ? caps[0] : null, city: one(v, "cityLabel"), country: one(v, "countryLabel"), coach: now.length === 1 ? now[0] : null, squadDate: texts.get(c.article)?.timestamp?.slice(0, 10) ?? null, listed: squads.get(c.slug).length, roster, ...c.fix };
}
// One coach cannot lead two clubs: the open data is late for at least one of them.
for (const c of Object.values(clubs)) c.twice = c.coach && Object.values(clubs).filter((x) => x.coach === c.coach).length > 1;
for (const c of Object.values(clubs)) { if (c.twice) c.coach = null; delete c.twice; }
// A player listed by two clubs belongs to the only one where the dated career places them this year (a signing
// announced for January is still at the old club); otherwise, to none until the sources agree.
const thisYear = Number(today.slice(0, 4));
for (const [id, p] of Object.entries(players)) {
  if (!p.conflict) continue;
  const at = (slug) => (spells.get(id) ?? []).some((x) => x.t === clubs[slug].item && year(x.from) !== null && year(x.from) <= thisYear && (until(x.to) === null || until(x.to) >= thisYear));
  const now = [p.club, ...p.conflict].filter(at);
  if (now.length !== 1) continue;
  for (const slug of [p.club, ...p.conflict]) if (slug !== now[0]) clubs[slug].roster = clubs[slug].roster.filter((x) => x !== id);
  if (now[0] !== p.club) { p.club = now[0]; p.no = squads.get(now[0]).find((x) => playerItems.get(x.title) === id)?.no ?? null; }
  p.confirmed = (spells.get(id) ?? []).some((x) => x.t === clubs[now[0]].item && until(x.to) === null);
  delete p.conflict;
  console.log("en dos plantillas", p.name, "→", now[0]);
}
const bad = new Set(Object.keys(players).filter((id) => players[id].conflict));
for (const id of bad) delete players[id];
for (const c of Object.values(clubs)) c.roster = c.roster.filter((id) => !bad.has(id));
fs.writeFileSync(new URL("../src/lib/profiles/catalog.json", import.meta.url), JSON.stringify({ retrieved: today, clubs, players }) + "\n");
for (const [slug, c] of Object.entries(clubs)) console.log(slug.padEnd(24), c.item, c.founded, c.venue, c.capacity, c.city, "|", c.coach, "|", c.squadDate, "| lista", c.listed, "fichas", c.roster.length, "coinciden", c.roster.filter((id) => players[id].confirmed).length);
console.log("jugadores", Object.keys(players).length, "conflictos", bad.size);
if (unknown.size) console.log("códigos de país sin nombre", [...unknown].join());
