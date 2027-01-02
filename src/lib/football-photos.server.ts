// Fotos libres para las piezas de Analytics de fútbol: el jugador estrella y el
// estadio de cada club, desde Wikidata y Wikimedia Commons, siempre con autor y
// licencia. Si no hay licencia libre confirmada, no hay foto.
import { plain } from "./ig-selection";

const HEADERS = { "user-agent": "DelDeporte/1.0 (https://deldeporte.com)", accept: "application/sparql-results+json" };
const TTL = 24 * 3600_000;

export type FreePhoto = { name: string; url: string; page: string; credit: string };
export type TeamVisual = { star: FreePhoto | null; stadium: FreePhoto | null };

const cache = new Map<string, { at: number; value: Promise<TeamVisual> }>();

const stripTags = (h?: string) => (h ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const fileOf = (uri: string) => decodeURIComponent(String(uri).split("Special:FilePath/")[1] ?? "").replace(/_/g, " ");
export const commonsThumb = (file: string, width: number) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, "_"))}?width=${width}`;

async function sparql(query: string): Promise<any[]> {
  const r = await fetch("https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(query), {
    headers: HEADERS,
    signal: AbortSignal.timeout(12_000),
  });
  if (!r.ok) throw new Error(`Wikidata ${r.status}`);
  return ((await r.json()) as any).results?.bindings ?? [];
}

/** Variantes del nombre con que API-Football llama al club ("Villarreal" → "Villarreal CF"…). */
export function nameVariants(name: string) {
  const base = name.replace(/\s+/g, " ").trim();
  const bare = base.replace(/^(FC|CF|CD|SD|UD|RC|RCD|AC|AS|SS|SSC|US|OGC|RB|VfB|VfL|SC|SV|Club)\s+/i, "").replace(/\s+(FC|CF|SC|AFC)$/i, "");
  const out = new Set([base, bare, `${bare} FC`, `FC ${bare}`, `${bare} CF`, `Club ${bare}`, `${bare} Club de Fútbol`]);
  // Casos de API-Football con nombre distinto al de Wikidata.
  const special: Record<string, string[]> = {
    "guadalajara chivas": ["C.D. Guadalajara", "Club Deportivo Guadalajara"],
    "club america": ["Club América"],
    america: ["Club América"],
    "paris saint germain": ["Paris Saint-Germain F.C.", "Paris Saint-Germain"],
    "bayern munich": ["FC Bayern Munich", "Bayern Munich"],
    "inter": ["Inter Milan"],
    "ac milan": ["AC Milan"],
    "atletico madrid": ["Atlético Madrid"],
    "manchester united": ["Manchester United F.C."],
    "manchester city": ["Manchester City F.C."],
  };
  for (const s of special[plain(base).replace(/[^a-z ]/g, "").trim()] ?? []) out.add(s);
  return [...out].filter((v) => v.length > 2);
}

/** Autor y licencia de cada archivo de Commons (solo licencias libres). */
async function licensed(files: string[]) {
  const meta = new Map<string, { credit: string; date: string }>();
  if (!files.length) return meta;
  const r = await fetch(
    "https://commons.wikimedia.org/w/api.php?" +
      new URLSearchParams({
        action: "query",
        format: "json",
        formatversion: "2",
        prop: "imageinfo",
        iiprop: "extmetadata",
        titles: files.map((f) => "File:" + f).join("|"),
      }),
    { headers: { "user-agent": HEADERS["user-agent"] }, signal: AbortSignal.timeout(10_000) },
  );
  if (!r.ok) return meta;
  for (const p of ((await r.json()) as any).query?.pages ?? []) {
    const m = p.imageinfo?.[0]?.extmetadata;
    const license = stripTags(m?.LicenseShortName?.value);
    if (!m || !license || /fair use|non-free/i.test(license)) continue;
    const author = stripTags(m.Artist?.value).slice(0, 50) || "Wikimedia Commons";
    const date = (stripTags(m.DateTimeOriginal?.value).match(/\d{4}-\d{2}(-\d{2})?/) ?? [""])[0];
    meta.set(String(p.title).slice(5), { credit: `${author} · ${license}`, date });
  }
  return meta;
}

async function lookup(name: string): Promise<TeamVisual> {
  const values = nameVariants(name)
    .flatMap((v) => [`"${v.replace(/["\\]/g, "")}"@en`, `"${v.replace(/["\\]/g, "")}"@es`])
    .join(" ");
  // El club con más artículos en Wikipedia que lleve ese nombre (el primer equipo, no el filial).
  const clubs = await sparql(
    `SELECT ?club ?links ?venue ?venueLabel ?vimg WHERE {
      VALUES ?name { ${values} }
      ?club rdfs:label|skos:altLabel ?name; wdt:P31 wd:Q476028; wikibase:sitelinks ?links.
      OPTIONAL { ?club wdt:P115 ?venue. ?venue wdt:P18 ?vimg. }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". }
    } ORDER BY DESC(?links) LIMIT 5`,
  );
  const top = clubs[0];
  if (!top) return { star: null, stadium: null };
  const qid = String(top.club.value).split("/").pop()!;
  const venueRow = clubs.find((c) => c.club.value === top.club.value && c.vimg);
  // Jugador de la plantilla actual con más artículos en Wikipedia y foto. Se descarta a quien
  // ya figura en otro club después (Wikidata a veces no cierra la etapa anterior).
  const players = await sparql(
    `SELECT ?player ?playerLabel ?img ?links ?start WHERE {
      ?player p:P54 ?st. ?st ps:P54 wd:${qid}; pq:P580 ?start.
      FILTER NOT EXISTS { ?st pq:P582 ?end }
      FILTER(YEAR(?start) >= ${new Date().getUTCFullYear() - 6})
      ?player wdt:P106 wd:Q937857; wdt:P18 ?img; wikibase:sitelinks ?links.
      FILTER NOT EXISTS { ?player wdt:P570 ?died }
      FILTER NOT EXISTS {
        ?player p:P54 ?st2. ?st2 ps:P54 ?other; pq:P580 ?s2.
        ?other wdt:P31 wd:Q476028.
        FILTER(?other != wd:${qid} && ?s2 > ?start)
      }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". }
    } ORDER BY DESC(?links) LIMIT 6`,
  );
  // Solo una foto hecha desde que llegó al club (o con el club en el nombre del archivo):
  // así no sale con la camiseta de su equipo anterior.
  const token = plain(name).replace(/\b(fc|cf|club|cd|deportivo)\b/g, "").trim().split(/\s+/)[0] ?? "";
  const venueFile = venueRow ? fileOf(venueRow.vimg.value) : "";
  const meta = await licensed([...players.map((p) => fileOf(p.img.value)), venueFile].filter(Boolean)).catch(
    () => new Map<string, { credit: string; date: string }>(),
  );
  const photo = (file: string, label: string, width: number): FreePhoto | null => {
    const m = file ? meta.get(file) : undefined;
    return m
      ? { name: label, url: commonsThumb(file, width), page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, "_"))}`, credit: m.credit }
      : null;
  };
  const star = players.find((p) => {
    const file = fileOf(p.img.value);
    const m = meta.get(file);
    if (!m) return false;
    const since = String(p.start?.value ?? "").slice(0, 7);
    return (token.length > 3 && plain(file).includes(token)) || (!!m.date && !!since && m.date.slice(0, 7) >= since);
  });
  return {
    star: star ? photo(fileOf(star.img.value), String(star.playerLabel?.value ?? ""), 1200) : null,
    stadium: venueFile ? photo(venueFile, String(venueRow.venueLabel?.value ?? ""), 1600) : null,
  };
}

/** Jugador estrella y estadio de un club (caché de 24 h; sin red o sin licencia, nulos). */
export function teamVisual(name: string): Promise<TeamVisual> {
  const key = plain(name);
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const value = lookup(name).catch((e) => { if (process.env.DEBUG_PHOTOS) console.error(e); return { star: null, stadium: null }; });
  cache.set(key, { at: Date.now(), value });
  return value;
}

/** Línea de créditos para el pie de la pieza. */
export function photoCredits(photos: (FreePhoto | null | undefined)[]) {
  const list = photos.filter((p): p is FreePhoto => !!p);
  if (!list.length) return "";
  return "Fotos: " + list.map((p) => `${p.name} — ${p.credit}`).join(" · ") + " / Wikimedia Commons";
}
