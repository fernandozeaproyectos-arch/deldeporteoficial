import { clubKey, photoUrl, type LibraryPhoto } from "./photo-library";
// Fotos libres para las piezas de Analytics de fútbol: el jugador estrella y el
// estadio de cada club, desde Wikidata y Wikimedia Commons, siempre con autor y
// licencia. Si no hay licencia libre confirmada, no hay foto.
import { plain } from "./ig-selection";

const HEADERS = { "user-agent": "DelDeporte/1.0 (https://deldeporte.com)", accept: "application/sparql-results+json" };
const TTL = 24 * 3600_000;

export type FreePhoto = { name: string; url: string; page: string; credit: string; own?: boolean };
export type TeamVisual = { star: FreePhoto | null; stadium: FreePhoto | null };

const cache = new Map<string, { at: number; value: Promise<TeamVisual> }>();

const stripTags = (h?: string) => (h ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const fileOf = (uri: string) => decodeURIComponent(String(uri).split("Special:FilePath/")[1] ?? "").replace(/_/g, " ");
export const commonsThumb = (file: string, width: number) =>
  `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(file.replace(/ /g, "_"))}?width=${width}`;

/** Diagnóstico: si está activo, cada paso de la búsqueda de fotos deja una línea (ruta de vista previa). */
let TRACE: string[] | null = null;
const note = (m: string) => { if (TRACE) TRACE.push(m); };

async function sparql(query: string): Promise<any[]> {
  const r = await fetch("https://query.wikidata.org/sparql?format=json&query=" + encodeURIComponent(query), {
    headers: HEADERS,
    signal: AbortSignal.timeout(12_000),
  });
  if (!r.ok) { note(`Wikidata respondió ${r.status}`); throw new Error(`Wikidata ${r.status}`); }
  return ((await r.json()) as any).results?.bindings ?? [];
}

/** Variantes del nombre con que API-Football llama al club ("Villarreal" → "Villarreal CF"…). */
export function nameVariants(name: string) {
  const base = name.replace(/\s+/g, " ").trim();
  const bare = base.replace(/^(FC|CF|CD|SD|UD|RC|RCD|AC|AS|SS|SSC|US|OGC|RB|VfB|VfL|SC|SV|Club)\s+/i, "").replace(/\s+(FC|CF|SC|AFC)$/i, "");
  const out = new Set([base, bare, `${bare} FC`, `${bare} F.C.`, `${bare} A.F.C.`, `FC ${bare}`, `${bare} CF`, `Club ${bare}`, `${bare} Club de Fútbol`]);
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

type Meta = { credit: string; date: string; about: string; w: number; h: number; cats: string };

/** Fotos de selección nacional o de torneos de selecciones: nunca valen para un club. */
const NATIONAL_RX =
  /\b(national (football )?team|seleccion|selecao|selection nationale|nationalmannschaft|nazionale|equipe de france|world cup|copa (mundial|del mundo|america)|mundial \d{4}|fifa \d{4}|uefa euro|euro 20\d\d|nations league|olympic|juegos olimpicos|(spain|portugal|france|england|germany|brazil|argentina|italy|netherlands|belgium|croatia|uruguay|mexico|colombia|norway|morocco) (vs|v|-) )/;

/** La foto es del jugador con este club: el club aparece en el nombre, las categorías o la descripción. */
export function photoFitsClub(about: string, clubNames: string[]) {
  if (NATIONAL_RX.test(about)) return false;
  return clubNames.some((n) => n.length > 3 && about.includes(n));
}

/** Autor y licencia de cada archivo de Commons (solo licencias libres). */
/**
 * Retrato del jugador, no una foto de grada: encuadre vertical o casi cuadrado. Las panorámicas
 * de partido dejan al jugador diminuto y se descartan.
 */
export function isPortrait(m: { w: number; h: number }) {
  return !m.w || !m.h || m.h >= m.w * 0.8;
}

/** La foto es DEL jugador: su nombre completo figura como categoría (el tema de la foto en Commons). */
export function aboutPlayer(m: { cats: string }, label: string) {
  const name = plain(label).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
  return !!name && m.cats.includes(name);
}

/** Gesto que no queremos en una figura: lesión, caída, tristeza, protesta, expulsión. */
export const MOOD_BAD_RX = /\b(injur\w*|lesion\w*|lesionad\w*|fall\w*|fallen|caid[oa]|sad|dejected|disappoint\w*|crying|llora\w*|tears|red card|tarjeta roja|protest\w*|argu\w*|sent off|expuls\w*|defeat|derrota|lament\w*|stretcher|camilla|crowd|fans|supporters|aficion\w*|stands|grada)\b/;
/** Gesto que sí queremos: celebración, gol, fuerza, alegría, trofeo, retrato. */
export const MOOD_GOOD_RX = /\b(celebrat\w*|celebra\w*|festej\w*|goal|gol|scor\w*|trophy|trofeo|champion\w*|campeon\w*|smil\w*|sonri\w*|portrait|retrato|headshot|joy|alegr\w*|victory|victoria|captain|capitan)\b/;

/** Puntuación del gesto: fuera lo negativo; arriba la celebración y el retrato. */
export function moodScore(about: string) {
  if (MOOD_BAD_RX.test(about)) return -1;
  return MOOD_GOOD_RX.test(about) ? 2 : 1;
}

/** Lado corto mínimo de una foto para usarla a sangre. */
export const MIN_SIDE = 1000;

async function licensed(files: string[]) {
  const meta = new Map<string, Meta>();
  if (!files.length) return meta;
  const r = await fetch(
    "https://commons.wikimedia.org/w/api.php?" +
      new URLSearchParams({
        action: "query",
        format: "json",
        formatversion: "2",
        prop: "imageinfo",
        iiprop: "extmetadata|size",
        iiextmetadatafilter: "LicenseShortName|Artist|DateTimeOriginal|Categories|ImageDescription|ObjectName",
        titles: files.map((f) => "File:" + f).join("|"),
      }),
    { headers: { "user-agent": HEADERS["user-agent"] }, signal: AbortSignal.timeout(10_000) },
  );
  if (!r.ok) { note(`Commons (licencias) respondió ${r.status}`); return meta; }
  for (const p of ((await r.json()) as any).query?.pages ?? []) {
    const m = p.imageinfo?.[0]?.extmetadata;
    // Calidad mínima: nada por debajo de 1000 px en el lado corto (se vería pixelado a sangre).
    const iw = Number(p.imageinfo?.[0]?.width ?? 0);
    const ih = Number(p.imageinfo?.[0]?.height ?? 0);
    if (iw && ih && Math.min(iw, ih) < MIN_SIDE) continue;
    const license = stripTags(m?.LicenseShortName?.value);
    if (!m || !license || /fair use|non-free/i.test(license)) continue;
    const author = stripTags(m.Artist?.value).slice(0, 50) || "Wikimedia Commons";
    const date = (stripTags(m.DateTimeOriginal?.value).match(/\d{4}-\d{2}(-\d{2})?/) ?? [""])[0];
    const title = String(p.title).slice(5);
    const about = plain([title, stripTags(m.Categories?.value), stripTags(m.ImageDescription?.value), stripTags(m.ObjectName?.value)].join(" "));
    meta.set(title, { credit: `${author} · ${license}`, date, about, w: iw, h: ih, cats: plain(stripTags(m.Categories?.value)) });
  }
  return meta;
}

/** Archivos de imagen de Commons que responden a una búsqueda (máx. 6). */
async function commonsSearch(q: string, limit = 6): Promise<string[]> {
  const r = await fetch(
    "https://commons.wikimedia.org/w/api.php?" +
      new URLSearchParams({ action: "query", format: "json", formatversion: "2", list: "search", srnamespace: "6", srlimit: String(limit), srsearch: `${q} filetype:bitmap` }),
    { headers: { "user-agent": HEADERS["user-agent"] }, signal: AbortSignal.timeout(10_000) },
  );
  if (!r.ok) { note(`Commons (búsqueda «${q}») respondió ${r.status}`); return []; }
  return (((await r.json()) as any).query?.search ?? []).map((x: any) => String(x.title).slice(5)).filter((t: string) => /\.(jpe?g|png|webp)$/i.test(t));
}

/** País de cada liga (Wikidata), para no confundir clubes homónimos (el Arsenal de Londres y el de Lesoto). */
const LEAGUE_COUNTRY: Record<number, string> = { 39: "Q145", 140: "Q29", 135: "Q38", 78: "Q183", 61: "Q142", 262: "Q96", 253: "Q30" };

async function lookup(name: string, league?: number): Promise<TeamVisual> {
  const country = league ? LEAGUE_COUNTRY[league] : undefined;
  const values = nameVariants(name)
    .flatMap((v) => [`"${v.replace(/["\\]/g, "")}"@en`, `"${v.replace(/["\\]/g, "")}"@es`])
    .join(" ");
  // El club con más artículos en Wikipedia que lleve ese nombre (el primer equipo, no el filial).
  const clubs = await sparql(
    `SELECT ?club ?links ?venue ?venueLabel ?vimg WHERE {
      VALUES ?name { ${values} }
      VALUES ?type { wd:Q476028 wd:Q103229495 wd:Q15944511 }
      ?club rdfs:label|skos:altLabel ?name; wdt:P31 ?type; wikibase:sitelinks ?links.
      ${country ? `?club wdt:P17 wd:${country}.` : ""}
      OPTIONAL { ?club wdt:P115 ?venue. ?venue wdt:P18 ?vimg. }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". }
    } ORDER BY DESC(?links) LIMIT 5`,
  );
  const top = clubs[0];
  note(`Clubes: ${clubs.map((c) => `${String(c.club.value).split("/").pop()} (${c.links.value}) ${c.venueLabel?.value ?? ""}`).join(" | ") || "ninguno"}`);
  if (!top) return { star: null, stadium: null };
  const qid = String(top.club.value).split("/").pop()!;
  const venueRow = clubs.find((c) => c.club.value === top.club.value && c.vimg);
  // Jugador de la plantilla actual con más artículos en Wikipedia y foto. Se descarta a quien
  // ya figura en otro club después (Wikidata a veces no cierra la etapa anterior).
  const players = await sparql(
    `SELECT ?player ?playerLabel ?img ?links ?start ?cat WHERE {
      ?player p:P54 ?st. ?st ps:P54 wd:${qid}; pq:P580 ?start.
      OPTIONAL { ?player wdt:P373 ?cat }
      FILTER NOT EXISTS { ?st pq:P582 ?end }
      FILTER(YEAR(?start) >= ${new Date().getUTCFullYear() - 6})
      ?player wdt:P106 wd:Q937857; wdt:P18 ?img; wikibase:sitelinks ?links.
      FILTER NOT EXISTS { ?player wdt:P570 ?died }
      FILTER NOT EXISTS {
        ?player p:P54 ?st2. ?st2 ps:P54 ?other; pq:P580 ?s2.
        VALUES ?otype { wd:Q476028 wd:Q103229495 wd:Q15944511 }
        ?other wdt:P31 ?otype.
        FILTER(?other != wd:${qid} && ?s2 > ?start)
      }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "es,en". }
    } ORDER BY DESC(?links) LIMIT 6`,
  );
  // Solo una foto con la camiseta de ESTE club: el club tiene que aparecer en el archivo
  // (nombre, categorías o descripción) y no puede ser de una selección nacional.
  const clubNames = nameVariants(name).map((v) => plain(v).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim());
  const venueFile = venueRow ? fileOf(venueRow.vimg.value) : "";
  const meta = await licensed([...players.map((p) => fileOf(p.img.value)), venueFile].filter(Boolean)).catch(() => new Map<string, Meta>());
  const photo = (file: string, label: string, width: number): FreePhoto | null => {
    const m = file ? meta.get(file) : undefined;
    return m
      ? { name: label, url: commonsThumb(file, width), page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, "_"))}`, credit: m.credit }
      : null;
  };
  // La figura de más peso con una foto de poder o alegría: retrato con la camiseta del club, nunca caído,
  // lesionado ni una foto de grada. Entre los tres primeros de la plantilla gana el mejor gesto.
  for (const p of players) {
    const f = fileOf(p.img.value);
    const m = meta.get(f);
    note(`Jugador ${p.playerLabel?.value}: ${f} → ${!m ? "sin licencia/datos o < 1000 px" : `club ${photoFitsClub(m.about, clubNames) ? "sí" : "no"} · retrato ${isPortrait(m) ? "sí" : "no"} (${m.w}×${m.h}) · gesto ${moodScore(m.about)}`}`);
  }
  let star: FreePhoto | null = null;
  const fitting = players
    .map((p, i) => ({ p, i, file: fileOf(p.img.value) }))
    .filter(({ file }) => {
      const m = meta.get(file);
      const since = String(players.find((p) => fileOf(p.img.value) === file)?.start?.value ?? "").slice(0, 10);
      const inSpell = !since || !m?.date || m.date >= since.slice(0, m.date.length);
      return !!m && inSpell && photoFitsClub(m.about, clubNames) && isPortrait(m) && moodScore(m.about) > 0;
    })
    .sort((a, b) => moodScore(meta.get(b.file)!.about) - moodScore(meta.get(a.file)!.about) || a.i - b.i);
  if (fitting[0]) star = photo(fitting[0].file, String(fitting[0].p.playerLabel?.value ?? ""), 1200);
  // Si la foto principal de Wikidata no es con el club, se busca en Commons una del jugador con el club.
  for (const p of players.slice(0, 4)) {
    if (star) break;
    const label = String(p.playerLabel?.value ?? "");
    // En la galería oficial del jugador en Commons (su categoría de Wikidata): se queda la foto que sea
    // con la camiseta del club, en retrato y con buen gesto.
    const cat = String(p.cat?.value ?? label);
    const q = `incategory:"${cat.replace(/"/g, "")}"`;
    const files = await commonsSearch(q, 40).catch((e) => { note(`Commons búsqueda «${q}» falló: ${(e as Error).message}`); return [] as string[]; });
    note(`Commons búsqueda «${q}»: ${files.length} archivos`);
    const found = await licensed(files).catch(() => new Map<string, Meta>());
    for (const f of files) {
      const m = found.get(f);
      note(`  Commons ${label}: ${f} → ${!m ? "sin licencia/datos o < 1000 px" : `club ${photoFitsClub(m.about, clubNames) ? "sí" : "no"} · retrato ${isPortrait(m) ? "sí" : "no"} · tema ${aboutPlayer(m, label) ? "sí" : "no"} · gesto ${moodScore(m.about)}`}`);
    }
    for (const f of files) {
      const m = found.get(f);
      // Con la camiseta ACTUAL: la foto tiene que ser de después de su llegada al club
      // (descarta fotos de partidos contra este club con la camiseta de otro).
      const since = String(p.start?.value ?? "").slice(0, 10);
      const inSpell = !!m?.date && (!since || m.date >= since.slice(0, m.date.length));
      if (m && inSpell && photoFitsClub(m.about, clubNames) && isPortrait(m) && moodScore(m.about) > 0) {
        meta.set(f, m);
        star = photo(f, label, 1200);
        break;
      }
    }
  }
  // El estadio, mejor lleno de aficionados en día de partido que vacío o visto desde fuera.
  const venueName = String(venueRow?.venueLabel?.value ?? "");
  const full = venueName ? await crowdedVenue(venueName, name).catch(() => null) : null;
  note(`Estadio: ${venueName || "sin estadio"} · con público: ${full ? full.page : "no encontrado"} · Wikidata: ${venueFile || "-"}`);
  return {
    star,
    stadium: full ?? (venueFile && officialVenueOk(venueFile, meta.get(venueFile)) ? photo(venueFile, venueName, 1600) : null),
  };
}

/** Palabras de un archivo de Commons que indican estadio con público en un partido. */
export const CROWD_RX = /\b(crowd|fans|supporters|match|matchday|vs\.?|v\.|derby|game|afici[oó]n|hinchas|partido|full|sold out|tifo)\b/i;

/** Foto libre del estadio con público: busca en Commons y exige el nombre del estadio y señales de partido. */
async function crowdedVenue(venue: string, club: string): Promise<FreePhoto | null> {
  // Fotos cuyo título nombra al estadio; de ellas, una panorámica del interior en día de partido.
  const name = venue.replace(/"/g, "");
  const files = [
    ...new Set([
      ...(await commonsSearch(`intitle:"${name}"`, 40).catch(() => [] as string[])),
      ...(await commonsSearch(`"${name}" match`, 20).catch(() => [] as string[])),
    ]),
  ];
  note(`Commons estadio «${name}»: ${files.length} archivos`);
  if (!files.length) return null;
  const meta = await licensed(files).catch(() => new Map<string, Meta>());
  const best = files
    .map((f) => ({ f, m: meta.get(f) }))
    // Tiene que nombrar al club (evita estadios homónimos de otras ciudades, como otro «Metropolitano»).
    .filter((x): x is { f: string; m: Meta } => !!x.m && stadiumShot(`${x.f} ${x.m.about}`, x.m) && photoFitsClub(plain(`${x.f} ${x.m.about}`), clubWords(club)))
    .sort((a, b) => stadiumScore(`${b.f} ${b.m.about}`) - stadiumScore(`${a.f} ${a.m.about}`) || b.m.w - a.m.w)[0];
  note(`Estadio elegido: ${best ? best.f : "ninguno"}`);
  if (!best) return null;
  return {
    name: venue,
    url: commonsThumb(best.f, 1600),
    page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(best.f.replace(/ /g, "_"))}`,
    credit: best.m.credit,
  };
}

const clubWords = (club: string) => nameVariants(club).map((v) => plain(v).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim());

/** Lo que NO es una foto de grada: exteriores, obras, techos, vistas aéreas, estatuas, otros deportes. */
export const NOT_STANDS_RX = /\b(exterior\w*|outside|facade|fachada|construction|obras|crane|roof|aerial|from the air|statue|estatua|museum|museo|shop|tienda|entrance|gate|station|cricket|rugby|concert|concierto|test match|t20)\b/i;

/** Panorámica (horizontal), amplia, del interior y sin señales de exterior. */
export function stadiumShot(about: string, m: { w: number; h: number }) {
  return m.w >= 1600 && m.w >= m.h * 1.2 && !NOT_STANDS_RX.test(about);
}

/** La foto oficial del estadio (Wikidata) también se filtra: nada de calles, exteriores u obras. */
function officialVenueOk(file: string, m: Meta | undefined) {
  if (!m) return false;
  const about = `${file} ${m.about}`;
  const ok = !NOT_STANDS_RX.test(about) && !/\b(street|road|calle|avenue|woodlands|houses|terrace)\b/i.test(about);
  note(`Foto oficial del estadio ${file}: ${ok ? "válida" : "descartada (exterior o calle)"}`);
  return ok;
}

/** Día de partido con público arriba; interior con gradas después. */
export function stadiumScore(about: string) {
  return (CROWD_RX.test(about) ? 2 : 0) + (/\b(interior|inside|stand|grada|pitch|cesped|tribuna|view)\b/i.test(about) ? 1 : 0);
}

/** Foto libre de un jugador concreto con la camiseta de su club (caché de 24 h). */
const playerCache = new Map<string, { at: number; value: Promise<FreePhoto | null> }>();
export function playerVisual(player: string, club: string): Promise<FreePhoto | null> {
  const key = plain(`${player}|${club}`);
  const hit = playerCache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const value = (async () => {
    const mine = (await libraryPhotos(club)).find((p) => p.kind === "jugador" && plain(p.subject) === plain(player));
    if (mine) return fromLibrary(mine, 1200);
    const clubNames = nameVariants(club).map((v) => plain(v).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim());
    const label = player.replace(/["\\]/g, "");
    const rows = await sparql(
      `SELECT ?img ?links ?cat WHERE {
        VALUES ?name { "${label}"@en "${label}"@es }
        ?p rdfs:label ?name; wdt:P106 wd:Q937857; wdt:P18 ?img; wikibase:sitelinks ?links.
        OPTIONAL { ?p wdt:P373 ?cat }
      } ORDER BY DESC(?links) LIMIT 3`,
    ).catch(() => [] as any[]);
    const cat = String(rows[0]?.cat?.value ?? label).replace(/"/g, "");
    const inCat = await commonsSearch(`incategory:"${cat}"`, 40).catch(() => [] as string[]);
    const files = [...rows.map((r) => fileOf(r.img.value)), ...inCat];
    const meta = await licensed([...new Set(files)]).catch(() => new Map<string, Meta>());
    for (const f of files) {
      const m = meta.get(f);
      note(`Goleador ${player}: ${f} → ${!m ? "sin licencia/datos o < 1000 px" : `club ${photoFitsClub(m.about, clubNames) ? "sí" : "no"} · retrato ${isPortrait(m) ? "sí" : "no"} (${m.w}×${m.h}) · tema ${aboutPlayer(m, player) ? "sí" : "no"} · gesto ${moodScore(m.about)} · fecha ${m.date || "-"}`}`);
    }
    const out = (f: string, m: Meta) => ({ name: player, url: commonsThumb(f, 1200), page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(f.replace(/ /g, "_"))}`, credit: m.credit });
    // 1) Retrato con la camiseta del club y buen gesto.
    for (const f of files) {
      const m = meta.get(f);
      if (m && photoFitsClub(m.about, clubNames) && isPortrait(m) && moodScore(m.about) > 0)
        return out(f, m);
    }
    // 2) El líder de un ranking siempre lleva su foto: retrato principal de Wikidata reciente (últimos 2 años)
    //    que no sea con su selección nacional.
    const year = new Date().getUTCFullYear();
    for (const r of rows) {
      const f = fileOf(r.img.value);
      const m = meta.get(f);
      if (m && isPortrait(m) && moodScore(m.about) > 0 && !NATIONAL_RX.test(m.about) && Number(m.date.slice(0, 4)) >= year - 2) return out(f, m);
    }
    return null;
  })().catch(() => null);
  playerCache.set(key, { at: Date.now(), value });
  return value;
}

/** Jugador estrella y estadio de un club (caché de 24 h; sin red o sin licencia, nulos). */
/** Fotos de la fototeca de la redacción (fotos con derechos). Mandan sobre Wikimedia. */
async function libraryPhotos(club: string): Promise<LibraryPhoto[]> {
  try {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data } = await (supabaseAdmin as any).from("photo_library").select("id,kind,subject,club,path,credit,rights,created_at").eq("active", true).limit(500);
    const key = clubKey(club);
    return ((data ?? []) as LibraryPhoto[]).filter((p) => clubKey(p.club) === key);
  } catch {
    return [];
  }
}

const fromLibrary = (p: LibraryPhoto, _width: number): FreePhoto => ({
  own: true,
  name: p.subject,
  url: photoUrl(p.path),
  page: photoUrl(p.path),
  credit: p.credit,
});

/** Tras subir o retirar una foto de la fototeca, las piezas la toman al momento. */
export function forgetPhotos() {
  cache.clear();
  playerCache.clear();
}

export function teamVisual(name: string, league?: number): Promise<TeamVisual> {
  const key = `${plain(name)}|${league ?? ""}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  // Un fallo de red (Wikimedia lento) no se guarda: la próxima pieza lo vuelve a intentar.
  const value = withLibrary(name, lookup(name, league)).catch((e) => {
    if (process.env.DEBUG_PHOTOS) console.error(e);
    cache.delete(key);
    return { star: null, stadium: null };
  });
  cache.set(key, { at: Date.now(), value });
  return value;
}

/** La fototeca manda: la foto más reciente de jugador y de estadio del club; Wikimedia completa lo que falte. */
async function withLibrary(club: string, auto: Promise<TeamVisual>): Promise<TeamVisual> {
  const own = await libraryPhotos(club);
  const player = own.find((p) => p.kind === "jugador");
  const stadium = own.find((p) => p.kind === "estadio");
  if (player && stadium) return { star: fromLibrary(player, 1200), stadium: fromLibrary(stadium, 1600) };
  const found = await auto;
  return {
    star: player ? fromLibrary(player, 1200) : found.star,
    stadium: stadium ? fromLibrary(stadium, 1600) : found.stadium,
  };
}

/** Diagnóstico de la búsqueda de fotos de un club (sin caché). Solo datos públicos. */
export async function traceTeamVisual(name: string, league?: number) {
  TRACE = [];
  try {
    const result = await lookup(name, league).catch((e) => { note(`Error: ${(e as Error).message}`); return { star: null, stadium: null }; });
    return { result, trace: TRACE };
  } finally {
    TRACE = null;
  }
}

/** Diagnóstico de la foto de un jugador concreto (sin caché). */
/** Diagnóstico: búsqueda libre en Commons con licencia, tamaño y categorías de cada archivo. */
export async function traceSearch(q: string) {
  TRACE = [];
  try {
    const files = await commonsSearch(q).catch((e) => { note(`falló: ${(e as Error).message}`); return [] as string[]; });
    const meta = await licensed(files).catch(() => new Map<string, Meta>());
    return { files: files.map((f) => ({ f, ...(meta.get(f) ?? { descartada: true }) })), trace: TRACE };
  } finally {
    TRACE = null;
  }
}

export async function tracePlayerVisual(player: string, club: string) {
  TRACE = [];
  try {
    playerCache.delete(plain(`${player}|${club}`));
    const result = await playerVisual(player, club);
    return { result, trace: TRACE };
  } finally {
    TRACE = null;
  }
}

/** Línea de créditos para el pie de la pieza. */
export function photoCredits(photos: (FreePhoto | null | undefined)[]) {
  const list = photos.filter((p): p is FreePhoto => !!p);
  if (!list.length) return "";
  return "Fotos: " + list.map((p) => `${p.name} — ${p.credit}`).join(" · ") + " / Wikimedia Commons";
}
