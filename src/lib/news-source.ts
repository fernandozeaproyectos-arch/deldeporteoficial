// ─────────────────────────────────────────────────────────────────────────────
// RESOLUCIÓN DE LA FUENTE ORIGINAL + FILTRO DETERMINISTA PREVIO A LA IA.
//
// Este módulo no llama a ninguna IA ni a la API deportiva. Resuelve la URL real
// del medio cuando el candidato llega a través de un buscador o agregador,
// normaliza la URL canónica para deduplicar, corrige la categoría con reglas
// deterministas y decide si un candidato merece gastar una llamada de IA.
// ─────────────────────────────────────────────────────────────────────────────

import { excludedTopicReason, unsupportedCategoryReason } from "./editorial-context";
import {
  detectSportCategory,
  endsAbruptly,
  isBrokenExcerpt,
  hasIncompleteTemporalFragment,
  isValidSourceUrl,
  looksEnglish,
  normalizedTitleKey,
  EXCLUDED_TOPIC,
  excerptProblem,
} from "./content-quality";

/** Buscadores y agregadores: nunca son fuente original. */
export const AGGREGATOR_HOSTS =
  /(^|\.)(bing\.com|google\.com|news\.google\.com|google\.[a-z.]+|duckduckgo\.com|search\.yahoo\.com|news\.yahoo\.com|msn\.com|flipboard\.com|t\.co|news\.url\.google\.com|feedproxy\.google\.com|yandex\.[a-z.]+|ecosia\.org|startpage\.com)$/i;

/** Fuentes oficiales prioritarias integradas en la captación. */
export const OFFICIAL_PRIORITY_HOSTS = [
  "clubamerica.com.mx",
  "chivasdecorazon.com.mx",
  "ligamx.net",
  "realmadrid.com",
  "fcbarcelona.com",
  "uefa.com",
];

/** Consultas de captación dirigidas a esas fuentes oficiales. */
export const OFFICIAL_PRIORITY_QUERIES = [
  "site:clubamerica.com.mx noticias",
  "site:chivasdecorazon.com.mx noticias",
  "site:ligamx.net noticias",
  "site:realmadrid.com noticias",
  "site:fcbarcelona.com noticias",
  "site:uefa.com noticias",
];

const MEDIA_NAMES: Record<string, string> = {
  "clubamerica.com.mx": "Club América",
  "chivasdecorazon.com.mx": "Chivas",
  "ligamx.net": "Liga MX",
  "realmadrid.com": "Real Madrid",
  "fcbarcelona.com": "FC Barcelona",
  "uefa.com": "UEFA",
  "tudn.com": "TUDN",
  "marca.com": "Marca",
  "as.com": "AS",
  "espn.com": "ESPN",
  "record.com.mx": "Récord",
  "mediotiempo.com": "Mediotiempo",
  "mundodeportivo.com": "Mundo Deportivo",
  "sport.es": "Sport",
  "reuters.com": "Reuters",
};

export function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return "";
  }
}

export function isAggregatorUrl(url: string): boolean {
  const host = hostOf(url);
  if (!host) return false;
  if (AGGREGATOR_HOSTS.test(host)) return true;
  return /^(news|r|l|out|redirect)\./.test(host) && AGGREGATOR_HOSTS.test(host.split(".").slice(1).join("."));
}

export function mediaNameOf(url: string, fallback?: string | null): string {
  const host = hostOf(url);
  if (!host) return String(fallback ?? "").trim();
  if (MEDIA_NAMES[host]) return MEDIA_NAMES[host]!;
  const base = host.split(".")[0] ?? host;
  return base.length <= 4 ? base.toUpperCase() : base.charAt(0).toUpperCase() + base.slice(1);
}

export function isOfficialPriorityUrl(url: string): boolean {
  const host = hostOf(url);
  return OFFICIAL_PRIORITY_HOSTS.some((h) => host === h || host.endsWith(`.${h}`));
}

const TRACKING_PARAM = /^(utm_|fbclid|gclid|igshid|mc_cid|mc_eid|ref|ref_src|cmpid|xtor|at_medium|at_campaign)/i;

/** URL canónica normalizada: sirve para deduplicar sin falsos negativos. */
export function normalizeCanonical(url: string): string {
  try {
    const u = new URL(url);
    u.hash = "";
    u.protocol = "https:";
    u.hostname = u.hostname.replace(/^www\./, "").toLowerCase();
    for (const key of [...u.searchParams.keys()]) {
      if (TRACKING_PARAM.test(key)) u.searchParams.delete(key);
    }
    let path = u.pathname.replace(/\/+$/, "");
    if (path === "") path = "/";
    u.pathname = path;
    const qs = u.searchParams.toString();
    return `${u.protocol}//${u.hostname}${u.pathname}${qs ? `?${qs}` : ""}`;
  } catch {
    return String(url ?? "").trim();
  }
}

function decodeBase64Url(raw: string): string | null {
  try {
    const body = raw.replace(/^a1/, "").replace(/-/g, "+").replace(/_/g, "/");
    const pad = body + "=".repeat((4 - (body.length % 4)) % 4);
    const text = typeof atob === "function" ? atob(pad) : Buffer.from(pad, "base64").toString("utf8");
    return /^https?:\/\//i.test(text) ? text : null;
  } catch {
    return null;
  }
}

/** Extrae la URL original embebida en un enlace de buscador o redirección. */
export function extractEmbeddedUrl(url: string): string | null {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return null;
  }
  for (const key of ["url", "u", "q", "target", "redirect", "to", "link"]) {
    const value = parsed.searchParams.get(key);
    if (!value) continue;
    if (/^https?:\/\//i.test(value)) return value;
    const decoded = decodeBase64Url(value);
    if (decoded) return decoded;
  }
  // Rutas tipo /url/https://medio.com/nota
  const inline = parsed.pathname.match(/\/(https?:\/\/.+)$/);
  if (inline?.[1]) {
    try {
      return decodeURIComponent(inline[1]);
    } catch {
      return inline[1];
    }
  }
  return null;
}

export interface ResolvedSource {
  ok: boolean;
  /** URL final del medio (vacía si no se pudo resolver). */
  url: string;
  canonical: string;
  domain: string;
  mediaName: string;
  official: boolean;
  publishedAt: string | null;
  reason?: string;
}

export interface ResolveOptions {
  publishedAt?: string | null;
  sourceName?: string | null;
  /** Inyectable en pruebas: nunca se usa red en los tests. */
  fetchImpl?: typeof fetch | null;
}

function finish(url: string, opts: ResolveOptions): ResolvedSource {
  return {
    ok: true,
    url,
    canonical: normalizeCanonical(url),
    domain: hostOf(url),
    mediaName: mediaNameOf(url, opts.sourceName),
    official: isOfficialPriorityUrl(url),
    publishedAt: opts.publishedAt ?? null,
  };
}

function fail(reason: string, opts: ResolveOptions): ResolvedSource {
  return {
    ok: false,
    url: "",
    canonical: "",
    domain: "",
    mediaName: String(opts.sourceName ?? "").trim(),
    official: false,
    publishedAt: opts.publishedAt ?? null,
    reason,
  };
}

/**
 * Resuelve la fuente original de un candidato. Como máximo UNA redirección,
 * sin reintentos. Nunca deduce la fuente por el dominio de la imagen.
 */
export async function resolveOriginalSourceUrl(
  rawUrl: string | null | undefined,
  opts: ResolveOptions = {},
): Promise<ResolvedSource> {
  const input = String(rawUrl ?? "").trim();
  if (!input || !/^https?:\/\//i.test(input)) return fail("sin URL de fuente", opts);

  if (!isAggregatorUrl(input)) {
    if (!isValidSourceUrl(input)) return fail("URL de fuente no verificable", opts);
    return finish(input, opts);
  }

  // 1) URL embebida en los parámetros del agregador (sin red).
  const embedded = extractEmbeddedUrl(input);
  if (embedded && !isAggregatorUrl(embedded) && isValidSourceUrl(embedded)) {
    return finish(embedded, opts);
  }

  // 2) Una sola redirección segura, sin reintentos.
  const doFetch = opts.fetchImpl ?? (typeof fetch === "function" ? fetch : null);
  if (doFetch) {
    try {
      const res = await doFetch(input, { method: "GET", redirect: "manual" as RequestRedirect });
      const location = res.headers.get("location") ?? "";
      const target = location && /^https?:\/\//i.test(location) ? location : "";
      if (target && !isAggregatorUrl(target) && isValidSourceUrl(target)) return finish(target, opts);
    } catch {
      /* sin reintentos */
    }
  }

  return fail("agregador sin fuente original resoluble", opts);
}

// ── Categoría determinista ──────────────────────────────────────────────────

/** Señales fuertes por categoría (equipos, torneos y protagonistas). */
const STRONG_CATEGORY: Array<{ category: string; rx: RegExp }> = [
  {
    category: "futbol",
    rx: /\b(sevilla|barcelona|barça|barca|real madrid|atl[eé]tico|laliga|la liga|club am[eé]rica|am[eé]rica|chivas|guadalajara|liga mx|hormiga gonz[aá]lez|mateo ch[aá]vez|efra[ií]n ju[aá]rez|champions|uefa|premier league|bundesliga|serie a|ligue 1|mundial|selecci[oó]n|futbol|f[uú]tbol)\b/i,
  },
  { category: "nba", rx: /\b(nba|lakers|celtics|warriors|baloncesto|b[aá]squet|basquetbol)\b/i },
  { category: "nfl", rx: /\b(nfl|super bowl|quarterback|touchdown|chiefs|packers|patriots)\b/i },
  { category: "formula-1", rx: /\b(f[oó]rmula 1|\bf1\b|gran premio|verstappen|ferrari|mclaren|escuder[ií]a)\b/i },
  { category: "tenis", rx: /\b(tenis|atp|wta|wimbledon|roland garros|us open|alcaraz|djokovic|zverev)\b/i },
  { category: "motogp", rx: /\b(motogp|moto gp|bagnaia|m[aá]rquez|ducati|motociclismo)\b/i },
];

export interface CategoryDecision {
  category: string | null;
  /** true cuando la corrección es de alta confianza y puede aplicarse sin IA. */
  confident: boolean;
}

/**
 * Corrige la categoría con reglas deterministas. Si dos deportes compiten por
 * el mismo texto, la decisión es ambigua y el candidato queda en revisión.
 */
export function normalizeCategory(text: string, declared?: string | null): CategoryDecision {
  const hits = STRONG_CATEGORY.filter((c) => c.rx.test(text));
  if (hits.length === 1) return { category: hits[0]!.category, confident: true };
  if (hits.length > 1) {
    // El primer bloque del texto (titular) manda cuando hay más de una señal.
    const head = text.slice(0, 160);
    const headHits = hits.filter((c) => c.rx.test(head));
    if (headHits.length === 1) return { category: headHits[0]!.category, confident: true };
    return { category: declared ?? null, confident: false };
  }
  const detected = detectSportCategory(text);
  if (detected) return { category: detected, confident: detected === declared };
  return { category: declared ?? null, confident: false };
}

// ── Filtro determinista previo a la IA ──────────────────────────────────────

const DATELINE_RX = /^\s*([A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ.'-]*(?:\s+[A-ZÁÉÍÓÚÑ][\wÁÉÍÓÚÑáéíóúñ.'-]*){0,2})\s*[.,]?\s*[-–—]{1,2}\s/;
const TRUNCATION_RX = /(\.\.\.|…)\s*$/;
const FRIENDLY_RX = /\b(amistoso|amistosos|partido de preparaci[oó]n|pretemporada)\b/i;
const YOUTH_RX = /\b(sub-?\s?(?:15|17|19|20|21|23)|fuerzas b[aá]sicas|juvenil|juveniles|cantera)\b/i;

export interface CandidateInput {
  title: string;
  description?: string | null;
  link?: string | null;
  sourceName?: string | null;
  publishedAt?: string | null;
  declaredCategory?: string | null;
  bodyText?: string | null;
}

export interface CandidateEvaluation {
  eligible: boolean;
  /** Bloqueos GRAVES: el candidato no llega a la IA. */
  reasons: string[];
  /** Defectos menores, corregibles o de revisión posterior. */
  warnings: string[];
  resolvedSource: ResolvedSource;
  normalizedCategory: string | null;
  priorityScore: number;
  /** "exact" cuando la fuente declaró fecha; "estimated" si se infirió. */
  sourceDateConfidence: "exact" | "estimated" | null;
  /** Clave de deduplicación por título normalizado. */
  titleKey: string;
}

export interface EvaluateOptions extends ResolveOptions {
  /** Canónicas ya vistas (publicadas o en cola). */
  knownCanonicals?: Set<string>;
  /** Títulos normalizados ya vistos. */
  knownTitleKeys?: Set<string>;
  /** Puntuación editorial ya calculada (no se recalcula aquí). */
  priorityScore?: number;
  /** Antigüedad máxima aceptada de la fuente, en horas. */
  maxAgeHours?: number;
  /** Medio configurado como confiable: admite fecha estimada. */
  trustedSource?: boolean;
  /** Primera vez que se vio el candidato (ms). Admite fecha estimada. */
  firstSeenAt?: number;
  now?: number;
}

const SPORT_SIGNAL =
  /\b(f[uú]tbol|futbol|gol(es)?|partido|liga|torneo|equipo|club|jugador|entrenador|t[eé]cnico|fichaje|lesi[oó]n|jornada|copa|mundial|nba|nfl|mlb|tenis|atp|wta|motogp|f[oó]rmula|gran premio|carrera|marcador|selecci[oó]n|campeonato|temporada|baloncesto|b[eé]isbol|box(eo)?|ciclismo|atletismo)\b/i;

/**
 * Orden estricto: fuente → fecha → temas excluidos → categoría → titular y
 * entradilla → duplicados → prioridad. Todo determinista, sin IA.
 *
 * Sólo bloquean las causas GRAVES (fuente inexistente o irresoluble, duplicado
 * real, tema excluido, ausencia total de hechos, contenido ajeno al deporte).
 * Lo demás viaja en `warnings` para repararse o revisarse después.
 */
export async function evaluateCandidate(
  input: CandidateInput,
  opts: EvaluateOptions = {},
): Promise<CandidateEvaluation> {
  const reasons: string[] = [];
  const warnings: string[] = [];
  const title = String(input.title ?? "").trim();
  const description = String(input.description ?? "").trim();
  const text = `${title} ${description} ${String(input.bodyText ?? "").slice(0, 1200)}`;

  // 1. Fuente original (BLOQUEO).
  const resolved = await resolveOriginalSourceUrl(input.link, {
    publishedAt: input.publishedAt,
    sourceName: input.sourceName,
    fetchImpl: opts.fetchImpl,
  });
  if (!resolved.ok) reasons.push(resolved.reason ?? "fuente no resoluble");

  // 2. Fecha y vigencia.
  const now = opts.now ?? Date.now();
  const ts = input.publishedAt ? Date.parse(input.publishedAt) : NaN;
  let sourceDateConfidence: "exact" | "estimated" | null = null;
  if (Number.isFinite(ts)) {
    sourceDateConfidence = "exact";
    if (opts.maxAgeHours && (now - ts) / 3_600_000 > opts.maxAgeHours) {
      reasons.push("fuente fuera de la ventana de vigencia");
    }
  } else {
    // Fuente oficial o medio confiable descubierto en las últimas 2 horas:
    // se acepta con fecha estimada en lugar de bloquear.
    const freshDiscovery =
      opts.firstSeenAt === undefined || (now - opts.firstSeenAt) / 3_600_000 <= 2;
    if ((resolved.official || opts.trustedSource) && resolved.ok && freshDiscovery) {
      sourceDateConfidence = "estimated";
      warnings.push("fecha de la fuente estimada por descubrimiento reciente");
    } else {
      reasons.push("missing_source_date");
    }
  }

  // 3. Temas excluidos (BLOQUEO).
  // Se evalúa ANTES de categoría y prioridad: un excluido nunca es prioritario.
  const excluded = excludedTopicReason(text) ?? (EXCLUDED_TOPIC.test(text) ? "tema excluido (fútbol femenil)" : null)
    ?? (YOUTH_RX.test(text) ? "tema excluido (juveniles)" : null);
  if (excluded) reasons.push(excluded);
  // Baloncesto internacional (Euroliga, ACB): ni fútbol ni NBA.
  const unsupported = excluded ? null : unsupportedCategoryReason(text);
  if (unsupported) reasons.push(unsupported);

  // 4. Categoría: corregible sin IA; sólo bloquea si el texto no es deportivo.
  const decision = normalizeCategory(text, input.declaredCategory ?? null);
  if (!decision.category) {
    if (SPORT_SIGNAL.test(text)) warnings.push("categoría por confirmar");
    else reasons.push("contenido ajeno al deporte");
  } else if (!decision.confident && decision.category !== input.declaredCategory) {
    warnings.push(`categoría corregida a ${decision.category}`);
  }

  // 5. Titular y entradilla: defectos reparables, no bloqueos.
  if (title.length < 20) reasons.push("titular inexistente o fragmentado");
  else if (title.length < 40 || title.length > 120) warnings.push("titular fuera del rango ideal");
  if (looksEnglish(title)) reasons.push("titular en inglés");
  if (endsAbruptly(title) || TRUNCATION_RX.test(title)) warnings.push("titular truncado: se repara");
  if (hasIncompleteTemporalFragment(title) || hasIncompleteTemporalFragment(description)) {
    warnings.push("fragmento temporal incompleto");
  }
  if (description && (isBrokenExcerpt(description) || TRUNCATION_RX.test(description))) {
    warnings.push("entradilla de origen incompleta: se reescribe");
  }
  if (DATELINE_RX.test(title) || DATELINE_RX.test(description)) {
    warnings.push("comienza con ciudad o firma: se limpia");
  }
  const material = `${description} ${String(input.bodyText ?? "")}`.trim();
  // El cuerpo completo se extrae y valida después; aquí sólo se bloquea si el
  // resumen del feed está prácticamente vacío y no hay cuerpo entregado.
  const minMaterial = input.bodyText ? 120 : 30;
  if (material.length < minMaterial) reasons.push("contenido insuficiente para redactar una nota original");
  else if (material.length < 120) warnings.push("resumen corto: se usa el cuerpo de la fuente");

  // 6. Duplicados reales (BLOQUEO).
  const titleKey = normalizedTitleKey(title);
  if (resolved.ok && opts.knownCanonicals?.has(resolved.canonical)) reasons.push("duplicado por URL canónica");
  if (opts.knownTitleKeys?.has(titleKey)) reasons.push("duplicado por título");

  // 7. Prioridad editorial (calculada fuera; las oficiales suman).
  const priorityScore = (opts.priorityScore ?? 0) + (resolved.official ? 30 : 0);

  return {
    eligible: reasons.length === 0,
    reasons,
    warnings,
    resolvedSource: resolved,
    normalizedCategory: decision.category,
    priorityScore,
    sourceDateConfidence,
    titleKey,
  };
}

// ── Bitácora: destino de cada candidato ─────────────────────────────────────

export type CandidateOutcome =
  | "rejected_pre_ai"
  | "sent_to_ai"
  | "published"
  | "pending_post_ai"
  | "rejected_post_ai"
  | "parse_error"
  | "duplicate"
  | "skipped_daily_cap"
  | "skipped_reserved_call";

export interface CandidateTrace {
  title: string;
  outcome: CandidateOutcome;
  reasons: string[];
  source?: string;
}

export class CandidateLedger {
  readonly entries: CandidateTrace[] = [];

  record(title: string, outcome: CandidateOutcome, reasons: string[] = [], source?: string) {
    this.entries.push({ title: title.slice(0, 90), outcome, reasons, source });
  }

  find(title: string): CandidateTrace | undefined {
    return this.entries.find((e) => e.title === title.slice(0, 90));
  }

  /** Reclasifica un candidato ya registrado (p. ej. de sent_to_ai a published). */
  update(title: string, outcome: CandidateOutcome, reasons: string[] = []) {
    const key = title.slice(0, 90);
    const entry = this.entries.find((e) => e.title === key);
    if (entry) {
      entry.outcome = outcome;
      entry.reasons = reasons;
    } else {
      this.record(title, outcome, reasons);
    }
  }

  counts(): Record<CandidateOutcome, number> {
    const base: Record<CandidateOutcome, number> = {
      rejected_pre_ai: 0,
      sent_to_ai: 0,
      published: 0,
      pending_post_ai: 0,
      rejected_post_ai: 0,
      parse_error: 0,
      duplicate: 0,
      skipped_daily_cap: 0,
      skipped_reserved_call: 0,
    };
    for (const e of this.entries) base[e.outcome] += 1;
    return base;
  }

  /** Resumen serializable para la columna `detail` de la bitácora. */
  summary(extra: Record<string, unknown> = {}): string {
    return JSON.stringify({ counts: this.counts(), candidates: this.entries, ...extra }).slice(0, 20000);
  }
}

// ── Reserva de llamadas de IA ───────────────────────────────────────────────

export const AI_CALLS_PER_DAY = 8;
/** Las dos últimas llamadas del día quedan reservadas a temas prioritarios. */
export const AI_CALLS_GENERAL = 6;

/**
 * ¿Se puede usar la siguiente llamada del día con este lote?
 * Llamadas 1–6: cualquier candidato válido. Llamadas 7–8: sólo prioritarios.
 */
export function canUseAiCall(callsUsedToday: number, batchHasPriority: boolean): {
  allowed: boolean;
  reason?: CandidateOutcome;
} {
  if (callsUsedToday >= AI_CALLS_PER_DAY) return { allowed: false, reason: "skipped_daily_cap" };
  if (callsUsedToday >= AI_CALLS_GENERAL && !batchHasPriority) {
    return { allowed: false, reason: "skipped_reserved_call" };
  }
  return { allowed: true };
}

// ── Validación posterior a la IA (por elemento) ─────────────────────────────

export interface AiDraftLike {
  title: string;
  excerpt: string;
  content: string;
}

/**
 * Comprueba un único resultado de IA; nunca descarta el lote completo.
 * Sólo devuelve BLOQUEOS: la extensión imperfecta del titular o una entradilla
 * dentro del rango permitido no impiden publicar.
 */
export function validateAiDraft(
  draft: Partial<AiDraftLike> | null | undefined,
  ctx: { declaredCategory?: string | null; sourceText?: string | null } = {},
): string[] {
  const reasons: string[] = [];
  if (!draft || typeof draft.title !== "string" || typeof draft.excerpt !== "string" || typeof draft.content !== "string") {
    return ["respuesta de IA malformada"];
  }
  const title = draft.title.trim();
  const excerpt = draft.excerpt.trim();
  const content = draft.content.trim();

  if (title.length < 40 || title.length > 120) reasons.push("titular fuera del rango permitido (40–120)");
  if (looksEnglish(title) || isEnglishHeadline(title)) reasons.push("titular generado en inglés");
  if (endsAbruptly(title) || TRUNCATION_RX.test(title)) reasons.push("titular truncado");
  // Validador ÚNICO de la entradilla (misma función que la ruta de publicación).
  {
    const problem = excerptProblem(excerpt);
    if (problem) reasons.push(problem);
  }
  if (hasIncompleteTemporalFragment(`${title} ${excerpt} ${content}`)) {
    reasons.push("expresión temporal incompleta o engañosa");
  }
  const decision = normalizeCategory(`${title} ${excerpt} ${content.slice(0, 1200)}`, ctx.declaredCategory ?? null);
  if (decision.category && ctx.declaredCategory && decision.confident && decision.category !== ctx.declaredCategory) {
    reasons.push(`categoría incoherente (${decision.category})`);
  }
  if (ctx.sourceText && sharesLongPhrase(content, ctx.sourceText)) {
    reasons.push("copia una frase de más de 12 palabras de la fuente");
  }
  return reasons;
}

/** Titular claramente en inglés: sin marcadores del español y con los suyos. */
export function isEnglishHeadline(title: string): boolean {
  const t = ` ${title.toLowerCase()} `;
  const spanish = /[áéíóúñ¿¡]|\b(el|la|los|las|un|una|de|del|en|con|por|para|tras|que|se|su|sus|y|al)\b/;
  if (spanish.test(t)) return false;
  const english = /\b(the|of|in|on|at|with|and|to|for|after|defeats?|wins?|beats?|sets?|straight|against|from)\b/g;
  return (t.match(english) ?? []).length >= 2;
}

function wordsOf(text: string): string[] {
  return String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

/** ¿Comparten una secuencia literal de más de seis palabras? */
export function sharesSixWords(a: string, b: string): boolean {
  const wa = wordsOf(a);
  const wb = wordsOf(b);
  if (wa.length < 7 || wb.length < 7) return false;
  const grams = new Set<string>();
  for (let i = 0; i + 7 <= wb.length; i += 1) grams.add(wb.slice(i, i + 7).join(" "));
  for (let i = 0; i + 7 <= wa.length; i += 1) {
    if (grams.has(wa.slice(i, i + 7).join(" "))) return true;
  }
  return false;
}

// ── Originalidad razonable ──────────────────────────────────────────────────
// En una nota deportiva coinciden inevitablemente nombres, equipos, torneos,
// marcadores y cifras. Sólo bloquea una frase literal larga con suficientes
// palabras comunes, no las coincidencias factuales normales.

const PHRASE_WORDS = 13;

interface Tok {
  norm: string;
  /** Palabra común: no es nombre propio, cifra ni denominación oficial. */
  common: boolean;
}

function tokensOf(text: string): Tok[] {
  return String(text ?? "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => ({
      norm: w.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, ""),
      common: !/^\p{Lu}/u.test(w) && !/\d/.test(w),
    }));
}

/**
 * ¿Reproduce una frase literal de más de 12 palabras consecutivas, excluidos
 * nombres propios, denominaciones oficiales, marcadores y cifras?
 */
export function sharesLongPhrase(a: string, b: string): boolean {
  const ta = tokensOf(a);
  const tb = tokensOf(b);
  if (ta.length < PHRASE_WORDS || tb.length < PHRASE_WORDS) return false;
  const grams = new Set<string>();
  for (let i = 0; i + PHRASE_WORDS <= tb.length; i += 1) {
    grams.add(tb.slice(i, i + PHRASE_WORDS).map((t) => t.norm).join(" "));
  }
  for (let i = 0; i + PHRASE_WORDS <= ta.length; i += 1) {
    const window = ta.slice(i, i + PHRASE_WORDS);
    // Al menos siete palabras comunes: si casi todo son nombres y cifras,
    // la coincidencia es factual y no una copia.
    if (window.filter((t) => t.common).length < 7) continue;
    if (grams.has(window.map((t) => t.norm).join(" "))) return true;
  }
  return false;
}

/**
 * Reparación local: elimina hasta dos oraciones que reproducen literalmente a
 * la fuente. Si hay más, la copia es sustancial y la nota queda en revisión.
 */
export function reduceCopiedSentences(
  content: string,
  sourceText: string,
): { content: string; removed: number; substantial: boolean } {
  const paragraphs = String(content ?? "").split(/\n\n+/);
  let removed = 0;
  const out = paragraphs.map((p) => {
    const sentences = p.split(/(?<=[.!?])\s+/).filter(Boolean);
    const kept = sentences.filter((s) => {
      if (s.split(/\s+/).length < PHRASE_WORDS) return true;
      if (!sharesLongPhrase(s, sourceText)) return true;
      removed += 1;
      return false;
    });
    return kept.join(" ").trim();
  });
  if (removed === 0) return { content, removed: 0, substantial: false };
  if (removed > 2) return { content, removed, substantial: true };
  const cleaned = out.filter((p) => p.trim().length > 0).join("\n\n");
  return { content: cleaned, removed, substantial: false };
}
