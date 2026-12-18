import { extractMainImageCandidates, type ImageCandidate } from "./cover-image";
import { extractArticleVideos, type ArticleVideo } from "./article-video";
import { splitArticleSentences } from "./article-sentences";
import { isArticleDetail, hasBroadcastInformation, promisesViewingInformation } from "./article-details";
// ─────────────────────────────────────────────────────────────────────────────
// EXTRACCIÓN DEL CUERPO DE UNA NOTICIA. Sin IA y sin API deportiva.
//
// Capas de extracción; se conserva el cuerpo útil y sus datos de servicio:
//   1. articleBody dentro de JSON-LD (NewsArticle / Article / ReportageNewsArticle)
//   2. Contenido de <article>
//   3. Párrafos dentro de <main>
//   4. Selectores periodísticos conocidos por dominio
//   5. Lectura limpia tipo Readability (bloque con mayor densidad de texto)
//   6. Descripción completa del feed, cuando trae información suficiente
//
// Antes de puntuar se eliminan menús, avisos de cookies, publicidad, enlaces
// relacionados, botones de compartir, biografías de autor y widgets, conservando las tablas informativas,
// widgets, textos de suscripción y pies de página.
// ─────────────────────────────────────────────────────────────────────────────

import { decodeHtmlEntities, filterOnTopic, stripSourceNoise } from "./content-quality";

const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const STOP = new Set([
  "the","and","for","with","that","this","from","have","been","will","una","uno",
  "los","las","del","por","con","para","como","pero","mas","sus","sin","sobre",
  "entre","cuando","mientras","tras","desde","hasta","esta","este","esto","esas",
  "esos","ese","esa","muy","fue","son","ser","han","hay","fueron","tambien",
  "porque","cada","todo","todos","todas","ya","si","no","el","la","de","en","a",
  "que","y","o","u","al","lo","le","les","se","nos","mi","tu","su","es",
]);

const TARGET_MIN = 220;
const TARGET_MAX = 520;
const HARD_MIN = 40;

/** Umbrales de los dos formatos editoriales. */
export const FULL_MIN_CHARS = 800;
export const FULL_MIN_PARAGRAPHS = 4;
export const BRIEF_MIN_CHARS = 350;
export const MIN_FACTS = 3;

export type ExtractionMethod = "json-ld" | "article" | "main" | "domain" | "readability" | "feed";

export interface ExtractionResult {
  paragraphs: string[];
  method: ExtractionMethod | null;
  chars: number;
}

// ── Limpieza de HTML ─────────────────────────────────────────────────────────

/** Bloques estructurales que nunca contienen el cuerpo de la noticia. */
const CHROME_BLOCKS =
  /<(script|style|noscript|nav|header|footer|aside|form|iframe|svg|figure|figcaption|button|select)\b[\s\S]*?<\/\1>/gi;

/** Contenedores de ruido reconocibles por su clase o id. */
const NOISE_CONTAINER =
  /<(div|section|ul|ol|span|p)\b[^>]*(class|id)=["'][^"']*(cookie|consent|newsletter|suscri|subscribe|paywall|share|compartir|social|relacionad|related|recommend|te-puede-interesar|lo-mas|trending|advert|publicidad|banner|ads?-|sponsor|menu|nav|breadcrumb|tag-list|author-bio|bio-autor|firma|widget|marcador|scoreboard|standings|livescore|comment|footer|sidebar)[^"']*["'][\s\S]*?<\/\1>/gi;

function stripChrome(html: string): string {
  let out = html.replace(CHROME_BLOCKS, " ");
  // Dos pasadas: los contenedores de ruido suelen anidarse.
  out = out.replace(NOISE_CONTAINER, " ").replace(NOISE_CONTAINER, " ");
  return out;
}

function stripTags(html: string): string {
  return html
    .replace(CHROME_BLOCKS, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

const NOISE_RE =
  /^(suscr[ií]bete|suscripci[oó]n|comparte|compartir|copyright|todos los derechos|s[ií]guenos|sigue|lea tambi[eé]n|leer m[aá]s|te puede interesar|m[aá]s informaci[oó]n|read more|advertisement|publicidad|foto:|imagen:|getty|reuters\b|ap photo|video:|en vivo:|mira tambi[eé]n|recomendado|relacionado|acepta|aceptar cookies|inicia sesi[oó]n|reg[ií]strate|descarga la app confirm|newsletter|cookies)/i;

const BIO_RE = /^(periodista|redactor|editor|corresponsal|colaborador)\b[\s\S]{0,160}$/i;

function isNoise(text: string): boolean {
  if (NOISE_RE.test(text) && !isArticleDetail(text)) return true;
  if (BIO_RE.test(text) && text.length < 220) return true;
  if (/cookies?|pol[ií]tica de privacidad|t[ée]rminos de servicio/i.test(text) && text.length < 240) return true;
  // Listas de etiquetas o rutas de navegación.
  if (/^[A-Z][a-zA-ZáéíóúñÑ ]+( · | \| | > )/.test(text) && text.length < 160) return true;
  // Marcadores sueltos o filas de tabla ("Equipo 2 1 Equipo").
  if (/^[\d\s.:|-]{0,20}$/.test(text) && !isArticleDetail(text)) return true;
  if ((text.match(/\d/g)?.length ?? 0) > text.length / 3 && !isArticleDetail(text)) return true;
  return false;
}

const SOURCE_PARENTHETICAL_RE = /\((?:cr[eé]dito|foto)\s*:?[^)]+\)/gi;

function scrubSource(text: string): string {
  return text
    .replace(SOURCE_PARENTHETICAL_RE, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function clean(text: string): string {
  return stripSourceNoise(decodeHtmlEntities(scrubSource(text)));
}

function acceptable(text: string): boolean {
  return (text.length >= HARD_MIN || isArticleDetail(text)) && !isNoise(text);
}

/** Keep body paragraphs, lists and labelled tables in their original order. */
function paragraphsFrom(scope: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  let headers: string[] = [];
  let tablePosition = -1;
  const lowerScope = scope.toLowerCase();
  for (const m of scope.matchAll(/<(p|li|tr|dt|dd|h[2-4])\b[^>]*>([\s\S]*?)<\/\1>/gi)) {
    const kind = m[1]!.toLowerCase();
    const inner = m[2] ?? "";
    let text: string;
    if (kind === "tr") {
      const currentTable = lowerScope.lastIndexOf("<table", m.index);
      if (currentTable !== tablePosition) { headers = []; tablePosition = currentTable; }
      const cells = [...inner.matchAll(/<(th|td)\b[^>]*>([\s\S]*?)<\/\1>/gi)]
        .map(cell => clean(stripTags(cell[2] ?? "")));
      if (/<th\b/i.test(inner) && !/<td\b/i.test(inner)) { headers = cells; continue; }
      text = cells.map((cell, i) => headers[i] ? `${headers[i]}: ${cell}` : cell).join(". ");
      if (!headers.length && cells.length === 2) text = `${cells[0]}: ${cells[1]}`;
    } else text = clean(stripTags(inner));
    if (kind.startsWith("h") && !/^(?:horario|hora|fecha|sede|canales?|transmisi[oó]n|alineaci[oó]n|lugar|estadio|resultado|bajas)[?:]?$/i.test(text)) {
      if (text.length >= HARD_MIN && !isNoise(text) && !/^[¿?]/.test(text)) out.push(text);
      continue;
    }
    if (kind.startsWith("h") || kind === "dt") {
      // Labels on their own are not facts; attach them to the next value.
      if (text && !isNoise(text)) out.push(`${text.replace(/[?:]+$/, "")}:`);
      continue;
    }
    const previous = out.at(-1);
    if (previous?.endsWith(":")) { out.pop(); text = `${previous} ${text}`; }
    if (!acceptable(text)) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    // Lists and table cells often omit punctuation, but not their actual values.
    out.push(isArticleDetail(text) && !/[.!?]$/.test(text) ? `${text}.` : text);
  }
  return out.filter(text => !text.endsWith(":"));
}

/** Fusiona párrafos cortos consecutivos hasta alcanzar 3–5 renglones. */
function mergeShort(raw: string[]): string[] {
  const merged: string[] = [];
  let buf = "";
  for (const p of raw) {
    if (!buf) buf = p;
    else if (buf.length < TARGET_MIN) buf = `${buf} ${p}`.replace(/\s+/g, " ").trim();
    else {
      merged.push(buf);
      buf = p;
    }
    if (buf.length >= TARGET_MAX) {
      merged.push(buf);
      buf = "";
    }
  }
  if (buf && (buf.length >= HARD_MIN || isArticleDetail(buf))) merged.push(buf);
  const seen = new Set<string>();
  return merged.filter((p) => {
    const k = p.toLowerCase();
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}

// ── 1. articleBody en JSON-LD ────────────────────────────────────────────────

function fromJsonLd(html: string): string[] {
  const bodies: string[] = [];
  for (const m of html.matchAll(/"articleBody"\s*:\s*"((?:[^"\\]|\\.)*)"/g)) {
    try {
      bodies.push(JSON.parse(`"${m[1]}"`) as string);
    } catch {
      /* fragmento mal formado */
    }
  }
  const out: string[] = [];
  for (const body of bodies) {
    const text = clean(stripTags(body.replace(/\\n/g, "\n")));
    const chunks = body.includes("\n") || body.includes("\\n")
      ? body.split(/\\n|\n/).map((s) => clean(stripTags(s))).filter(Boolean)
      : splitIntoChunks(text);
    for (const piece of chunks.length > 1 ? chunks : splitIntoChunks(text)) {
      if (!acceptable(piece)) continue;
      out.push(piece);
    }
  }
  return out;
}

// ── 2/3. <article> y <main> ──────────────────────────────────────────────────

function fromTag(html: string, tag: "article" | "main"): string[] {
  const rx = new RegExp(`<${tag}[\\s\\S]*?<\\/${tag}>`, "i");
  const scope = html.match(rx)?.[0];
  if (!scope) return [];
  return paragraphsFrom(stripChrome(scope));
}

// ── 4. Selectores periodísticos por dominio ──────────────────────────────────

const DOMAIN_SELECTORS: { host: RegExp; classes: RegExp }[] = [
  { host: /marca\.com/i, classes: /ue-c-article__body|article-body/i },
  { host: /as\.com/i, classes: /art-body|cnt-txt|article-body/i },
  { host: /mundodeportivo\.com|lavanguardia\.com/i, classes: /article-modules|paragraph/i },
  { host: /record\.com\.mx|mediotiempo\.com/i, classes: /article-body|nota-contenido|body-content/i },
  { host: /tudn\.com|univision\.com/i, classes: /article-content|body-text/i },
  { host: /espn\.com/i, classes: /article-body|Story__Body/i },
  { host: /bbc\.(co\.uk|com)/i, classes: /text-block|ssrcss-.*-RichTextComponentWrapper/i },
  { host: /skysports\.com/i, classes: /sdc-article-body/i },
  { host: /motorsport\.com/i, classes: /ms-article-content|text-block/i },
  { host: /ole\.com\.ar/i, classes: /article-body|nota-contenido/i },
  { host: /clubamerica\.com\.mx|chivasdecorazon\.com\.mx|realmadrid\.com|fcbarcelona\.com/i, classes: /content|texto|body/i },
];

function fromDomainSelectors(html: string, url: string): string[] {
  const rule = DOMAIN_SELECTORS.find((r) => r.host.test(url));
  if (!rule) return [];
  const out: string[] = [];
  for (const m of html.matchAll(/<(div|section)\b[^>]*class=["']([^"']+)["'][^>]*>([\s\S]{200,40000}?)<\/\1>/gi)) {
    if (!rule.classes.test(m[2] ?? "")) continue;
    out.push(...paragraphsFrom(stripChrome(m[3] ?? "")));
  }
  return out;
}

// ── 5. Lectura limpia tipo Readability ───────────────────────────────────────

/** Elige el contenedor con mayor densidad de texto en párrafos reales. */
function fromReadability(html: string): string[] {
  const body = stripChrome(html);
  let best: string[] = [];
  let bestScore = 0;
  for (const m of body.matchAll(/<(div|section)\b[^>]*>([\s\S]{300,60000}?)<\/\1>/gi)) {
    const inner = m[2] ?? "";
    const ps = paragraphsFrom(inner);
    if (ps.length < 2) continue;
    const chars = ps.reduce((n, p) => n + p.length, 0);
    // Densidad: penaliza bloques con muchos enlaces (listas de noticias).
    const links = (inner.match(/<a\b/gi)?.length ?? 0) + 1;
    const score = chars / Math.sqrt(links);
    if (score > bestScore) {
      bestScore = score;
      best = ps;
    }
  }
  if (best.length === 0) best = paragraphsFrom(body);
  return best;
}

function splitIntoChunks(text: string): string[] {
  const sentences = splitArticleSentences(text);
  const out: string[] = [];
  let buf = "";
  for (const s of sentences) {
    buf = buf ? `${buf} ${s}` : s;
    if (buf.length >= TARGET_MIN) {
      out.push(buf);
      buf = "";
    }
  }
  if (buf.length >= HARD_MIN || isArticleDetail(buf)) out.push(buf);
  return out;
}

/**
 * Extracción por capas. Devuelve el cuerpo con más material
 * útil, incluyendo las fichas visibles que la metadata haya omitido.
 */
export function extractArticleContent(html: string, url = ""): ExtractionResult {
  const attempts: { method: ExtractionMethod; run: () => string[] }[] = [
    { method: "json-ld", run: () => fromJsonLd(html) },
    { method: "article", run: () => fromTag(html, "article") },
    { method: "main", run: () => fromTag(html, "main") },
    { method: "domain", run: () => fromDomainSelectors(html, url) },
    { method: "readability", run: () => fromReadability(html) },
  ];
  let best: ExtractionResult = { paragraphs: [], method: null, chars: 0 };
  for (const attempt of attempts) {
    if (attempt.method === "readability" && best.chars >= FULL_MIN_CHARS) break;
    let paragraphs: string[] = [];
    try {
      paragraphs = mergeShort(attempt.run().filter((p) => p.length > 20 || isArticleDetail(p)));
    } catch {
      continue;
    }
    const chars = paragraphs.reduce((n, p) => n + p.length, 0);
    if (chars > best.chars) best = { paragraphs, method: attempt.method, chars };
    // Continue through scoped sources: metadata can contain only the introduction.
    if (best.method === "json-ld" && ["article", "main", "domain"].includes(attempt.method)) {
      const additions = paragraphs.filter(p => isArticleDetail(p) && !best.paragraphs.some(existing => existing.includes(p)));
      if (additions.length) {
        best.paragraphs.push(...additions);
        best.chars = best.paragraphs.reduce((n, p) => n + p.length, 0);
      }
    }
  }
  return best;
}

// ── Clasificación en NOTA COMPLETA / NOTA BREVE ──────────────────────────────

export type MaterialFormat = "full" | "brief";

export interface MaterialClassification {
  format: MaterialFormat | null;
  chars: number;
  facts: number;
  reason?: string;
}

/** Hechos verificables presentes en el material (nombres, cifras, fechas…). */
export function countVerifiableFacts(text: string): number {
  const facts = new Set<string>();
  // Nombres propios y denominaciones oficiales.
  for (const m of text.matchAll(/\b[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,}(?:\s+[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{2,})?/g)) {
    facts.add(m[0].toLowerCase());
  }
  // Cifras, marcadores y porcentajes.
  for (const m of text.matchAll(/\b\d+(?:[.,:-]\d+)*\s*(?:%|goles?|puntos?|minutos?|a[nñ]os?|millones?)?\b/gi)) {
    facts.add(`n:${m[0].toLowerCase().trim()}`);
  }
  // Fechas y horas explícitas.
  for (const m of text.matchAll(
    /\b(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo|enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)\b|\b\d{1,2}:\d{2}\b/gi,
  )) {
    facts.add(`d:${m[0].toLowerCase()}`);
  }
  return facts.size;
}

/** Contenido de servicio ("dónde ver", horarios, calendario). */
export function isServiceContent(text: string): boolean {
  return /(d[oó]nde ver|a qu[eé] hora|horario[s]?\b|c[oó]mo ver|transmisi[oó]n en vivo|canal(es)? de transmisi[oó]n|sigue en vivo)/i.test(
    text,
  );
}

/** Un contenido de servicio sólo sirve si trae los datos completos. */
export function serviceContentComplete(text: string): boolean {
  const hasTeams = /\b(vs\.?|contra|frente a|recibe a|visita a|gran premio|carrera|qualy|clasificaci[oó]n|entrenamientos|ATP|WTA|NBA|NFL|MotoGP|F[oó]rmula 1)\b/i.test(text);
  const hasCompetition =
    /(liga|laliga|premier|champions|copa|torneo|jornada|f[oó]rmula 1|\bf1\b|motogp|\bnba\b|\bnfl\b|\batp\b|\bwta\b|serie a|bundesliga|ligue 1|mundial|apertura|clausura|gran premio|temporada)/i.test(
      text,
    );
  const hasWhen = /\b\d{1,2}:\d{2}\b|\b\d{1,2} de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)/i.test(
    text,
  );
  const hasChannel = hasBroadcastInformation(text);
  return hasTeams && hasCompetition && hasWhen && hasChannel;
}

export function classifyMaterial(paragraphs: string[]): MaterialClassification {
  const text = paragraphs.join(" ");
  const chars = text.length;
  const facts = countVerifiableFacts(text);

  if (isServiceContent(text) && !serviceContentComplete(text)) {
    return { format: null, chars, facts, reason: "contenido de servicio incompleto" };
  }
  if (facts < MIN_FACTS) return { format: null, chars, facts, reason: "insufficient_facts" };
  if (chars >= FULL_MIN_CHARS || paragraphs.length >= FULL_MIN_PARAGRAPHS) {
    return { format: "full", chars, facts };
  }
  if (chars >= BRIEF_MIN_CHARS) return { format: "brief", chars, facts };
  return { format: null, chars, facts, reason: "material insuficiente" };
}

// ── Descarga y resumen ───────────────────────────────────────────────────────

function tokenize(text: string): string[] {
  return (
    text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .match(/[a-z0-9]{4,}/g) ?? []
  ).filter((w) => !STOP.has(w));
}

export interface SummaryResult {
  videos?: ArticleVideo[];
  coverCandidates?: ImageCandidate[];
  paragraphs: string[];
  wordCount: number;
  method: ExtractionMethod | null;
  format: MaterialFormat | null;
  chars: number;
  facts: number;
  /** Motivo exacto cuando el material no es utilizable. */
  reason?: string;
}

/** Ordena y recorta los párrafos más representativos del tema. */
export function selectParagraphs(
  paragraphs: string[],
  opts: { title?: string; description?: string; min?: number; max?: number } = {},
): string[] {
  const min = opts.min ?? 2;
  const max = opts.max ?? 6;
  const freq = new Map<string, number>();
  const corpus = `${opts.title ?? ""} ${opts.description ?? ""} ${paragraphs.join(" ")}`;
  for (const w of tokenize(corpus)) freq.set(w, (freq.get(w) ?? 0) + 1);
  const titleTokens = new Set(tokenize(opts.title ?? ""));

  const scored = paragraphs.map((p, idx) => {
    const toks = tokenize(p);
    if (toks.length === 0) return { p, idx, score: 0 };
    let base = 0;
    for (const t of toks) base += (freq.get(t) ?? 0) * (titleTokens.has(t) ? 1.8 : 1);
    base /= Math.sqrt(toks.length);
    const positionBonus = idx < 8 ? (8 - idx) * 0.9 : 0;
    const lenBonus = p.length >= TARGET_MIN && p.length <= TARGET_MAX ? 2.5 : 0;
    return { p, idx, score: base + positionBonus + lenBonus };
  });

  scored.sort((a, b) => b.score - a.score);
  const picked = scored.slice(0, Math.min(max, paragraphs.length));
  const usedIdx = new Set(picked.map((x) => x.idx));
  for (let i = 0; i < paragraphs.length && picked.length < min; i++) {
    if (!usedIdx.has(i)) picked.push({ p: paragraphs[i]!, idx: i, score: 0 });
  }
  picked.sort((a, b) => a.idx - b.idx);
  return picked.map((x) => x.p);
}

export async function fetchAndSummarize(
  url: string,
  opts: {
    title?: string;
    description?: string;
    minParagraphs?: number;
    maxParagraphs?: number;
    /** Conservar todos los párrafos relevantes para redacción completa. */
    complete?: boolean;
    /** Resumen íntegro del feed: respaldo cuando la página no es legible. */
    feedDescription?: string;
    fetchImpl?: typeof fetch;
  } = {},
): Promise<SummaryResult | null> {
  const doFetch = opts.fetchImpl ?? fetch;
  let videos: ArticleVideo[] = [];
  let coverCandidates: ImageCandidate[] = [];
  let extraction: ExtractionResult = { paragraphs: [], method: null, chars: 0 };
  try {
    const res = await doFetch(url, {
      redirect: "follow",
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
      },
      signal: AbortSignal.timeout(9000),
    });
    if (res.ok) {
      const html = await res.text();
      extraction = extractArticleContent(html, url);
      videos = extractArticleVideos(html, url);
      coverCandidates = extractMainImageCandidates(html, url);
    }
  } catch {
    /* la página no respondió: queda el respaldo del feed */
  }

  let paragraphs = extraction.paragraphs;
  let method = extraction.method;

  // 6. Respaldo: descripción completa del feed cuando trae información real.
  if (paragraphs.reduce((n, p) => n + p.length, 0) < BRIEF_MIN_CHARS) {
    if (opts.complete && /(?:\.\.\.|…)\s*(?:<[^>]+>\s*)*$/.test(opts.feedDescription ?? "")) {
      return { paragraphs: [], wordCount: 0, method, format: null, chars: 0, facts: 0, reason: "El RSS sólo ofrece un resumen recortado y no se pudo recuperar el artículo completo." };
    }
    const feedText = clean(stripTags(opts.feedDescription ?? ""));
    if (feedText.length >= BRIEF_MIN_CHARS) {
      paragraphs = mergeShort(splitIntoChunks(feedText));
      method = "feed";
    }
  }
  if (paragraphs.length === 0) {
    return { paragraphs: [], wordCount: 0, method: null, format: null, chars: 0, facts: 0, reason: "sin cuerpo legible" };
  }

  // Sólo párrafos del mismo tema: fuera navegación y teasers de otras notas.
  const onTopic = filterOnTopic(opts.title ?? "", opts.description ?? "", paragraphs);
  const usable = onTopic.length > 0 ? onTopic : paragraphs;

  const classification = classifyMaterial(usable);
  if (promisesViewingInformation(opts.title ?? "") && !serviceContentComplete(usable.join(" "))) {
    return { paragraphs: [], wordCount: 0, method, format: null, chars: classification.chars, facts: classification.facts, reason: "contenido de servicio incompleto: falta recuperar hora o transmisión" };
  }
  if (!classification.format) {
    return {
      paragraphs: [],
      wordCount: 0,
      method,
      format: null,
      chars: classification.chars,
      facts: classification.facts,
      reason: classification.reason,
    };
  }

  const max = opts.maxParagraphs ?? 6;
  const min = classification.format === "full" ? (opts.minParagraphs ?? 2) : 1;
  const out = opts.complete ? usable : selectParagraphs(usable, { title: opts.title, description: opts.description, min, max });
  const wordCount = out.join(" ").split(/\s+/).filter(Boolean).length;
  return {
    paragraphs: out,
    videos,
    coverCandidates,
    wordCount,
    method,
    format: classification.format,
    chars: classification.chars,
    facts: classification.facts,
  };
}
