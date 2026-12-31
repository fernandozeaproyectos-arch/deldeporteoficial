import { isArticleDetail } from "./article-details";
import { uniqueFactualParagraphs, uniqueFactualSentences, hasExactRepeatedSentences } from "./rss-text";
import { rssOriginalityReasons } from "./rss-publication";
// ─────────────────────────────────────────────────────────────────────────────
// Calidad de contenido — capa única compartida por TODO el pipeline
// (web: publish_article / update_article / generate-news, y captions de IG).
//
// Resuelve de raíz los tres defectos detectados:
//   1. Entidades HTML sin decodificar (&eacute;, &ntilde;, &#8220;…).
//   2. Mezcla de noticias distintas en una misma nota (teasers y navegación
//      del sitio de origen que se colaban como párrafos).
//   3. Frases/párrafos repetidos (misma idea dicha dos veces).
// Además expone un validador que BLOQUEA la publicación si algo de lo
// anterior sigue presente.
// ─────────────────────────────────────────────────────────────────────────────

// ── 1. Decodificación completa de entidades HTML ─────────────────────────────

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ",
  aacute: "á", eacute: "é", iacute: "í", oacute: "ó", uacute: "ú",
  Aacute: "Á", Eacute: "É", Iacute: "Í", Oacute: "Ó", Uacute: "Ú",
  agrave: "à", egrave: "è", igrave: "ì", ograve: "ò", ugrave: "ù",
  Agrave: "À", Egrave: "È", Igrave: "Ì", Ograve: "Ò", Ugrave: "Ù",
  acirc: "â", ecirc: "ê", icirc: "î", ocirc: "ô", ucirc: "û",
  Acirc: "Â", Ecirc: "Ê", Icirc: "Î", Ocirc: "Ô", Ucirc: "Û",
  auml: "ä", euml: "ë", iuml: "ï", ouml: "ö", uuml: "ü",
  Auml: "Ä", Euml: "Ë", Iuml: "Ï", Ouml: "Ö", Uuml: "Ü",
  ntilde: "ñ", Ntilde: "Ñ", atilde: "ã", otilde: "õ", Atilde: "Ã", Otilde: "Õ",
  ccedil: "ç", Ccedil: "Ç", aring: "å", Aring: "Å", oslash: "ø", Oslash: "Ø",
  szlig: "ß", yacute: "ý", yuml: "ÿ",
  ordf: "ª", ordm: "º", iquest: "¿", iexcl: "¡", deg: "°", middot: "·",
  laquo: "«", raquo: "»", ldquo: "“", rdquo: "”", lsquo: "‘", rsquo: "’",
  sbquo: "‚", bdquo: "„", hellip: "…", ndash: "–", mdash: "—", minus: "−",
  bull: "•", dagger: "†", permil: "‰", prime: "′", Prime: "″",
  euro: "€", pound: "£", yen: "¥", cent: "¢", curren: "¤",
  copy: "©", reg: "®", trade: "™", sect: "§", para: "¶",
  times: "×", divide: "÷", plusmn: "±", frac12: "½", frac14: "¼", frac34: "¾",
  sup1: "¹", sup2: "²", sup3: "³", micro: "µ",
  larr: "←", uarr: "↑", rarr: "→", darr: "↓", harr: "↔",
  ensp: " ", emsp: " ", thinsp: " ", zwnj: "", zwj: "", shy: "",
};

/** Decodifica entidades nombradas, decimales y hexadecimales (multi-pasada). */
export function decodeHtmlEntities(input: string): string {
  let out = input;
  for (let pass = 0; pass < 3 && /&[#a-zA-Z]/.test(out); pass += 1) {
    out = out
      .replace(/&#[xX]([0-9a-fA-F]+);?/g, (_m, hex: string) => safeCodePoint(parseInt(hex, 16)))
      .replace(/&#(\d+);?/g, (_m, dec: string) => safeCodePoint(Number(dec)))
      .replace(/&([a-zA-Z][a-zA-Z0-9]{1,9});/g, (m, name: string) => NAMED_ENTITIES[name] ?? m);
  }
  return out;
}

function safeCodePoint(code: number): string {
  if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return "";
  try {
    return String.fromCodePoint(code);
  } catch {
    return "";
  }
}

/** true si quedan entidades HTML sin decodificar en el texto. */
export function hasHtmlArtifacts(text: string): boolean {
  return /&(?:[a-zA-Z][a-zA-Z0-9]{1,9}|#\d+|#[xX][0-9a-fA-F]+);/.test(text) || /<\/?[a-z][^>]*>/i.test(text);
}

// ── 2. Coherencia temática (una nota = un tema) ──────────────────────────────

const STOP = new Set([
  "para","como","desde","hasta","sobre","entre","tras","este","esta","estos","estas",
  "pero","porque","cuando","mientras","luego","tambien","muy","mas","menos","todo",
  "todos","todas","fueron","estaba","estaban","contra","cada","donde","ante","hacia",
  "sera","sus","con","del","las","los","una","uno","por","que","the","and","its",
  "futbol","deporte","deportes","mundial","noticias","club","equipo","jugador","partido",
]);

function norm(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function contentTokens(text: string): Set<string> {
  const out = new Set<string>();
  for (const w of norm(text).split(" ")) {
    if (w.length < 4 || STOP.has(w)) continue;
    out.add(w);
  }
  return out;
}

function overlap(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let hits = 0;
  for (const t of a) if (b.has(t)) hits += 1;
  return hits / Math.min(a.size, b.size);
}

/** Rastros de navegación / teaser de otra nota dentro del HTML de origen. */
const CHROME_RE =
  /(inicio\s*»|»\s*f[úu]tbol|\|\s*foto:|video:\s|por:\s+[A-ZÁÉÍÓÚÑ]|lee tambi[eé]n|te puede interesar|mira tambi[eé]n|not[ai] relacionad|leer m[aá]s)/i;

/** Teaser de OTRA noticia: sección en mayúsculas seguida de un titular. */
const TEASER_RE =
  /\b[A-ZÁÉÍÓÚÑ]{4,}(?:\s+[A-ZÁÉÍÓÚÑ]{3,}){0,3}\s+[A-ZÁÉÍÓÚÑ][\wáéíóúñ]+[\s,].*\b(fichar[íi]a|podr[íi]a fichar|ficha por|es nuevo|llegar[íi]a a)\b/;

/**
 * Deja sólo el material que habla del MISMO tema del titular y elimina
 * navegación y teasers de otras notas.
 */
export function filterOnTopic(
  title: string,
  description: string,
  paragraphs: string[],
): string[] {
  const topic = contentTokens(`${title} ${description}`);
  if (topic.size === 0) return paragraphs;

  const kept: string[] = [];
  for (const raw of paragraphs) {
    const p = raw.trim();
    if (!p) continue;
    // Fuera navegación del sitio de origen.
    if (CHROME_RE.test(p)) {
      const cut = p.replace(CHROME_RE, " ").replace(/\s+/g, " ").trim();
      if (cut.length < 160 || overlap(contentTokens(cut), topic) === 0) continue;
    }
    // Fuera teasers de OTRA noticia.
    if (TEASER_RE.test(p) && overlap(contentTokens(p), topic) < 0.34) continue;
    // Service facts can omit the teams: retain channel, schedule and venue values.
    if (isArticleDetail(p)) { kept.push(p); continue; }
    // Fuera párrafos que no comparten nada con el tema ni con lo ya aceptado.
    const toks = contentTokens(p);
    if (
      overlap(toks, topic) === 0 &&
      (kept.length === 0 || overlap(toks, contentTokens(kept.join(" "))) < 0.1)
    ) {
      continue;
    }
    kept.push(p);
  }

  return kept.length >= 2 ? kept : paragraphs;
}

/** Detecta si el cuerpo mezcla dos noticias distintas. */
export function detectTopicDrift(topicText: string, content: string): string | null {
  const topic = contentTokens(topicText);
  if (topic.size < 3) return null;
  const paragraphs = content.split(/\n\n+/).map((p) => p.trim()).filter((p) => p.length > 40);
  if (paragraphs.length < 2) return null;
  // El cuerpo, en conjunto, tiene que hablar del tema del titular.
  if (overlap(topic, contentTokens(content)) === 0) {
    return "el cuerpo no habla del tema del titular";
  }
  for (const p of paragraphs) {
    if (CHROME_RE.test(p)) return "el cuerpo contiene navegación o teasers del sitio de origen";
    if (TEASER_RE.test(p) && overlap(contentTokens(p), topic) < 0.34) {
      return "el cuerpo mezcla otra noticia distinta";
    }
  }
  return null;
}


// ── 3. Deduplicación por similitud (frases y párrafos) ───────────────────────

function similarity(a: string, b: string): number {
  const ta = contentTokens(a);
  const tb = contentTokens(b);
  return overlap(ta, tb);
}

/** Elimina párrafos que repiten lo mismo que otro anterior. */
export function dedupeSimilar(paragraphs: string[], threshold = 0.72): string[] {
  const out: string[] = [];
  for (const p of paragraphs) {
    const dup = out.some((q) => {
      const nq = norm(q);
      const np = norm(p);
      return nq.includes(np) || np.includes(nq) || similarity(p, q) >= threshold;
    });
    if (!dup) out.push(p);
  }
  return out;
}

export function splitSentencesEs(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?…])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/** Elimina frases repetidas dentro de un mismo texto (caption o párrafo). */
export function dedupeSentences(text: string, threshold = 0.75): string {
  const kept: string[] = [];
  for (const s of splitSentencesEs(text)) {
    const ns = norm(s);
    if (ns.length < 12) {
      kept.push(s);
      continue;
    }
    const dup = kept.some((q) => {
      const nq = norm(q);
      return nq === ns || nq.includes(ns) || ns.includes(nq) || similarity(s, q) >= threshold;
    });
    if (!dup) kept.push(s);
  }
  return kept.join(" ");
}

/** true si el texto repite frases (para el validador). */
/**
 * Dos frases dicen lo mismo si comparten casi todas sus palabras de contenido
 * respecto a la MÁS larga. Medirlo sobre la más corta marcaba como repetida
 * cualquier frase breve cuyos nombres (jugador, club, país) salían en otra.
 */
function nearSame(x: string, y: string): boolean {
  const a = contentTokens(x);
  const b = contentTokens(y);
  if (Math.min(a.size, b.size) < 5) return false;
  let hits = 0;
  for (const t of a) if (b.has(t)) hits += 1;
  return hits / Math.max(a.size, b.size) >= 0.85;
}

/** Primera pareja de frases que dicen lo mismo, para señalarla a quien escribe. */
export function findRepeatedSentence(text: string): [string, string] | null {
  const sentences = splitSentencesEs(text).filter((s) => norm(s).length >= 40);
  for (let i = 0; i < sentences.length; i += 1) {
    for (let j = i + 1; j < sentences.length; j += 1) {
      const a = norm(sentences[i]!);
      const b = norm(sentences[j]!);
      if (a === b || a.includes(b) || b.includes(a) || nearSame(sentences[i]!, sentences[j]!)) {
        return [sentences[i]!, sentences[j]!];
      }
    }
  }
  return null;
}

export function hasRepeatedSentences(text: string): boolean {
  return findRepeatedSentence(text) !== null;
}

// ── 4. Residuos de scraping: embeds, créditos de foto y metadata de la fuente ─

/** Embeds crudos de redes sociales (tuits, IG) pegados en el cuerpo. */
const SOCIAL_EMBED_PATTERNS: RegExp[] = [
  // Enlaces crudos de plataformas.
  /\b(?:https?:\/\/)?(?:pic\.twitter\.com|t\.co|x\.com|twitter\.com|instagram\.com|fb\.watch|facebook\.com|tiktok\.com|youtu\.be)\/\S+/gi,
  // "— Nombre (@handle) 8 de agosto de 2026" (pie de tuit embebido).
  /[—–-]\s*[^\n]{0,60}\(@[A-Za-z0-9_.]{2,30}\)[^\n]{0,40}/g,
  // Tramo de tuit incrustado: de la primera mención al último hashtag del run.
  /@[A-Za-z0-9_.]{2,30}[^.\n]{0,200}?#[A-Za-z0-9_]{2,40}/g,
  // Menciones sueltas restantes.
  /(?:^|\s)@[A-Za-z0-9_.]{2,30}\b/g,
  // Hashtags sueltos dentro del cuerpo.
  /(?:^|\s)#[A-Za-z0-9_]{2,40}\b/g,
];

/** Créditos de foto o agencia insertados a mitad de oración. */
const PHOTO_CREDIT_PATTERNS: RegExp[] = [
  /\(\s*(?:Getty(?:\s+Images)?|EFE|AP|AFP|Reuters|Imago|Europa\s+Press|Shutterstock)\s*\)/gi,
  /\b(?:Foto|Fotos|Imagen|Im[aá]genes|Cr[eé]dito|Cr[eé]ditos|Fotograf[íi]a)\s*[:/]\s*[^\n.]{0,60}/gi,
  /\b[A-ZÁÉÍÓÚÑ][\w'&.\-]*(?:\s+(?:&|and)\s+[A-ZÁÉÍÓÚÑ][\w'.\-]*)?(?:\s+[A-ZÁÉÍÓÚÑ][\w'.\-]*)?\s+Photography\b/g,
  /\b(?:Getty\s+Images|Europa\s+Press|Imago\s+Images)\b/g,
  /\s\/\s(?=[A-ZÁÉÍÓÚÑ][\w'&.\-]*\s+Photography\b)/g,
];

/** Barra de metadata del sitio de origen: fecha, hora, lectura, comentarios. */
const SOURCE_META_PATTERNS: RegExp[] = [
  /\b\d{1,2}\s+de\s+[a-záéíóú]+\s+de\s+\d{4}(?:\s*[,·|-]?\s*\d{1,2}[:.]\d{2}\s*(?:h|hs|horas|AM|PM|am|pm)?)?(?:\s*(?:CET|CEST|GMT|UTC|ET|MX|BRT|ARG)\b)?/g,
  // Hora sólo cuando va pegada a la barra de metadata (lectura/comentarios).
  /\b\d{1,2}[:.]\d{2}\s*(?:CET|CEST|GMT|UTC)\s*(?=\d{1,3}\s*min|Sin\s+comentarios|\d{1,4}\s+comentarios)/gi,
  /\b\d{1,3}\s*min(?:utos)?\s+(?:de\s+)?lectura\b/gi,
  /\b(?:Sin\s+comentarios|\d{1,4}\s+comentarios?)\b/gi,
  /\b(?:Actualizado|Publicado)\s+(?:el\s+)?\d{1,2}[^\n.]{0,40}/gi,
  /\b(?:Compartir|Comparte|Comentar|Seguir leyendo|Suscr[íi]bete)\b\s*/gi,
  // Botones/UI del medio de origen que se cuelan como texto.
  /\bA[ñn]adir\s+como\s+fuente\s+preferida(?:\s+en\s+Google)?\.?/gi,
  /\bS[íi]guenos\s+en\s+Google\s+News\.?/gi,
  /\b(?:Ver|Mostrar)\s+comentarios\b/gi,
  // Firma + fecha/hora del medio de origen ("Por Fulano de Tal 28/08/2026, 10:11 a.m.").
  /\bPor\s+[A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ.'-]*(?:\s+(?:de|del|la|y)?\s*[A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ.'-]*){0,3}\s*[,|·-]?\s*\d{1,2}\/\d{1,2}\/\d{2,4}(?:\s*[,|·-]?\s*\d{1,2}[:.]\d{2}\s*(?:a\.?\s?m\.?|p\.?\s?m\.?|h|hs)?)?/g,
  // Fecha corta suelta con hora al inicio de párrafo.
  /(^|\n)\s*\d{1,2}\/\d{1,2}\/\d{2,4}\s*[,|·-]?\s*\d{1,2}[:.]\d{2}\s*(?:a\.?\s?m\.?|p\.?\s?m\.?)?/g,
];


// ── 4bis. Fragmentos sin traducir (inglés pegado en texto en español) ────────

const EN_MARKERS = new Set([
  "the","and","for","with","that","this","from","have","has","was","were","will",
  "their","they","been","first","time","history","after","before","when","which",
  "would","could","about","into","over","against","only","said","between","during",
  "year","years","game","team","player","season","league","without","because",
]);

const ES_MARKERS = new Set([
  "que","de","la","el","los","las","en","con","por","para","del","una","uno","es",
  "se","su","sus","al","como","más","pero","fue","ha","han","este","esta","sobre",
  "año","años","equipo","jugador","temporada","partido","liga","entre","desde",
]);

/** Elimina oraciones íntegramente en inglés dentro de un texto en español. */
export function stripUntranslated(text: string): string {
  const kept = splitSentencesEs(text).filter((s) => {
    const words = norm(s).split(" ").filter(Boolean);
    if (words.length < 6) return true;
    let en = 0;
    let es = 0;
    for (const w of words) {
      if (EN_MARKERS.has(w)) en += 1;
      if (ES_MARKERS.has(w)) es += 1;
    }
    if (/[áéíóúñ¿¡]/i.test(s)) return true;
    return !(en >= 3 && en > es);
  });
  return kept.join(" ").replace(/\s{2,}/g, " ").trim();
}


function applyAll(text: string, patterns: RegExp[]): string {
  let out = text;
  for (const re of patterns) out = out.replace(re, " ");
  return out;
}

export interface StripOptions {
  /** true en captions de IG: se permiten hashtags/menciones propios. */
  allowSocialTags?: boolean;
}

/** Elimina embeds, créditos de agencia y metadata del medio de origen. */
export function stripSourceNoise(text: string, opts: StripOptions = {}): string {
  const social = opts.allowSocialTags ? SOCIAL_EMBED_PATTERNS.slice(0, 1) : SOCIAL_EMBED_PATTERNS;
  let out = applyAll(text, social);
  out = applyAll(out, PHOTO_CREDIT_PATTERNS);
  out = applyAll(out, SOURCE_META_PATTERNS);
  if (!opts.allowSocialTags) {
    // emojis/pictogramas sueltos típicos de tuits
    out = out.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{1F1E6}-\u{1F1FF}]/gu, " ");
  }
  return out
    .replace(/[ \t\u00a0]{2,}/g, " ")
    .replace(/\s+([,.;:])/g, "$1")
    .replace(/([,;:])\s*\1+/g, "$1")
    .replace(/(^|\n)\s*[,.;:/|-]+\s*/g, "$1")
    .replace(/\.\s*\./g, ".")
    .trim();
}

/** Embeds crudos: enlaces de plataformas siempre; menciones/hashtags sólo en cuerpo web. */
export function hasSocialEmbed(text: string, opts: StripOptions = {}): boolean {
  if (/(?:pic\.twitter\.com|t\.co\/|x\.com\/|twitter\.com\/|instagram\.com\/p\/|tiktok\.com\/)/i.test(text)) {
    return true;
  }
  if (opts.allowSocialTags) return false;
  return /(?:^|\s)@[A-Za-z0-9_.]{2,30}\b/.test(text) || /(?:^|\s)#[A-Za-z0-9_]{2,40}\b/.test(text);
}

export function hasPhotoCredit(text: string): boolean {
  return (
    /\b[A-ZÁÉÍÓÚÑ][\w'&.\-]*(?:\s+&\s+[A-ZÁÉÍÓÚÑ][\w'.\-]*)?\s+Photography\b/.test(text) ||
    /\(\s*(?:Getty(?:\s+Images)?|EFE|AP|AFP|Reuters|Imago|Europa\s+Press)\s*\)/i.test(text) ||
    /\b(?:Foto|Fotograf[íi]a|Cr[eé]dito)\s*[:/]\s*\S/i.test(text) ||
    /\bGetty\s+Images\b/.test(text)
  );
}

export function hasSourceMeta(text: string): boolean {
  return (
    /\b\d{1,3}\s*min(?:utos)?\s+(?:de\s+)?lectura\b/i.test(text) ||
    /\b(?:Sin\s+comentarios|\d{1,4}\s+comentarios?)\b/i.test(text)
  );
}

// ── 5. Saneado + validación de publicación ───────────────────────────────────

/** Limpieza integral de un texto libre antes de guardarlo o publicarlo. */
export function sanitizeText(text: string, opts: StripOptions = {}): string {
  return stripSourceNoise(decodeHtmlEntities(text).replace(/<\/?[a-z][^>]*>/gi, " "), opts)
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

const FORBIDDEN_PUBLICATION_TEXT =
  /(?:whatsapp|facebook|twitter|envelope|creada\s*:|[úu]ltima\s+actualizaci[oó]n\s*:|otras\s+noticias|news\s+finance\s+sports|prefer(?:ir|í)\w*\s+.{0,30}\s+en\s+google|agreg[aá]\s+.{0,30}\s+a\s+tus\s+medios|a\s+post\s+shared\s+by|copiar\s+url|sigue?\s+las\s+novedades|▶)/i;

/** Detecta controles o metadatos ajenos que nunca deben llegar a publicación. */
export function hasForbiddenPublicationText(text: string): boolean {
  return FORBIDDEN_PUBLICATION_TEXT.test(decodeHtmlEntities(String(text ?? "")));
}

/** Limpieza conservadora para titulares y extractos capturados de otras webs. */
export function cleanEditorialField(raw: string): string {
  let text = decodeHtmlEntities(String(raw ?? "")).replace(/<[^>]+>/g, " ");
  text = text
    .replace(/^\s*(?:creada|[úu]ltima\s+actualizaci[oó]n)\s*:\s*/i, "")
    .replace(/^\s*(?:por\s+)?[A-ZÁÉÍÓÚÑ][\p{L}.'-]+(?:\s+(?:de|del|la|las|los|y)?\s*[A-ZÁÉÍÓÚÑ][\p{L}.'-]+){1,4}\s*(?:[|·—–-]|,\s*\d)/u, "")
    .replace(/^\s*(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|\d{1,2}\s+de\s+[a-záéíóú]+\s+de\s+\d{4})(?:\s*[,|·—–-]?\s*\d{1,2}[:.]\d{2}(?:\s*(?:a\.?\s?m\.?|p\.?\s?m\.?|h|hs))?)?\s*/i, "")
    .replace(/\b(?:whatsapp|facebook|twitter|envelope|compartir)\b\s*[:|·—–-]?\s*/gi, " ")
    .replace(/\b(?:creada|[úu]ltima\s+actualizaci[oó]n)\s*:\s*(?:\d{1,2}[/-]\d{1,2}[/-]\d{2,4})?(?:\s+\d{1,2}[:.]\d{2})?/gi, " ")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/\s+([,.;:])/g, "$1")
    .trim()
    .replace(/^[|·—–,:;\s]+|[|·—–,:;\s]+$/g, "")
    .replace(/["“”'‘’]+\s*$/u, "")
    .trim();
  return text;
}

export interface QualityIssue {
  field: "title" | "excerpt" | "content" | "caption";
  problem: string;
}

export interface QualityReport {
  ok: boolean;
  issues: QualityIssue[];
  /** Versión saneada lista para guardar (entidades decodificadas, sin repeticiones). */
  clean: { title: string; excerpt: string; content: string };
}

/**
 * Puerta de calidad OBLIGATORIA antes de escribir en la base o publicar en IG.
 * Devuelve el texto saneado y la lista de problemas que impiden publicar.
 */
export function reviewArticleQuality(input: {
  title: string;
  excerpt: string;
  content: string;
  editorialMode?: "rss";
}): QualityReport {
  const title = sanitizeText(input.title);
  const excerpt = dedupeSentences(sanitizeText(input.excerpt));
  const cleanSentence = input.editorialMode === "rss" ? uniqueFactualSentences : dedupeSentences;
  const cleanParagraphs = input.editorialMode === "rss" ? uniqueFactualParagraphs : dedupeSimilar;
  const paragraphs = cleanParagraphs(filterOnTopic(title, excerpt,
    sanitizeText(input.content).split(/\n\n+/).map((p) => cleanSentence(p.trim())).filter(Boolean),
  ));
  const content = paragraphs.join("\n\n");

  const issues: QualityIssue[] = [];
  if (hasHtmlArtifacts(title)) issues.push({ field: "title", problem: "entidades HTML sin decodificar" });
  if (hasHtmlArtifacts(excerpt)) issues.push({ field: "excerpt", problem: "entidades HTML sin decodificar" });
  if (hasHtmlArtifacts(content)) issues.push({ field: "content", problem: "entidades HTML sin decodificar" });
  if (title.trim().length < 20) issues.push({ field: "title", problem: "titular demasiado corto" });
  if (excerpt.trim().length < 60) issues.push({ field: "excerpt", problem: "entradilla demasiado corta" });
  if (paragraphs.length < 3) issues.push({ field: "content", problem: `sólo ${paragraphs.length} párrafos` });
  if (content.length < (input.editorialMode === "rss" ? 400 : 700)) issues.push({ field: "content", problem: `cuerpo corto (${content.length} caracteres)` });
  if ((input.editorialMode === "rss" ? hasExactRepeatedSentences(content) : hasRepeatedSentences(content))) issues.push({ field: "content", problem: "frases repetidas dentro de la nota" });
  for (const [field, text] of [["title", title], ["excerpt", excerpt], ["content", content]] as const) {
    if (hasSocialEmbed(text)) issues.push({ field, problem: "embed crudo de redes (mención, hashtag o enlace)" });
    if (hasPhotoCredit(text)) issues.push({ field, problem: "crédito de foto/agencia dentro del texto" });
    if (hasSourceMeta(text)) issues.push({ field, problem: "metadata del medio de origen (fecha/lectura/comentarios)" });
  }
  const drift = detectTopicDrift(`${title} ${excerpt}`, content);
  if (drift) issues.push({ field: "content", problem: drift });

  return { ok: issues.length === 0, issues, clean: { title, excerpt, content } };
}

/** Puerta de calidad para captions de Instagram. */
export function reviewCaptionQuality(
  caption: string,
  articleTitle: string,
): { ok: boolean; issues: QualityIssue[]; clean: string } {
  const lines = sanitizeText(caption, { allowSocialTags: true }).split("\n");
  const hashtagLine = lines.filter((l) => /^#/.test(l.trim())).join(" ");
  const body = lines.filter((l) => !/^#/.test(l.trim())).join("\n");
  const cleanBody = body
    .split(/\n+/)
    .map((l) => dedupeSentences(l.trim()))
    .filter(Boolean)
    .join("\n\n");
  const clean = [cleanBody, hashtagLine].filter(Boolean).join("\n\n").trim();

  const issues: QualityIssue[] = [];
  if (hasHtmlArtifacts(clean)) issues.push({ field: "caption", problem: "entidades HTML sin decodificar" });
  if (hasRepeatedSentences(cleanBody)) issues.push({ field: "caption", problem: "frases repetidas" });
  if (clean.length < 80) issues.push({ field: "caption", problem: "caption demasiado corto" });
  if (hasSocialEmbed(cleanBody)) issues.push({ field: "caption", problem: "embed crudo de redes en el cuerpo" });
  if (hasPhotoCredit(clean)) issues.push({ field: "caption", problem: "crédito de foto/agencia en el texto" });
  if (hasSourceMeta(clean)) issues.push({ field: "caption", problem: "metadata del medio de origen" });
  const drift = detectTopicDrift(sanitizeText(articleTitle), cleanBody);
  if (drift) issues.push({ field: "caption", problem: drift });

  return { ok: issues.length === 0, issues, clean };
}

export function issuesToText(issues: QualityIssue[]): string {
  return issues.map((i) => `${i.field}: ${i.problem}`).join("; ");
}

// ─────────────────────────────────────────────────────────────────────────────
// Titulares completos: ningún titular puede terminar a media palabra ni en una
// preposición/artículo suelto ("… frente al Atlético de M", "… a lo largo de").
// Es la única función autorizada para acortar titulares en todo el proyecto.
// ─────────────────────────────────────────────────────────────────────────────

/** Palabras que jamás pueden cerrar un titular. */
const DANGLING_WORDS = new Set([
  "a","al","ante","bajo","cabe","con","contra","de","del","desde","durante","en","entre","hacia",
  "hasta","mediante","para","por","según","segun","sin","so","sobre","tras","versus","vs","y","e",
  "o","u","ni","que","qué","como","cómo","cuando","cuándo","donde","dónde","el","la","los","las",
  "un","una","unos","unas","lo","su","sus","mi","mis","tu","tus","este","esta","estos","estas",
  "ese","esa","esos","esas","aquel","aquella","más","mas","menos","muy","tan","también","tambien",
  "pero","aunque","mientras","porque","pues","si","sí","se","le","les","del","al","otro","otra",
]);

/** Quita palabras colgantes y puntuación al final de un fragmento. */
export function trimDanglingTail(text: string): string {
  let words = text.replace(/\s+/g, " ").trim().replace(/[\s,;:.\-–—…]+$/u, "").split(" ");
  while (words.length > 3) {
    const last = words[words.length - 1]!.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
    // También descarta restos de palabra cortada (una o dos letras sueltas)
    const isFragment = last.length <= 2 && !/^(ya|no|va|ir|fc|xi)$/.test(last);
    if (DANGLING_WORDS.has(last) || isFragment) words.pop();
    else break;
  }
  return words.join(" ").replace(/[\s,;:\-–—…]+$/u, "");
}

/**
 * Titular final: una frase completa, sin cortes a media palabra y sin puntos
 * suspensivos. Corta en frontera de cláusula cuando excede `max`.
 */
export function polishHeadline(raw: string, max = 160): string {
  let text = decodeHtmlEntities(String(raw ?? ""))
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/[.…]+$/u, "")
    .trim();
  if (!text) return "";

  if (text.length > max) {
    // 1) frontera natural de cláusula dentro del límite
    const clause = text.slice(0, max + 1).match(/^(.{40,}?)(?=,| que | pero | aunque | mientras | tras | luego | después | porque )/i);
    let cut = clause?.[1]?.trim() ?? "";
    // 2) si no hay cláusula, corta por palabra completa
    if (!cut) {
      const slice = text.slice(0, max);
      const lastSpace = slice.lastIndexOf(" ");
      cut = lastSpace > 30 ? slice.slice(0, lastSpace) : slice;
    }
    text = cut;
  }

  text = trimDanglingTail(text);
  if (!text) return "";
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// ─────────────────────────────────────────────────────────────────────────────
// 6. Puerta ÚNICA de titulares.
// `reviewHeadline` es la única función autorizada para limpiar y validar un
// titular antes de guardarlo o publicarlo (panel, importación automática,
// coberturas automatizadas, MCP y futuras fuentes). No inventa protagonistas
// ni hechos: sólo limpia ruido técnico y decide si el titular es publicable.
// ─────────────────────────────────────────────────────────────────────────────

/** Arranques prohibidos: fragmentos de artículo, no titulares. */
const BAD_HEADLINE_STARTS =
  /^(?:futbol|fútbol|seg[uú]n|aunque|a[uú]n\s+y\s+as[íi]|a[uú]n\s+as[íi]|pero|sin\s+embargo|adem[aá]s|mientras|porque|y\s|e\s|o\s|en\s+twitter|en\s+facebook|en\s+whatsapp|por\s+cierto|as[íi],|as[íi]\s+ha|as[íi]\s+qued|el\s+interno\b|te\s+invitamos|no\s+te\s+pierdas|ent[eé]rate|descubre|conoce\s+(?:aqu[íi]|todo)|mira\s+(?:aqu[íi]|el)|sigue\s+aqu[íi]|una\s+tr[aá]gica\s+noticia|esto\s+es\s+lo\s+que)/i;

/** Hora o fecha al inicio del titular. */
const STARTS_WITH_TIME_OR_DATE =
  /^(?:en\s+)?(?:\d{1,2}[:.]\d{2}\b|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}\b|\d{1,2}\s+de\s+[a-záéíóú]+\s+de\s+\d{4}\b|\d{1,2}\.\d{2}\.\d{4}\b)/i;

/** Palabras clave que bastan para reconocer un protagonista o competencia. */
const HEADLINE_SUBJECTS =
  /\b(?:liga|laliga|premier|champions|mundial|copa|s[eé]rie|serie\s+a|bundesliga|eurocopa|libertadores|nba|nfl|mlb|f1|f[oó]rmula\s*1|motogp|atp|wta|roland\s+garros|wimbledon|us\s+open|australian\s+open|gran\s+premio|selecci[oó]n|cl[aá]sico|derbi|playoffs?|final(?:es)?|semifinal(?:es)?)\b/i;

/** Detecta una secuencia de 4+ palabras repetida dentro del titular. */
function hasDuplicatedPhrase(text: string): boolean {
  const words = norm(text).split(" ").filter(Boolean);
  const seen = new Set<string>();
  for (let i = 0; i + 4 <= words.length; i += 1) {
    const gram = words.slice(i, i + 4).join(" ");
    if (seen.has(gram)) return true;
    seen.add(gram);
  }
  return false;
}

/** Elimina una repetición literal contigua del mismo titular ("X. X"). */
function collapseRepeatedHeadline(text: string): string {
  const half = Math.floor(text.length / 2);
  const a = text.slice(0, half).trim().replace(/[\s.·|–—-]+$/u, "");
  const b = text.slice(half).trim().replace(/^[\s.·|–—-]+/u, "");
  if (a.length > 15 && norm(a) === norm(b)) return a;
  return text;
}

function hasProtagonist(text: string): boolean {
  if (HEADLINE_SUBJECTS.test(text)) return true;
  const words = text.split(/\s+/).filter(Boolean);
  // Nombre propio en cualquier posición distinta a la primera palabra.
  return words.slice(1).some((w) => /^[A-ZÁÉÍÓÚÑ][\p{L}'’.-]{2,}$/u.test(w.replace(/[^\p{L}'’.-]/gu, "")));
}

/**
 * Titulares de cita que el medio dejó abiertos ('Arbeloa: "Soy un luchador.'): si hay UNA sola
 * comilla de apertura y la cita llega al final, se cierra. No inventa texto ni toca otros casos.
 */
export function closeDanglingQuote(text: string): string {
  const t = text.trim();
  const straight = (t.match(/"/g) ?? []).length;
  const open = (t.match(/[“«]/g) ?? []).length;
  const close = (t.match(/[”»]/g) ?? []).length;
  const fix = (mark: string, end: string) => {
    const i = t.lastIndexOf(mark);
    const quote = t.slice(i + 1).trim();
    if (i < 0 || quote.split(/\s+/).length < 2) return t;
    return t.replace(/[.\s]+$/, "") + end;
  };
  if (straight === 1 && !open && !close) return fix('"', '"');
  if (open === 1 && !close && !straight) return fix(t.includes("«") ? "«" : "“", t.includes("«") ? "»" : "”");
  return t;
}

function hasUnbalancedQuotes(text: string): boolean {
  const straight = (text.match(/"/g) ?? []).length;
  const open = (text.match(/[“«]/g) ?? []).length;
  const close = (text.match(/[”»]/g) ?? []).length;
  return straight % 2 !== 0 || open !== close;
}

export interface HeadlineReview {
  /** true si el titular puede publicarse tal cual. */
  ok: boolean;
  /** Titular limpio (siempre devuelto, aunque no sea publicable). */
  title: string;
  /** Motivos legibles del rechazo, para mostrar en el panel. */
  reasons: string[];
}

/**
 * Limpieza + validación única de titulares. Úsala SIEMPRE antes de guardar o
 * publicar; si `ok` es false, la nota debe quedar en borrador/revisión con los
 * `reasons` visibles para que un editor corrija el titular manualmente.
 */
export function reviewHeadline(raw: string, opts: { minLength?: number; preserveComplete?: boolean } = {}): HeadlineReview {
  let text = cleanEditorialField(String(raw ?? ""));
  text = text
    .replace(/\b(?:compartir|comentar|enviar\s+por\s+correo|env[íi]ar|imprimir|guardar)\b\s*[:|·—–-]?\s*/gi, " ")
    .replace(/^\s*en\s+\d{1,2}[:.]\d{2}\s*/i, "")
    .replace(/^\s*\d{1,2}[:.]\d{2}\s*/, "")
    .replace(/^\s*\d{1,2}\.\d{2}\.\d{4}(?:\s+\d{1,2}[:.]\d{2})?\s*/, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  text = collapseRepeatedHeadline(text);
  if (!opts.preserveComplete) text = polishHeadline(text, 110);
  text = closeDanglingQuote(text);

  const reasons: string[] = [];
  if (!text || text.length < (opts.minLength ?? 45)) reasons.push(`Título demasiado corto (debe tener entre ${opts.minLength ?? 45} y 110 caracteres).`);
  if (!opts.preserveComplete && text.length > 110) reasons.push("Título demasiado largo (máximo 110 caracteres).");
  if (/\bd[oó]nde\s+ver\b[\s\S]*\bd[oó]nde\s+ver\b/i.test(text)) {
    reasons.push('Título repetido: "dónde ver" aparece dos veces.');
  }
  if (hasForbiddenPublicationText(text)) reasons.push("El titular contiene controles o metadatos de otro medio.");
  if (BAD_HEADLINE_STARTS.test(text)) reasons.push("El titular empieza como fragmento del artículo, no como titular.");
  if (STARTS_WITH_TIME_OR_DATE.test(text)) reasons.push("El titular empieza con una hora o fecha de otro portal.");
  if (hasDuplicatedPhrase(text)) reasons.push("Título repetido: la misma frase aparece dos veces.");
  if (hasUnbalancedQuotes(text)) reasons.push("El titular tiene comillas sin cerrar.");
  if (text && !hasProtagonist(text)) reasons.push("No se identifica al deportista, equipo o competencia protagonista.");
  if (/[,;:]$/.test(text)) reasons.push("El titular parece una entradilla incompleta.");

  return { ok: reasons.length === 0, title: text, reasons };
}

// ─────────────────────────────────────────────────────────────────────────────
// 7. Puerta ÚNICA de publicación (título + entradilla + contenido).
// `reviewPublication` es el filtro OBLIGATORIO antes de asignar el estado
// "publicado" o "programado" a cualquier noticia: panel, importación
// automática, coberturas automatizadas, MCP y futuras fuentes. Sólo elimina
// duplicaciones y basura evidente; jamás inventa ni reescribe información.
// Si `ok` es false, la nota debe guardarse como borrador/revisión con los
// `reasons` visibles. El `clean.title` aprobado es el que se usa en H1, SEO
// title, Open Graph, Twitter, NewsArticle, RSS, sitemap y tarjetas.
// ─────────────────────────────────────────────────────────────────────────────

/** Crédito fotográfico incrustado como párrafo propio ("Foto de: …"). */
const PHOTO_CREDIT_LINE =
  /^\s*[\(\[]?\s*(?:foto(?:graf[ií]a)?|imagen|cr[eé]dito(?:\s+fotogr[aá]fico)?)\s*(?:de|:|\/)\s*.{0,140}[\)\]]?\s*$/i;

export interface PublicationReview {
  /** true si la noticia puede publicarse tal cual. */
  ok: boolean;
  /** Motivos concretos del bloqueo, para mostrar en el panel. */
  reasons: string[];
  /** Revisión del titular (puerta única de titulares). */
  headline: HeadlineReview;
  /** Texto saneado (duplicaciones y basura evidente ya eliminadas). */
  clean: { title: string; excerpt: string; content: string };
}

/**
 * Filtro obligatorio previo a publicar. Limpia automáticamente sólo
 * duplicaciones y residuos evidentes; si algo sigue sin cumplir, devuelve
 * `ok: false` con razones concretas ("Título repetido", "Título demasiado
 * largo", "Introducción duplicada", "Crédito fotográfico dentro del texto"…).
 */
/** Fuentes que no se aceptan como origen periodístico. */
const INVALID_SOURCE_HOSTS = /(?:^|\.)bing\.com$/i;

/** ¿La URL de origen es una fuente periodística válida? */
export function isValidSourceUrl(url?: string | null): boolean {
  const raw = String(url ?? "").trim();
  if (!raw) return false;
  try {
    const host = new URL(raw).hostname.replace(/^www\./, "");
    return !INVALID_SOURCE_HOSTS.test(host);
  } catch {
    return false;
  }
}

/** Extracto cortado a mitad de palabra o de frase. */
function isTruncatedExcerpt(text: string): boolean {
  const t = text.trim();
  if (!t) return true;
  if (/[…]$|\.{3}$/.test(t)) return true;
  if (/[,;:]$/.test(t)) return true;
  const last = t.split(/\s+/).pop() ?? "";
  const word = last.replace(/[^\p{L}\p{N}]/gu, "");
  return word.length > 0 && word.length <= 2 && !/[.!?"”»)]$/.test(t);
}

/** Temáticas excluidas de la cobertura automática. */
export const EXCLUDED_TOPIC = /liga de expansi[oó]n/i;

/** Palabras funcionales que delatan un titular en inglés. */
const ENGLISH_MARKERS =
  /\b(the|and|with|from|after|before|this|that|their|his|her|why|how|what|when|who|will|would|could|should|about|against|over|into|been|have|has|was|were|they|says|said|win|wins|loss|game|season|team|coach|player|news|driver|went|reveals|feels|ahead|again)\b/gi;
const SPANISH_MARKERS =
  /\b(el|la|los|las|un|una|de|del|y|con|para|por|que|se|su|sus|en|al|no|más|como|sobre|tras|entre|desde|hasta|ante|pero|ya|fue|será|está|están|así)\b/gi;

/** Heurística simple: ¿el titular está escrito en inglés? */
export function looksEnglish(text: string): boolean {
  const t = String(text ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const en = (t.match(ENGLISH_MARKERS) ?? []).length;
  const es = (t.match(SPANISH_MARKERS) ?? []).length;
  return en >= 2 && en > es;
}

/** Check every field and paragraph, including English prose containing accented names. */
export function publicationLanguageReason(title: string, excerpt: string, content: string): string | null {
  if (looksEnglish(title)) return "El titular no está en español.";
  if (looksEnglish(excerpt)) return "La entradilla no está en español.";
  const paragraphs = content.split(/\n+/).filter(Boolean);
  if (paragraphs.some(looksEnglish)) return "El cuerpo contiene texto en inglés.";
  return null;
}

/** Título normalizado para detectar duplicados entre notas. */
export function normalizedTitleKey(title: string): string {
  return title
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ── 6. Residuos de la página fuente (validación determinista, sin IA) ────────

/** Normaliza HTML y espacios para que los residuos no se escondan en el código. */
export function normalizeForValidation(text: string): string {
  return decodeHtmlEntities(String(text ?? ""))
    .replace(/<[^>]+>/g, " ")
    .replace(/[\u00a0\u200b]/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .trim();
}

/** Menús, botones y controles del medio original incrustados en el texto. */
const NAV_RESIDUE =
  /(?:\bcompartir\b|\bcomp[aá]rtela\s+en\b|\bpor\s+mail\b|\btelegram\b|\bwhatsapp\b|\bmessenger\b|\bsiguiente\s+noticia\b|\bnoticia\s+anterior\b|\botras\s+noticias\b|\bver\s+m[aá]s\b|\bleer\s+m[aá]s\b|\bsuscr[ií]b\w+\b|\b\d{1,4}\s+comentarios?\b|\bsin\s+comentarios\b|\bcopiar\s+enlace\b|\bcopiar\s+url\b|\bimprimir\b|\ben\s+en\s+en\b|\bgoogle\s+news\b|\ben\s+google\b)/i;

export function hasNavigationResidue(text: string): boolean {
  return NAV_RESIDUE.test(normalizeForValidation(text));
}

/** Firma del autor o de la redacción del medio original dentro del cuerpo. */
const BYLINE_LINE =
  /(?:^|\n)\s*(?:por|texto(?:\s+de)?|escrito\s+por|redacci[oó]n(?:\s+de)?)\s*:?\s*[A-ZÁÉÍÓÚÑ][\p{L}.'-]+(?:\s+[A-ZÁÉÍÓÚÑ][\p{L}.'-]+){0,3}\s*(?:$|\n|[|·—–])/mu;

export function hasBylineSignature(text: string): boolean {
  return BYLINE_LINE.test(normalizeForValidation(text));
}

/** Frases cortadas que terminan en preposición, conjunción o artículo. */
// Frontera con letras Unicode: con \b, "España" o "día" parecían terminar en la palabra "a".
const DANGLING_WORD =
  /(?<![\p{L}\p{N}])(?:por|de|del|con|para|y|e|o|u|a|al|en|sin|sobre|tras|entre|desde|hasta|ante|que|como|vs|vs\.|la|el|los|las|un|una|su|sus|se)\s*[.…]?$/iu;

export function endsAbruptly(text: string): boolean {
  const t = normalizeForValidation(text).replace(/\s+$/, "");
  if (!t) return true;
  const stripped = t.replace(/[)"”»]+$/u, "").replace(/[.!?…]+$/u, "");
  return DANGLING_WORD.test(stripped);
}

/** Complementos temporales incompletos que dejan la oración sin fecha o sustantivo. */
const INCOMPLETE_TEMPORAL_FRAGMENT =
  /\b(?:emitid[oa]|publicad[oa]|anunciad[oa]|presentad[oa]|celebrad[oa]|disputad[oa])\s+(?:el|la)\s+(?:pasad[oa]|reciente|pr[oó]xim[oa])\s*,|\bdurante\s+(?:el|la)\s+(?:reciente|pasad[oa]|pr[oó]xim[oa])\s*,|\b(?:el|la)\s+pr[oó]xim[oa]\s*,/i;

export function hasIncompleteTemporalFragment(text: string): boolean {
  return INCOMPLETE_TEMPORAL_FRAGMENT.test(normalizeForValidation(text));
}

/** Entradilla sin verbo o con residuos del tipo "por. tras". */
const VERB_HINT =
  /\b\p{L}+(?:ar|er|ir|ará|erá|irá|aron|ieron|aba|ía|ó|an|en|es|e|a)\b/u;

export function isBrokenExcerpt(text: string): boolean {
  const t = normalizeForValidation(text);
  if (!t) return true;
  if (/\b(?:por|de|con|para|y|en|tras|sobre)\s*\.\s*(?:tras|por|de|con|y|en)\b/i.test(t)) return true;
  if (endsAbruptly(t)) return true;
  return !VERB_HINT.test(t);
}

/**
 * Palabras clave por deporte. Las "fuertes" identifican el deporte sin
 * ambigüedad; las "débiles" son compartidas (gran premio, pole, parrilla) y
 * sólo desempatan. Así una nota de MotoGP que menciona la Fórmula 1 como
 * comparación sigue siendo de MotoGP.
 */
const SPORT_STRONG: Record<string, RegExp> = {
  futbol:
    /\b(liga\s*mx|laliga|la\s+liga|premier\s+league|champions|futbol|f[uú]tbol|gol(?:es)?|delantero|portero|fifa|uefa|concacaf|libertadores|chivas)\b/i,
  nfl: /\b(nfl|touchdown|quarterback|super\s+bowl|yardas|mariscal\s+de\s+campo|patriots|chiefs|cowboys)\b/i,
  nba: /\b(nba|baloncesto|b[aá]squet\w*|triple\s+doble|lakers|celtics)\b/i,
  tenis: /\b(atp|wta|tenis|grand\s+slam|roland\s+garros|wimbledon|raqueta)\b/i,
  "formula-1":
    /\b(f[oó]rmula\s*1|f1|verstappen|hamilton|leclerc|mclaren|escuder[ií]a|monoplaza|fia\b)\b/i,
  motogp:
    /\b(motogp|moto\s*gp|moto2|moto3|motociclismo|dorna|bagnaia|quartararo|acosta|m[aá]rquez|motocicleta|moto\b)\b/i,
};

const SPORT_WEAK: Record<string, RegExp> = {
  futbol: /\b(am[eé]rica|barcelona|real\s+madrid|selecci[oó]n)\b/i,
  "formula-1": /\b(gran\s+premio|parrilla|pole|clasificaci[oó]n|ferrari)\b/i,
  motogp: /\b(gran\s+premio|parrilla|pole|carrera\s+sprint|piloto)\b/i,
};

/**
 * Deporte predominante del texto. `null` si no hay uno claro o si empatan
 * dos deportes distintos (mezcla sin tema dominante).
 */
/** Rango IDEAL de la entradilla (sólo orientativo, nunca bloquea). */
export const EXCERPT_IDEAL_RANGE = { min: 120, max: 220 } as const;
/** Rango PERMITIDO de la entradilla: única regla que puede bloquear. */
export const EXCERPT_ALLOWED_RANGE = { min: 90, max: 260 } as const;

/**
 * VALIDADOR ÚNICO de la entradilla (lo usan repairExcerpt, validateNewsDraft,
 * normalizeGeneratedDraft y reviewPublication). Devuelve el motivo del
 * bloqueo o null. Reglas: 90–260 caracteres, oración completa terminada en
 * punto, sin puntos suspensivos ni conectores abiertos ni frase cortada, y
 * con al menos un verbo.
 */
export function excerptProblem(text: string): string | null {
  const t = String(text ?? "").replace(/\s+/g, " ").trim();
  if (t.length < EXCERPT_ALLOWED_RANGE.min || t.length > EXCERPT_ALLOWED_RANGE.max) {
    return `entradilla fuera de ${EXCERPT_ALLOWED_RANGE.min}–${EXCERPT_ALLOWED_RANGE.max} caracteres`;
  }
  if (/(\.\.\.|…)\s*$/.test(t)) return "entradilla termina en puntos suspensivos";
  if (!/[.!?]["”»')]?$/.test(t) || endsAbruptly(t)) return "entradilla termina en una frase cortada";
  // Verbo: terminación verbal española frecuente o verbo auxiliar común.
  const hasVerb =
    /\b(es|son|fue|fueron|ser[aá]n?|est[aá]n?|ha|han|hab[ií]a|tiene|tienen|hay|puede|pueden|va|van)\b/i.test(t) ||
    /\b\w+(ó|aron|ieron|aba|aban|[ai]r[aá]n?|ar[aá]|er[aá]|ir[aá]|ando|iendo|ado|ido|a|an|e|en)\b/i.test(t);
  if (!hasVerb) return "entradilla sin verbo";
  return null;
}

/** Puntuación por deporte del texto (coincidencias fuertes y débiles). */
export function sportScores(text: string): Array<{ sport: string; score: number; strong: number }> {
  const t = normalizeForValidation(text);
  const count = (re: RegExp) => (t.match(new RegExp(re.source, "gi")) ?? []).length;
  return Object.keys(SPORT_STRONG)
    .map((slug) => {
      const strong = count(SPORT_STRONG[slug]!);
      const weak = SPORT_WEAK[slug] ? count(SPORT_WEAK[slug]!) : 0;
      return { sport: slug, strong, score: strong * 3 + (strong > 0 ? weak : 0) };
    })
    .filter((s) => s.score > 0)
    .sort((a, b) => b.score - a.score);
}

/**
 * ¿El texto trata realmente DOS deportes distintos sin uno predominante?
 * Un nombre de club, ciudad o competición ambigua ("Barcelona") no basta:
 * hacen falta al menos dos menciones fuertes de cada deporte y puntuaciones
 * equiparables. La ausencia de señales nunca se considera mezcla.
 */
export function hasMixedSports(text: string): boolean {
  const scores = sportScores(text);
  if (scores.length < 2) return false;
  const [first, second] = scores as [typeof scores[0], typeof scores[0]];
  if (first.strong < 2 || second.strong < 2) return false;
  return second.score / first.score >= 0.5;
}

export function detectSportCategory(text: string): string | null {
  const t = normalizeForValidation(text);
  const count = (re: RegExp) => (t.match(new RegExp(re.source, "gi")) ?? []).length;
  const scores = Object.keys(SPORT_STRONG)
    .map((slug) => {
      const strong = count(SPORT_STRONG[slug]!);
      const weak = SPORT_WEAK[slug] ? count(SPORT_WEAK[slug]!) : 0;
      return [slug, strong * 3 + (strong > 0 ? weak : 0)] as const;
    })
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);
  if (scores.length === 0) return null;
  if (scores.length > 1 && scores[0]![1] === scores[1]![1]) return null;
  return scores[0]![0];
}

// ── Residuos de agencia y originalidad frente a la fuente ───────────────────

const AGENCY_TOKEN = /\b(IMAGO|GETTY(?:\s+IMAGES)?|EFE|AP|REUTERS|AFP)\b/g;
const AGENCY_ATTRIBUTION =
  /(seg[uú]n|inform[oó]|informa|agencia|declar[oó]|public[oó]|cit[oó]|reporta|report[oó]|recoge|adelant[oó])/i;

/**
 * Créditos de agencia sueltos ("IMAGO", "GETTY") pegados al texto. No bloquea
 * cuando la agencia forma parte de una atribución periodística válida.
 */
export function hasAgencyResidue(text: string): boolean {
  const t = normalizeForValidation(text);
  for (const para of t.split(/\n+/)) {
    for (const m of para.matchAll(AGENCY_TOKEN)) {
      const i = m.index ?? 0;
      const before = para.slice(Math.max(0, i - 80), i);
      const after = para.slice(i + m[0].length, i + m[0].length + 40);
      if (AGENCY_ATTRIBUTION.test(before)) continue;
      if (/^\s*$/.test(before)) return true;
      if (/[|/·—–(\[:]\s*$/.test(before)) return true;
      if (/^\s*$/.test(after) || /^\s*[|/·—–)\]]/.test(after)) return true;
    }
  }
  return false;
}

function normalizeForCompare(text: string): string {
  return normalizeForValidation(text)
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function compareWords(text: string): string[] {
  return normalizeForCompare(text).split(" ").filter(Boolean);
}

function shingles(ws: string[], n = 5): Set<string> {
  const out = new Set<string>();
  for (let i = 0; i + n <= ws.length; i++) out.add(ws.slice(i, i + n).join(" "));
  return out;
}

/**
 * Comparación local y determinista contra el texto original del medio.
 * No consume IA. Devuelve los motivos por los que la nota debe quedar en
 * revisión por falta de redacción propia.
 */
export function sourceCopyReasons(articleText: string, sourceText?: string | null): string[] {
  const reasons: string[] = [];
  if (!sourceText || !articleText) return reasons;
  const srcWords = compareWords(sourceText);
  const artWords = compareWords(articleText);
  if (srcWords.length < 40 || artWords.length < 40) return reasons;

  const srcSentences = splitSentencesEs(normalizeForValidation(sourceText)).map(normalizeForCompare);
  const artSentences = splitSentencesEs(normalizeForValidation(articleText)).map(normalizeForCompare);
  const longSrc = new Set(srcSentences.filter((s) => s.split(" ").length > 12));

  if (artSentences.some((s) => s.split(" ").length > 12 && longSrc.has(s))) {
    reasons.push("Contiene una frase copiada de más de 12 palabras consecutivas.");
  }

  let ordered = 0;
  let last = -1;
  for (const s of artSentences) {
    if (s.split(" ").length < 12) continue;
    const idx = srcSentences.indexOf(s);
    if (idx !== -1 && idx > last) {
      ordered += 1;
      last = idx;
    }
  }
  if (ordered >= 3) {
    reasons.push("Varias oraciones extensas conservan el orden y la redacción de la fuente.");
  }

  const srcParas = normalizeForValidation(sourceText)
    .split(/\n+/)
    .filter((p) => compareWords(p).length >= 25);
  const artParas = normalizeForValidation(articleText)
    .split(/\n\n+/)
    .filter((p) => compareWords(p).length >= 25);
  // Sólo bloquea la copia SUSTANCIAL de varios párrafos, no la coincidencia
  // inevitable de nombres, equipos, competiciones, marcadores y cifras.
  let copiedParas = 0;
  for (const p of artParas) {
    const tokens = contentTokens(p);
    if (srcParas.some((sp) => overlap(tokens, contentTokens(sp)) >= 0.85)) copiedParas += 1;
  }
  if (copiedParas >= 2) {
    reasons.push("Varios párrafos reproducen sustancialmente el texto de la fuente.");
  }

  const srcSh = shingles(srcWords);
  const artSh = [...shingles(artWords)];
  if (artSh.length >= 10) {
    const hits = artSh.filter((s) => srcSh.has(s)).length / artSh.length;
    if (hits > 0.5) {
      reasons.push("Más de la mitad del texto coincide literalmente con la fuente.");
    }
  }

  return reasons;
}

/** Minimum length of a story written in the panel (automatic ones keep their own rule). */
export const NEWSROOM_MIN_WORDS = 60;
export const NEWSROOM_MIN_PARAGRAPHS = 2;

export function reviewPublication(input: {
  title: string;
  excerpt: string;
  content: string;
  source?: string | null;
  sourceUrl?: string | null;
  /** Texto original del medio ya obtenido: comparación local de originalidad. */
  sourceText?: string | null;
  /** Categoría asignada: se comprueba contra el deporte predominante. */
  category?: string | null;
  /** Notas automáticas: validaciones adicionales de entradilla y temática. */
  automatic?: boolean;
  /** Género editorial elegido; "cronica" exige un evento ya celebrado. */
  articleType?: string | null;
  editorialMode?: "rss";
  preserveHeadline?: boolean;
  /** Written by a person in the panel: every paragraph counts, even one close to the excerpt. */
  newsroom?: boolean;
}): PublicationReview {

  const headline = reviewHeadline(input.title, input.editorialMode === "rss" ? { minLength: 20, preserveComplete: true } : input.preserveHeadline ? { preserveComplete: true } : {});
  const excerpt = dedupeSentences(cleanEditorialField(input.excerpt));

  let paragraphs = cleanEditorialField(input.content)
    .replace(/<[^>]+>/g, " ")
    .split(input.newsroom ? /\n+/ : /\n\n+/)
    .map((p) => input.editorialMode === "rss" ? uniqueFactualSentences(p.trim()) : dedupeSentences(p.trim()))
    .filter(Boolean);

  // 1) Duplicaciones evidentes (eliminación automática permitida): la
  //    introducción que repite la entradilla y párrafos repetidos entre sí.
  if (
    input.editorialMode !== "rss" &&
    !input.newsroom &&
    paragraphs.length > 1 &&
    excerpt &&
    overlap(contentTokens(paragraphs[0]!), contentTokens(excerpt)) > 0.75
  ) {
    paragraphs = paragraphs.slice(1);
  }
  paragraphs = input.editorialMode === "rss" ? uniqueFactualParagraphs(paragraphs) : dedupeSimilar(paragraphs);

  // 2) Créditos fotográficos incrustados como párrafo propio: se eliminan del
  //    cuerpo; la fuente y el crédito oficial se conservan en sus campos.
  paragraphs = paragraphs.filter((p) => !PHOTO_CREDIT_LINE.test(p));

  const content = paragraphs.join("\n\n");

  const reasons: string[] = [...headline.reasons];
  // En las notas escritas a mano en el panel no se bloquea: quien escribe decide.
  if (!input.newsroom && (input.editorialMode === "rss" ? hasExactRepeatedSentences(content) : hasRepeatedSentences(content))) {
    const pair = input.editorialMode === "rss" ? null : findRepeatedSentence(content);
    const cut = (t: string) => (t.length > 90 ? t.slice(0, 90).trimEnd() + "…" : t);
    reasons.push(
      pair
        ? `Introducción duplicada o párrafos repetidos dentro del contenido: «${cut(pair[1])}» repite «${cut(pair[0])}».`
        : "Introducción duplicada o párrafos repetidos dentro del contenido.",
    );
  }
  if (hasPhotoCredit(content)) reasons.push("Crédito fotográfico dentro del texto.");
  if (hasForbiddenPublicationText(content) || hasSocialEmbed(content) || hasSourceMeta(content)) {
    reasons.push("Texto residual de redes sociales, fechas o botones dentro del contenido.");
  }
  if (hasForbiddenPublicationText(excerpt)) reasons.push("La entradilla contiene texto residual de otro medio.");
  if (hasUnbalancedQuotes(content)) reasons.push("Comillas claramente incompletas en el contenido.");
  if (input.newsroom) {
    const words = content.split(/\s+/).filter(Boolean).length;
    if (words < NEWSROOM_MIN_WORDS || paragraphs.length < NEWSROOM_MIN_PARAGRAPHS)
      reasons.push(
        `La nota tiene ${words} ${words === 1 ? "palabra" : "palabras"} y ${paragraphs.length} ${paragraphs.length === 1 ? "párrafo" : "párrafos"}; el mínimo es ${NEWSROOM_MIN_WORDS} palabras y ${NEWSROOM_MIN_PARAGRAPHS} párrafos.`,
      );
  } else if (paragraphs.length < 3 || content.length < 400) reasons.push("Contenido insuficiente tras la limpieza (mínimo tres párrafos).");
  if (isTruncatedExcerpt(excerpt)) reasons.push("La entradilla está cortada a mitad de palabra o de frase.");
  // Residuos del sitio de origen, firmas ajenas y frases cortadas.
  if (hasNavigationResidue(`${input.title}\n${excerpt}\n${content}`)) {
    reasons.push("Residuos de navegación o botones del medio original dentro del texto.");
  }
  if (hasBylineSignature(content)) reasons.push("Firma o autor del medio original dentro del cuerpo.");
  if (isBrokenExcerpt(excerpt)) reasons.push("La entradilla está incompleta o sin verbo.");
  if (endsAbruptly(content)) {
    const tail = normalizeForValidation(content).trim().split(/\s+/).slice(-6).join(" ");
    reasons.push(`El contenido termina en una frase cortada («…${tail}»): termina el último párrafo con una frase completa.`);
  }
  if (endsAbruptly(headline.title || input.title)) reasons.push("El titular termina en una frase cortada.");
  if (hasIncompleteTemporalFragment(`${input.title}\n${excerpt}\n${content}`)) {
    reasons.push("Fragmento temporal incompleto: falta fecha, sustantivo o complemento.");
  }
  if (input.articleType === "cronica") {
    const completeEvent =
      /\b(venci[oó]|gan[oó]|derrot[oó]|empat[oó]|se impuso|termin[oó]|finaliz[oó]|marcador|resultado)\b/i.test(content);
    const eventDevelopment =
      /\b(primer tiempo|segundo tiempo|minuto|gol|set|cuarto|vuelta|podio|largada|tiempo extra)\b/i.test(content);
    if (!completeEvent || !eventDevelopment) {
      reasons.push("Crónica requiere un evento ya celebrado, resultado y momentos relevantes.");
    }
  }
  if (hasAgencyResidue(`${excerpt}\n${content}`)) {
    reasons.push("Crédito de agencia suelto (IMAGO, GETTY, EFE…) dentro del texto.");
  }
  if (overlap(contentTokens(excerpt), contentTokens(headline.title || input.title)) >= 0.9) {
    reasons.push("La entradilla repite el titular sin aportar información.");
  }
  for (const reason of (input.editorialMode === "rss"
    ? rssOriginalityReasons(content, input.sourceText ?? "")
    : sourceCopyReasons(`${excerpt}\n\n${content}`, input.sourceText))) {
    reasons.push(reason);
  }
  if (input.category) {
    // La duda del clasificador es ADVERTENCIA, no bloqueo. Sólo se bloquea
    // cuando el texto trata realmente dos deportes distintos sin predominio,
    // o cuando hay un deporte dominante claro distinto de la categoría guardada.
    const body = `${input.title} ${excerpt} ${content.slice(0, 1600)}`;
    if (hasMixedSports(body)) {
      reasons.push("Mezcla varios deportes sin un tema predominante claro.");
    } else {
      const dominant = detectSportCategory(body);
      // Más deportes es el destino de lo dudoso: admite cualquier deporte.
      if (dominant && dominant !== input.category && input.category !== "otros-deportes") {
        reasons.push(`El contenido es de ${dominant} y la categoría guardada es ${input.category}.`);
      }
    }
  }

  // Fuente original obligatoria: sin URL válida (y nunca bing.com) no se publica.
  if (input.sourceUrl !== undefined || input.source !== undefined) {
    if (!isValidSourceUrl(input.sourceUrl)) {
      reasons.push("Falta la URL de la fuente original válida (bing.com no se acepta como fuente).");
    }
    if (/bing\.com/i.test(String(input.source ?? ""))) {
      reasons.push("bing.com no se acepta como fuente periodística.");
    }
  }

  if (input.automatic) {
    if (EXCLUDED_TOPIC.test(`${input.title} ${excerpt}`)) {
      reasons.push("Tema excluido (Liga de Expansión MX).");
    }
    // REGLA ÚNICA de entradilla: excerptProblem() (90–260, oración completa).
    {
      const problem = excerptProblem(excerpt);
      if (problem) reasons.push(`La entradilla no es válida: ${problem}.`);
    }
    if (
      normalizedTitleKey(headline.title || input.title) === normalizedTitleKey(excerpt)
    ) {
      reasons.push("El titular y la entradilla son idénticos.");
    }
  }

  const languageReason = publicationLanguageReason(headline.title || input.title, excerpt, content);
  if (languageReason) reasons.push(languageReason);

  return {
    ok: reasons.length === 0,
    reasons,
    headline,
    clean: { title: headline.title || cleanEditorialField(input.title), excerpt, content },
  };
}
