import { isEditorialPermissionError } from "@/lib/rss-run-diagnostics";
import {reviewSignals} from "@/lib/editorial-review";
import { finishRun, reconcileRuns } from "@/lib/rss-log.server";
import { restoreCoverDeferredArticles } from "@/lib/cover-visibility-repair.server";
import { loadCoverRegistry, hydrateCoverFingerprints } from "@/lib/cover-registry.server";
import { repairPublishedCovers } from "@/lib/cover-repair.server";
import { repairFootballCategories } from "@/lib/category-repair.server";
import { announceNewArticles } from "@/lib/indexnow.server";
import { confirmFootball } from "@/lib/sport-category";
import type { ImageCandidate } from "@/lib/cover-image";
import { appendArticleVideos, type ArticleVideo } from "@/lib/article-video";
import { articleDetailProblems } from "@/lib/article-details";
import { rssCycleWindow, needsRssSearchFallback, runRssMaintenance } from "@/lib/rss-cycle-budget";
import { withRssCycleLease } from "@/lib/rss-cycle-lease.server";
import { bothFixtureTeamsMentioned } from "@/lib/rss-fixture-context";
import { rssReviewDisposition } from "@/lib/rss-review-state";
import { rssStructureReason, rssBlockingReasons } from "@/lib/rss-publication";
import { newsImpact, impactVerificationReason } from "@/lib/news-impact";
import { coverageAgenda, agendaMatch, type CoverageTask } from "@/lib/editorial-agenda";
import { createFileRoute } from "@tanstack/react-router";
import { authorizedRssRequest } from "@/lib/rss-cycle-auth.server";
import type { supabaseAdmin as AdminClient } from "@/integrations/supabase/client.server";
let supabaseAdmin: typeof AdminClient;
import {
  fetchRealNewsItems,
  sanitizeArticleImageUrl,
  isSearchEngineHost,
  type RealNewsItem,
} from "@/lib/news-images.server";
import { fetchAndSummarize } from "@/lib/article-extractor.server";
// REDACCIÓN SIN IA: las notas se construyen localmente con los hechos reales
// extraídos de cada fuente (mismo enfoque que Sinergia). Ya no se llama a la IA.
interface BatchItem {
  id: string;
  title: string;
  description: string;
  sourceName: string;
  paragraphs: string[];
  kind: string;
  publishedAt?: string;
  eventState?: string;
  eventAt?: string | null;
  format?: string | null;
}
import { checkTemporal } from "@/lib/news-temporal.server";
import {
  editorialScore,
  ageHoursOf,
  isBreakingEligible,
  isUrgentHeadline,
  clasicoWindow,
  isClasicoTopic,
  mentionsClasicoClub,
  isScoreOnlyAngle,
  type EditorialScore,
} from "@/lib/news-priority";
import {
  evaluateCandidate,
  validateNewsDraft,
  normalizeCategory,
  CandidateLedger,
  OFFICIAL_PRIORITY_QUERIES,
  normalizeCanonical,
  isOfficialPriorityUrl,
} from "@/lib/news-source";
import { normalizeGeneratedDraft } from "@/lib/draft-normalizer";
import { rankEditorialTopic, editorialCategory, distributionBucket, EDITORIAL_DISTRIBUTION } from "@/lib/editorial-policy";
import { writeRssArticle } from "@/lib/rss-editorial-engine.server";
import { fetchAllOfficialSources, officialSourceStatus } from "@/lib/official-feeds.server";
import { isNonArticleUrl, DISABLED_FEEDS } from "@/lib/feed-registry";
import { recordUsable, resetSourceHealth, sourceHealthSnapshot, sourceHealthAlerts } from "@/lib/source-health";
import {
  validateArticleShape,
} from "@/lib/non-ai-news-writer.server";
import { verifyFacts, verificationTag, extraVerificationReason } from "@/lib/news-verification.server";
import { isPriorityContext, unsupportedCategoryReason, excludedTopicReason } from "@/lib/editorial-context";
import { resolveCover } from "@/lib/cover-image.server";
import {
  cleanEditorialField,
  decodeHtmlEntities,
  hasForbiddenPublicationText,
  reviewArticleQuality,
  issuesToText,
  polishHeadline,
  reviewPublication,
  EXCLUDED_TOPIC,
  normalizedTitleKey,
  isValidSourceUrl,
  looksEnglish,
  publicationLanguageReason,
  detectSportCategory,
} from "@/lib/content-quality";




// Spanish-language news queries per category. Bing News will return real
// articles, and we'll use the original headline + description + og:image to
// build a coherent post (image always matches the underlying real story).
const CATEGORY_QUERIES: Record<string, string[]> = {
  // Categorías activas de la rotación editorial.
  futbol: [
    "LaLiga noticias hoy",
    "Champions League resultados",
    "Premier League noticias",
    "fichajes futbol hoy",
    "Liga MX jornada resultados",
    "Serie A Italia noticias",
  ],
  "formula-1": [
    "Formula 1 noticias hoy",
    "Gran Premio F1 clasificacion",
    "Verstappen noticias F1",
    "escuderias Formula 1 novedades",
  ],
  nba: [
    "NBA noticias hoy",
    "NBA resultados jornada",
    "traspasos NBA rumores",
    "LeBron Curry Doncic noticias",
  ],
  tenis: [
    "tenis ATP noticias hoy",
    "WTA resultados torneo",
    "Alcaraz Sinner Djokovic noticias",
    "Grand Slam tenis novedades",
  ],
  nfl: [
    "NFL noticias hoy",
    "NFL resultados semana",
    "Super Bowl noticias",
    "quarterback NFL lesion",
  ],
  motogp: [
    "MotoGP noticias hoy",
    "MotoGP resultados carrera",
    "Marc Marquez MotoGP",
    "Ducati MotoGP novedades",
  ],
  historias: [
    "historia deportiva reportaje",
    "perfil deportista cronica",
    "leyendas del deporte historia",
  ],
};


function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

// Relevancia por categoría: evita mezclar temas entre secciones.
const CATEGORY_REGEX: Record<string, RegExp> = {
  futbol: /(f[uú]tbol|futbol|liga|laliga|premier|champions|uefa|serie\s*a|bundesliga|club|gol|fichaje|traspaso|entrenador|t[eé]cnico|equipo)/i,
  "formula-1": /(f[oó]rmula\s*1|\bf1\b|gran\s*premio|gp\b|piloto|escuder[ií]a|clasificaci[oó]n|verstappen|hamilton|ferrari|mclaren|red\s*bull|mercedes)/i,
  nba: /(nba|baloncesto|basquetbol|b[aá]squet|lakers|celtics|warriors|playoffs|triple|canasta)/i,
  tenis: /(tenis|tennis|atp|wta|grand\s*slam|roland\s*garros|wimbledon|us\s*open|australian\s*open|set\b|raqueta)/i,
  nfl: /(nfl|super\s*bowl|quarterback|touchdown|f[uú]tbol\s*americano|chiefs|patriots|packers|yardas)/i,
  motogp: /(motogp|moto\s*gp|motociclismo|m[aá]rquez|bagnaia|ducati|yamaha|honda\s*hrc|circuito)/i,
  historias: /.*/,
};

function isRelated(category: string, item: RealNewsItem): boolean {
  const rx = CATEGORY_REGEX[category];
  if (!rx) return true;
  return rx.test(`${item.title} ${item.description}`);
}

/** Nombre presentable del medio a partir del dominio ("tudn.com" → "TUDN"). */
const SOURCE_NAMES: Record<string, string> = {
  "tudn.com": "TUDN",
  "marca.com": "Marca",
  "as.com": "AS",
  "espn.com": "ESPN",
  "espndeportes.espn.com": "ESPN Deportes",
  "mundodeportivo.com": "Mundo Deportivo",
  "sport.es": "Sport",
  "record.com.mx": "Récord",
  "mediotiempo.com": "Mediotiempo",
  "elpais.com": "El País",
  "ole.com.ar": "Olé",
  "tycsports.com": "TyC Sports",
  "goal.com": "Goal",
  "bbc.com": "BBC",
  "reuters.com": "Reuters",
  "motorsport.com": "Motorsport",
  "nba.com": "NBA",
  "nfl.com": "NFL",
};

export function prettySourceName(raw?: string | null, link?: string | null): string {
  let host = String(raw ?? "").trim().toLowerCase();
  if (!host || /\s/.test(host)) {
    try {
      host = new URL(String(link ?? "")).hostname;
    } catch {
      return String(raw ?? "").trim();
    }
  }
  host = host.replace(/^www\./, "");
  if (SOURCE_NAMES[host]) return SOURCE_NAMES[host]!;
  const base = host.split(".")[0] ?? host;
  if (base.length <= 4) return base.toUpperCase();
  return base.charAt(0).toUpperCase() + base.slice(1);
}





// =====================================================================
// Reescritor SIN IA — usa el título y descripción REALES de ESPN/Bing y
// los expande con párrafos derivados del propio material. No consume
// créditos de Lovable AI.
// =====================================================================

function trimTo(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max);
  const lastSpace = slice.lastIndexOf(" ");
  return (lastSpace > 40 ? slice.slice(0, lastSpace) : slice).replace(/[.,;:!?-]+$/, "") + "…";
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¡¿])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

const STOP_WORDS = new Set([
  "ante", "cada", "como", "contra", "copa", "desde", "donde", "esta", "este",
  "fifa", "hacia", "hasta", "hoy", "liga", "mundial", "para", "partido",
  "porque", "sobre", "seleccion", "torneo", "tras", "world", "pero", "entre",
  "cuando", "mientras", "luego", "tambien", "muy", "mas", "menos", "todo",
  "todos", "todas", "fueron", "estaba", "estaban",
]);

function decodeEntities(raw: string): string {
  return decodeHtmlEntities(raw);
}


function cleanTitleSource(raw: string): string {
  return decodeEntities(raw)
    .replace(/\s*[|–—-]\s*(espn|reuters|ap|bbc|sky sports|marca|as|fifa|uefa)\b.*$/i, "")
    .replace(/\s+/g, " ")
    .trim();
}


function normalizeParagraph(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function stripFinalPunctuation(text: string): string {
  return text.replace(/[.!?…]+$/g, "").trim();
}

function lowerFirst(text: string): string {
  return text ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

function toSentence(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  return /[.!?…]$/.test(clean) ? clean : `${clean}.`;
}

function joinSentences(...parts: Array<string | undefined>): string {
  return parts.map((p) => toSentence(p ?? "")).filter(Boolean).join(" ");
}

function extractKeywords(...texts: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const text of texts) {
    const words = text
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .match(/[a-z0-9]{4,}/g) ?? [];
    for (const word of words) {
      if (STOP_WORDS.has(word) || seen.has(word)) continue;
      seen.add(word);
      out.push(word);
      if (out.length >= 6) return out;
    }
  }
  return out;
}

// Arma una nota propia SIN IA: toma hechos del titulo, descripcion y cuerpo
// real extraido, y los convierte en 5-6 parrafos redactados por la web.
const SOURCE_MENTION_CLEAN = /\b(en|seg[uú]n|de acuerdo (?:a|con)|para|como reporta|informa|public[oó]|reporta|escribi[oó]|cit[oó])\s+(espn|reuters|ap|afp|bbc|sky\s*sports|marca|as\b|mundo\s*deportivo|sport\b|the\s+athletic|the\s+guardian|nyt|new\s+york\s+times|ole\b|tyc\s*sports|fox\s*sports|tudn|el\s+pa[ií]s|el\s+universal|record\b|mediotiempo|goal\.com|fifa\.com|uefa\.com)\b[,.\s]*/gi;

function scrubSourceMentions(text: string): string {
  return text
    .replace(SOURCE_MENTION_CLEAN, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}






// Antigüedad máxima aceptada para una fuente. Nada de reciclar notas viejas:
// Sólo material original de las últimas 24 h; las cuotas no amplían la ventana.
const FRESH_HOURS_STRICT = 24;
// Ventana máxima: 24 h; no republicar material antiguo.
const FRESH_HOURS_MAX = 24;

function sourceAgeHours(item: RealNewsItem): number | null {
  if (!item.publishedAt) return null;
  const ts = Date.parse(item.publishedAt);
  if (!Number.isFinite(ts)) return null;
  return (Date.now() - ts) / 3_600_000;
}

function isFresh(item: RealNewsItem, maxHours: number): boolean {
  const age = sourceAgeHours(item);
  if (age === null) return false; // sin fecha verificable no se publica
  return age >= -2 && age <= maxHours;
}

// --- Prefiltro BARATO: se aplica ANTES de descargar y redactar la nota ---
const NAV_FRAGMENT =
  /(minuto a minuto|sigue en directo|siga las novedades|otras noticias|news finance sports|a post shared by|copiar url|preferir.{0,20}en google|agreg[aá].{0,20}medios)/i;

const MAX_CANDIDATES = 180;

const runStats = {
  candidates: 0,
  rejected: 0,
  duplicates: 0,
  published: 0,
  review: 0,
  priority: 0,
  /** Candidatos corregidos automáticamente (imagen, categoría, entradilla…). */
  repaired: 0,
  topPriority: null as string | null,
  failureKind: null as string | null,
  writePermissionError: null as string | null,
  reasons: [] as string[],
};

/** Destino exacto de cada candidato del ciclo (bitácora completa). */
let ledger = new CandidateLedger();

/** Borradores RSS redactados localmente, persistidos uno a uno. */
let draftRecords: Array<Record<string, unknown>> = [];
async function saveDraft(logId: string | undefined, rec: Record<string, unknown>) {
  const i = draftRecords.findIndex((d) => d.id === rec.id);
  if (i >= 0) draftRecords[i] = { ...draftRecords[i], ...rec, validated_at: new Date().toISOString() };
  else draftRecords.push({ ...rec, received_at: new Date().toISOString() });
  if (!logId) return;
  try {
    await supabaseAdmin.from("news_run_log").update({ drafts: draftRecords } as never).eq("id", logId).is("finished_at",null);
  } catch (e) {
    console.error("[generate-news] no se pudo guardar el borrador", e);
  }
}


/**
 * Motivo de descarte GRAVE, o null si el candidato puede generarse.
 * La falta de imagen ya no descarta: se publica con respaldo visual.
 */
function preflight(item: RealNewsItem): string | null {
  const text = `${item.title} ${item.description ?? ""}`;
  if (!item.link || !isValidSourceUrl(item.link) || isSearchEngineHost(item.link))
    return "sin URL de fuente original válida";
  if (EXCLUDED_TOPIC.test(text)) return "tema excluido (Liga de Expansión)";
  if (hasForbiddenPublicationText(text)) return "texto prohibido en la fuente";
  if (NAV_FRAGMENT.test(text)) return "fragmento de navegación o minuto a minuto";
  const languageReason = publicationLanguageReason(item.title, item.description ?? "", "");
  if (languageReason) return languageReason;
  return null;
}

/** Ventana de duplicado SEMÁNTICO: 24 h y mismo hecho central. */
const DUPLICATE_HOURS = 24;

async function isUniqueSource(item: RealNewsItem): Promise<boolean> {
  // Temáticas excluidas de la cobertura automática.
  if (EXCLUDED_TOPIC.test(`${item.title} ${item.description ?? ""}`)) return false;

  // Duplicado PERMANENTE: la misma URL canónica ya importada.
  if (item.link) {
    const canonical = normalizeCanonical(item.link);
    const { data: byUrl, error: existingError } = await supabaseAdmin
      .from("articles")
      .select("id, slug, status, author, updated_at, is_original, content_origin")
      .in("source_url", [item.link, canonical]);
    if (existingError) throw existingError;
    const disposition = rssReviewDisposition(byUrl ?? []);
    if (disposition.blocked) return false;
    if (disposition.review) {
      item.reviewId = disposition.review.id;
      item.reviewSlug = disposition.review.slug;
      item.reviewUpdatedAt = disposition.review.updated_at;
    }
  }

  // Duplicado SEMÁNTICO: mismo hecho central en las últimas 24 h. Mencionar de
  // nuevo a un club o jugador NO es un duplicado: previa, alineaciones,
  // resultado, declaraciones, lesiones o sanciones son noticias distintas.
  const key = normalizedTitleKey(item.title);
  const { data: recent, error: recentError } = await supabaseAdmin
    .from("articles")
    .select("title")
    .eq("status", "published")
    .gte("published_at", new Date(Date.now() - DUPLICATE_HOURS * 3600_000).toISOString())
    .limit(400);
  if (recentError) throw recentError;
  for (const row of recent ?? []) {
    const other = normalizedTitleKey(String(row.title ?? ""));
    if (!other || !key) continue;
    if (other === key) return false;
    if (sameCentralFact(key, other)) return false;
  }
  return true;
}

/** Ángulos distintos de una misma historia: no son el mismo hecho central. */
const ANGLE_RX =
  /\b(previa|alineaci|convocator|resultado|cr[oó]nica|goles|declarac|dijo|asegur|lesi[oó]n|baja|sanci[oó]n|expuls|castigo|reacci|an[aá]lisis|fichaje|renovaci|rueda de prensa|entrevista)/i;

/** ¿Dos títulos normalizados relatan exactamente el mismo hecho? */
export function sameCentralFact(a: string, b: string): boolean {
  const wa = a.split(/\s+/).filter((w) => w.length > 3);
  const wb = new Set(b.split(/\s+/).filter((w) => w.length > 3));
  if (wa.length < 4) return false;
  const shared = wa.filter((w) => wb.has(w)).length / wa.length;
  if (shared < 0.8) return false;
  // Con ángulos editoriales distintos se consideran noticias diferentes.
  const angleA = a.match(ANGLE_RX)?.[0]?.toLowerCase() ?? "";
  const angleB = b.match(ANGLE_RX)?.[0]?.toLowerCase() ?? "";
  if (angleA && angleB && angleA !== angleB) return false;
  return true;
}

// Fuente PRIMARIA: ESPN news API por categoría. Devuelve articulos reales
// con headline, descripcion, imagen 16:9 y URL canonica — sin scraping de RSS.
const ESPN_ENDPOINTS: Record<string, string[]> = {
  // Rotación por categorías deportivas activas.
  futbol: [
    "soccer/uefa.champions",
    "soccer/esp.1",
    "soccer/eng.1",
    "soccer/ita.1",
    "soccer/mex.1",
  ],
  "formula-1": ["racing/f1"],
  nba: ["basketball/nba"],
  tenis: ["tennis"],
  nfl: ["football/nfl"],
  motogp: ["racing/f1"],
  // Historias no usa el pool de ESPN para no robarle notas a NBA/NFL/fútbol:
  // se alimenta solo de búsquedas de crónicas y reportajes.
  historias: [],

};

async function fetchEspnNews(category: string): Promise<RealNewsItem[]> {
  const paths = ESPN_ENDPOINTS[category] ?? [];
  const out: RealNewsItem[] = [];
  for (const path of paths) {
    const url = `https://site.api.espn.com/apis/site/v2/sports/${path}/news?lang=es&region=mx&limit=25`;
    try {
      const res = await fetch(url, {
        headers: { "user-agent": "DelDeporte/1.0" },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as any;
      const arts: any[] = json?.articles ?? json?.headlines ?? [];
      for (const a of arts) {
        const title: string = String(a?.headline ?? "").trim();
        const description: string = String(a?.description ?? "").trim();
        const link: string = String(a?.links?.web?.href ?? a?.link ?? "");
        const imgs: any[] = Array.isArray(a?.images) ? a.images : [];
        const image = imgs
          .map((i) => String(i?.url ?? ""))
          .filter(
            (u) =>
              /^https?:\/\//.test(u) &&
              /^https:\/\/a\.espncdn\.com\/photo\//.test(u) &&
              !/\/media\/motion\//i.test(u) &&
              /\.(jpg|jpeg|png)$/i.test(u),
          )
          .sort((a, b) => Number(/_16-9\./i.test(b)) - Number(/_16-9\./i.test(a)))[0];
        const rawDate = String(a?.published ?? a?.lastModified ?? "").trim();
        const ts = rawDate ? Date.parse(rawDate) : NaN;
        const publishedAt = Number.isFinite(ts) ? new Date(ts).toISOString() : undefined;
        if (!title || !link || /\/video\//i.test(link) || !image) continue;
        out.push({ title, description, link, image, source: "espn.com", publishedAt });
      }
    } catch {
      /* swallow */
    }
  }
  return out;
}




// ─────────────────────────────────────────────────────────────────────────
// CICLO EDITORIAL ECONÓMICO
// 1) candidatos de las fuentes ya configuradas (últimas 24 h)
// 2) filtros deterministas, deduplicación y extracción factual
// 3) redacción local y publicación continua de las noticias válidas
// 4) validación local sin cupos de publicación
// ─────────────────────────────────────────────────────────────────────────

/** Prioridad editorial de las secciones. */
const EDITORIAL_ORDER = ["futbol", "formula-1", "nba", "nfl", "otros-deportes", "tenis", "motogp", "historias"];
/**
 * La puntuación editorial ORDENA los candidatos; no excluye noticias válidas.
 * Sólo se descarta la puntuación negativa (señal de contenido irrelevante).
 */
const MIN_EDITORIAL_SCORE = 0;

/** Fecha del Clásico Nacional (América–Chivas) en el calendario LOCAL. */
async function clasicoFixtureDate(): Promise<string | null> {
  const from = new Date(Date.now() - 96 * 3600_000).toISOString();
  const to = new Date(Date.now() + 96 * 3600_000).toISOString();
  const { data } = await supabaseAdmin
    .from("football_fixtures")
    .select("kickoff_at, home_team_name, away_team_name")
    .gte("kickoff_at", from)
    .lte("kickoff_at", to)
    .limit(300);
  for (const f of data ?? []) {
    const pair = `${(f as any).home_team_name ?? ""} ${(f as any).away_team_name ?? ""}`;
    if (isClasicoTopic(pair)) return String((f as any).kickoff_at);
  }
  return null;
}

/** Fechas de los partidos de Champions en el calendario LOCAL (sin API externa). */
async function championsFixtureDates(): Promise<string[]> {
  const from = new Date(Date.now() - 36 * 3600_000).toISOString();
  const to = new Date(Date.now() + 36 * 3600_000).toISOString();
  const { data } = await supabaseAdmin
    .from("football_fixtures")
    .select("kickoff_at, league_name")
    .gte("kickoff_at", from)
    .lte("kickoff_at", to)
    .limit(200);
  return (data ?? [])
    .filter((f: any) => /champions/i.test(String(f.league_name ?? "")))
    .map((f: any) => String(f.kickoff_at));
}

/**
 * Publicación automática. Se mantiene en false mientras se despliegan cambios
 * del flujo (modo seguro: todo entra como `review`) y se reactiva tras superar
 * la prueba controlada.
 */
const AUTO_PUBLISH = true;

/** Frases vacías prohibidas por la política de originalidad. */
const CLICHE_RX =
  /\b(al filo de (?:sus|los) asientos|duelo electrizante|choque vibrante|gran espect[aá]culo|lleno de emociones|emociones a flor de piel)\b/i;

/** Fuentes primarias oficiales: basta una para dar por confirmado el hecho. */
const OFFICIAL_HOSTS =
  /(^|\.)(fifa\.com|uefa\.com|conmebol\.com|concacaf\.com|ligamx\.net|laliga\.com|premierleague\.com|bundesliga\.com|legaseriea\.it|ligue1\.com|formula1\.com|fia\.com|nba\.com|nfl\.com|atptour\.com|wtatennis\.com|motogp\.com|olympics\.com)$/i;

function isOfficialSource(link: string): boolean {
  try {
    return OFFICIAL_HOSTS.test(new URL(link).hostname.replace(/^www\./, ""));
  } catch {
    return false;
  }
}

/**
 * Candidatos ya descartados (duplicados o bloqueos graves) en las últimas
 * 24 horas. Se leen de la bitácora existente: un candidato suprimido no vuelve
 * a competir ni a gastar procesamiento en cada ciclo.
 */
let suppressedCanonicals = new Set<string>();
let pendingCoverage: CoverageTask[] = [];

/** Medios deportivos configurados como confiables (fecha estimada permitida). */
const TRUSTED_MEDIA =
  /(marca|as|mundodeportivo|sport|estadiodeportivo|record|mediotiempo|espn|espndeportes|tudn|foxsports|elfutbolero|olympics|atptour|wtatennis|nba|nfl|formula1|motogp|uefa|fifa|ole|clarin|motorsport|bbc|skysports|milenio|eluniversal|excelsior|elfinanciero|reuters|apnews|efe|afp|realmadrid|fcbarcelona|clubamerica|chivasdecorazon|ligamx|laliga|premierleague)\./i;

async function loadSuppressedCanonicals(): Promise<Set<string>> {
  const out = new Set<string>();
  const since = new Date(Date.now() - DUPLICATE_HOURS * 3600_000).toISOString();
  const { data } = await supabaseAdmin
    .from("news_run_log")
    .select("detail")
    .gte("started_at", since)
    .limit(200);
  for (const row of data ?? []) {
    const raw = (row as any).detail;
    if (typeof raw !== "string" || !raw.trim().startsWith("{")) continue;
    try {
      const parsed = JSON.parse(raw);
      for (const c of parsed?.candidates ?? []) {
        if ((c?.outcome === "duplicate" || c?.outcome === "rejected_source") && c?.source) {
          out.add(normalizeCanonical(String(c.source)));
        }
      }
    } catch {
      /* detalle antiguo en texto plano */
    }
  }
  // Reviews may have been recorded as duplicates by old cycles; allow fresh reevaluation.
  const { data: reviews, error: reviewsError } = await supabaseAdmin.from("articles")
    .select("source_url").eq("status", "review").eq("author", "Redacción DelDeporte").eq("is_original", false).or("content_origin.is.null,content_origin.eq.automated")
    .gte("created_at", since);
  if (reviewsError) throw reviewsError;
  for (const review of reviews ?? []) if (review.source_url) out.delete(normalizeCanonical(review.source_url));
  return out;
}

/**
 * Filtros deterministas. Sólo bloquean las causas GRAVES; lo demás se repara
 * automáticamente o se anota como advertencia para la revisión posterior.
 */
async function acceptCandidate(
  category: string,
  item: RealNewsItem,
  maxHours: number,
): Promise<RealNewsItem | null> {
  // No convertir una fecha desconocida o antigua en actualidad estimada.
  const originalAt = Date.parse(item.publishedAt ?? "");
  if (!Number.isFinite(originalAt) || originalAt > Date.now() + 5 * 60_000 || Date.now() - originalAt > 24 * 3_600_000) return null;
  // Missing feed photos are recovered from the original article, never invented.
  const safe = sanitizeArticleImageUrl(item.image);
  const candidate = { ...item, image: safe ?? "" };
  if (!isRelated(category, candidate)) return null;
  // Etiquetas, tablas, calendarios, galerías y vídeos nunca son una noticia.
  if (candidate.link && isNonArticleUrl(candidate.link)) return null;

  // Supresión temporal: descartado en las últimas 24 h, no vuelve a competir.
  if (candidate.link && suppressedCanonicals.has(normalizeCanonical(candidate.link))) {
    runStats.duplicates += 1;
    return null;
  }
  runStats.candidates += 1;

  // FILTRO DETERMINISTA ORDENADO: fuente original → fecha → temas excluidos →
  // categoría → titular y entradilla → duplicados → prioridad.
  const trusted =
    isOfficialPriorityUrl(candidate.link ?? "") || TRUSTED_MEDIA.test(candidate.link ?? "");
  const evaluation = await evaluateCandidate(
    {
      title: candidate.title,
      description: candidate.description,
      link: candidate.link,
      sourceName: candidate.source,
      publishedAt: candidate.publishedAt,
      declaredCategory: category,
    },
    {
      maxAgeHours: maxHours,
      knownCanonicals: suppressedCanonicals,
      trustedSource: trusted,
      firstSeenAt: Date.now(),
    },
  );
  if (evaluation.resolvedSource.ok) candidate.link = evaluation.resolvedSource.url;

  if (!evaluation.eligible) {
    runStats.rejected += 1;
    const dup = evaluation.reasons.some((r) => r.startsWith("duplicado"));
    if (dup) runStats.duplicates += 1;
    ledger.record(candidate.title, dup ? "duplicate" : "rejected_source", evaluation.reasons, candidate.link);
    runStats.reasons.push(`${evaluation.reasons.join(", ")}: ${candidate.title.slice(0, 60)}`);
    return null;
  }

  // Advertencias: no bloquean, se corrigen o viajan a la revisión posterior.
  const warnings = (evaluation as any).warnings as string[] | undefined;
  if (warnings?.length) {
    runStats.repaired += 1;
    (candidate as any).warnings = warnings;
  }

  const bad = preflight(candidate);
  if (bad) {
    runStats.rejected += 1;
    ledger.record(candidate.title, "rejected_source", [bad], candidate.link);
    runStats.reasons.push(`${bad}: ${candidate.title.slice(0, 60)}`);
    return null;
  }
  // Duplicado real: misma URL canónica o mismo hecho central en 24 h.
  if (!(await isUniqueSource(candidate))) {
    runStats.rejected += 1;
    runStats.duplicates += 1;
    ledger.record(candidate.title, "duplicate", ["duplicado real en 24 h"], candidate.link);
    runStats.reasons.push(`duplicado real en 24 h: ${candidate.title.slice(0, 60)}`);
    return null;
  }
  (candidate as any).normalizedCategory = evaluation.normalizedCategory ?? category;
  (candidate as any).sourceDateConfidence = (evaluation as any).sourceDateConfidence ?? null;
  return candidate;
}

interface ScoredCandidate {
  category: string;
  item: RealNewsItem;
  score: EditorialScore;
  ageHours: number | null;
}

async function collectCandidates(
  max: number,
  championsFixtures: string[],
  clasicoAt: string | null = null,
  window = rssCycleWindow(),
): Promise<ScoredCandidate[]> {
  const pool: ScoredCandidate[] = [];
  const seen = new Set<string>();
  const discoverySignal = AbortSignal.timeout(35_000);
  const consider = async (category: string, raw: RealNewsItem, maxHours: number) => {
    if (!window.discoveryOpen() || !raw.link || seen.has(raw.link)) return;
    seen.add(raw.link);
    const ok = await acceptCandidate(category, raw, maxHours);
    if (!ok) return;
    const ageHours = ageHoursOf(ok.publishedAt ?? null);
    const score = editorialScore({
      title: ok.title,
      description: ok.description,
      link: ok.link,
      ageHours,
      championsFixtures,
    });
    // Ventana especial América – Chivas (Clásico Nacional).
    const text = `${ok.title} ${ok.description ?? ""}`;
    const clasico = clasicoWindow(text, { eventAt: clasicoAt });
    if (clasico.bonus > 0) {
      // Pasadas las seis horas no se admite una nota que sólo repita el marcador.
      if (!clasico.allowScoreOnly && isScoreOnlyAngle(text)) {
        runStats.rejected += 1;
        runStats.reasons.push(`clásico sin ángulo posterior: ${ok.title.slice(0, 60)}`);
        return;
      }
      score.score += clasico.bonus;
      score.priority = true;
      if (!score.subject) score.subject = "Clásico Nacional";
    }
    if (isOfficialPriorityUrl(ok.link)) {
      score.score += 30;
      score.priority = true;
      if (!score.subject) score.subject = "fuente oficial";
    }
    // Prioridad CON CONTEXTO: un nombre no basta (filiales,
    // juveniles u otros deportes nunca son prioritarios). Las categorías del
    // menú (Fútbol, F1, NBA, Tenis, NFL, MotoGP, Historias) y la Champions
    // League son prioritarias.
    score.priority = isPriorityContext(text, { championsFixtures, category });
    if (score.priority) runStats.priority += 1;
    pool.push({ category, item: ok, score, ageHours });
  };

  // Fetch both queues together. Pending reviews must not consume the whole
  // discovery window before fresh sources even get a chance to be processed.
  const [pendingResult, directResult] = await Promise.all([
    supabaseAdmin.from("articles")
      .select("title, source_url, source_published_at, category, image_original_url, image_source_url")
      .eq("status", "review").eq("author", "Redacción DelDeporte").eq("is_original", false).or("content_origin.is.null,content_origin.eq.automated")
      .gte("source_published_at", new Date(Date.now() - 24 * 3600_000).toISOString())
      .order("updated_at", { ascending: true, nullsFirst: true }).limit(MAX_CANDIDATES),
    fetchAllOfficialSources({ skipUrls: suppressedCanonicals, signal: discoverySignal })
      .catch(err => { console.error("[generate-news] captación directa falló", err); return []; }),
  ]);
  if (pendingResult.error) throw pendingResult.error;
  const reviews: Array<{ category: string; item: RealNewsItem }> = [];
  for (const row of pendingResult.data ?? []) {
    if (!row.source_url || !row.source_published_at) continue;
    let host: string;
    try { host = new URL(row.source_url).hostname; } catch { continue; }
    reviews.push({ category: row.category, item: {
      title: row.title, description: "", image: row.image_original_url ?? row.image_source_url ?? "", link: row.source_url, source: host,
      publishedAt: row.source_published_at, feedDescription: "",
    } });
  }
  const direct = directResult.sort((a, b) => Number(!!newsImpact(`${b.title} ${b.description}`)) - Number(!!newsImpact(`${a.title} ${a.description}`)) || rankEditorialTopic(`${a.title} ${a.description}`).rank - rankEditorialTopic(`${b.title} ${b.description}`).rank);
  for (let i = 0; i < Math.max(direct.length, reviews.length); i++) {
    if (!window.discoveryOpen() || pool.length >= max || runStats.candidates >= MAX_CANDIDATES) break;
    const fresh = direct[i];
    if (fresh) await consider(editorialCategory(`${fresh.title} ${fresh.description}`, fresh.category ?? "futbol"), fresh as RealNewsItem, FRESH_HOURS_MAX);
    const review = reviews[i];
    if (review) await consider(review.category, review.item, FRESH_HOURS_MAX);
  }

  // Publicar con fuentes directas primero; no esperar al buscador para llenar un lote.
  if (!needsRssSearchFallback(pool.length, window.discoveryOpen())) {
    return pool.sort((a, b) => b.score.score - a.score.score);
  }

  // Respaldo únicamente cuando no hubo candidatos directos.
  for (const maxHours of [FRESH_HOURS_STRICT, FRESH_HOURS_MAX]) {
    if (pool.length >= max) break;
    for (const category of EDITORIAL_ORDER) {
      if (!window.discoveryOpen() || pool.length >= max || runStats.candidates >= MAX_CANDIDATES) break;

      const espn = await fetchEspnNews(category);
      espn.sort((a, b) => Date.parse(b.publishedAt ?? "0") - Date.parse(a.publishedAt ?? "0"));
      for (const raw of espn) {
        if (!window.discoveryOpen() || pool.length >= max || runStats.candidates >= MAX_CANDIDATES) break;
        await consider(category, raw, maxHours);
      }

      // Fuentes oficiales prioritarias (mismo cron, misma captación): pasan
      // por todos los controles de duplicados, calidad y vigencia.
      if (category === "futbol") {
        for (const q of OFFICIAL_PRIORITY_QUERIES) {
          if (!window.discoveryOpen() || pool.length >= max || runStats.candidates >= MAX_CANDIDATES) break;
          const official = await fetchRealNewsItems(q, 3, { officialOnly: false, signal: discoverySignal });
          for (const raw of official) {
            if (!window.discoveryOpen() || pool.length >= max || runStats.candidates >= MAX_CANDIDATES) break;
            await consider(category, raw, maxHours);
          }
        }
      }

      for (const q of (CATEGORY_QUERIES[category] ?? []).slice(0, 3)) {
        if (!window.discoveryOpen() || pool.length >= max || runStats.candidates >= MAX_CANDIDATES) break;
        const items = await fetchRealNewsItems(q, 6, { officialOnly: false, signal: discoverySignal });
        for (const raw of items) {
          if (!window.discoveryOpen() || pool.length >= max || runStats.candidates >= MAX_CANDIDATES) break;
          await consider(category, raw, maxHours);
        }
      }
    }
  }

  // Selección determinista: mejor puntuación editorial primero.
  pool.sort((a, b) => b.score.score - a.score.score);
  return pool;
}

async function runCycle(logId: string | undefined, assertLease: () => Promise<void>, created: string[]) {
  const window = rssCycleWindow();
  runStats.candidates = 0;
  runStats.rejected = 0;
  runStats.duplicates = 0;
  runStats.reasons = [];
  runStats.published = 0;
  runStats.review = 0;
  runStats.priority = 0;
  runStats.repaired = 0;
  runStats.topPriority = null;
  runStats.failureKind = null;
  runStats.writePermissionError = null;
  ledger = new CandidateLedger();
  draftRecords = [];
  resetSourceHealth();

  const coverRegistry = await loadCoverRegistry(supabaseAdmin);
  const finishMaintenance=()=>runRssMaintenance(window,[
    async()=>{await announceNewArticles(supabaseAdmin);},
    async()=>{runStats.repaired+=await repairFootballCategories(supabaseAdmin,assertLease);},
    async()=>{runStats.repaired+=await hydrateCoverFingerprints(supabaseAdmin,coverRegistry,assertLease);},
    async()=>{runStats.repaired+=await restoreCoverDeferredArticles(supabaseAdmin,coverRegistry,assertLease);},
    async()=>{runStats.repaired+=await repairPublishedCovers(supabaseAdmin,coverRegistry,assertLease);},
  ],error=>runStats.reasons.push(`Mantenimiento aplazado: ${String((error as Error)?.message??error).slice(0,140)}`));
  suppressedCanonicals = await loadSuppressedCanonicals();
  const championsFixtures = await championsFixtureDates();
  const clasicoAt = await clasicoFixtureDate();
  const agendaSince = new Date(Date.now() - 24 * 3600_000).toISOString();
  const [agendaFixtures, agendaArticles] = await Promise.all([
    supabaseAdmin.from("football_fixtures").select("fixture_id, home_team_name, away_team_name, league_name, league_id, kickoff_at, status_short")
      .gte("kickoff_at", agendaSince).lte("kickoff_at", new Date(Date.now() + 24 * 3600_000).toISOString()),
    supabaseAdmin.from("articles").select("title, excerpt, published_at").eq("status", "published").gte("published_at", agendaSince),
  ]);
  if (agendaFixtures.error || agendaArticles.error) throw agendaFixtures.error ?? agendaArticles.error;
  pendingCoverage = coverageAgenda(agendaFixtures.data ?? [], agendaArticles.data ?? []);

  // Se recogen más candidatos de los necesarios: algunos no tendrán cuerpo
  // aprovechable y se descartan sin coste de IA. La lista llega ordenada por
  // puntuación editorial determinista (clubes, jugadores, Champions, frescura).
  const collected = (await collectCandidates(MAX_CANDIDATES, championsFixtures, clasicoAt)).filter(
    (p) => p.score.score >= MIN_EDITORIAL_SCORE,
  );
  // Sin IA ya no hay presupuesto de llamadas: el lote lo forman los mejores
  // candidatos que pasaron todos los filtros.
  const dayStart = new Date(Date.now() - 6 * 3_600_000);
  dayStart.setUTCHours(0, 0, 0, 0);
  dayStart.setTime(dayStart.getTime() + 6 * 3_600_000);
  const { data: todayRows, error: distributionError } = await supabaseAdmin.from("articles")
    .select("title, excerpt").eq("status", "published").gte("published_at", dayStart.toISOString());
  if (distributionError) throw distributionError;
  const counts = new Map<string, number>();
  for (const row of todayRows ?? []) {
    const bucket = distributionBucket(`${row.title} ${row.excerpt ?? ""}`);
    counts.set(bucket, (counts.get(bucket) ?? 0) + 1);
  }
  const picked = [...collected].sort((a, b) => {
    const bucketA = distributionBucket(`${a.item.title} ${a.item.description ?? ""}`);
    const bucketB = distributionBucket(`${b.item.title} ${b.item.description ?? ""}`);
    const ratio = (bucket: string) => (counts.get(bucket) ?? 0) / (EDITORIAL_DISTRIBUTION.find((x) => x.id === bucket)?.weight ?? 1);
    const pendingA = agendaMatch(`${a.item.title} ${a.item.description ?? ""}`, pendingCoverage);
    const pendingB = agendaMatch(`${b.item.title} ${b.item.description ?? ""}`, pendingCoverage);
    const impactA = !!newsImpact(`${a.item.title} ${a.item.description ?? ""}`);
    const impactB = !!newsImpact(`${b.item.title} ${b.item.description ?? ""}`);
    return Number(impactB) - Number(impactA) || Number(!!a.item.reviewId) - Number(!!b.item.reviewId) || Number(pendingB) - Number(pendingA) || ratio(bucketA) - ratio(bucketB) || b.score.score - a.score.score;
  });
  if (picked.length === 0) {
    runStats.failureKind = "sin candidatos";
    runStats.reasons.push(`ningún candidato supera la puntuación mínima (${MIN_EDITORIAL_SCORE})`);
    await finishMaintenance();
    return created;
  }

  // Extraer y verificar el material antes de redactar localmente.
  const ctxById = new Map<
    string,
    {
      category: string;
      item: RealNewsItem;
      sourceText: string;
      videos: ArticleVideo[];
      coverCandidates: ImageCandidate[];
      score: EditorialScore;
      ageHours: number | null;
      kind: string;
    }
  >();
  let candidateSequence = 0;
  let draftedCount = 0;
  async function* prepareDrafts() {
    for (const p of picked) {
      if (!window.articleCanStart()) {
        runStats.reasons.push("Continuará en el siguiente ciclo: se reservó tiempo para guardar y cerrar esta ejecución.");
        break;
      }
      await assertLease();

      const title = cleanTitleSource(p.item.title);
      const description = scrubSourceMentions(decodeEntities(p.item.description || ""));

      // CONTROL TEMPORAL ANTES DE LA IA: previas caducadas, resultados viejos y
      // arranques de temporada ya iniciados se descartan sin gastar créditos.
      // Una fecha no verificable no se descarta aquí: sigue y queda en revisión
      // con su motivo exacto tras la redacción.
      const pre = await checkTemporal({ title, description, sourcePublishedAt: p.item.publishedAt ?? null });
      const hardBlock = pre.reasons.filter((r) => r !== "event_date_unverified");
      if (hardBlock.length > 0) {
        runStats.rejected += 1;
        runStats.reasons.push(`${hardBlock.join(", ")}: ${title.slice(0, 60)}`);
        continue;
      }

      // Extracción por capas (JSON-LD → article → main → selectores → lectura
      // limpia → resumen del feed). El material se clasifica en NOTA COMPLETA o
      // NOTA BREVE; sin tres hechos verificables se rechaza sin gastar IA.
      const summary = await fetchAndSummarize(p.item.link, {
        title,
        description,
        minParagraphs: 2,
        complete: true,
        feedDescription: (p.item as any).feedDescription ?? p.item.description,
      });
      const paragraphs = summary?.paragraphs ?? [];
      const format = summary?.format ?? null;
      const languageReason = publicationLanguageReason(title, description, paragraphs.join("\n\n"));
      if (languageReason) {
        runStats.rejected += 1;
        ledger.record(title, "rejected_source", [languageReason], p.item.link);
        runStats.reasons.push(`${languageReason}: ${title.slice(0, 60)}`);
        continue;
      }
      if (!format || paragraphs.length === 0) {
        runStats.rejected += 1;
        const why = summary?.reason ?? "sin cuerpo legible";
        ledger.record(title, "rejected_source", [why], p.item.link);
        runStats.reasons.push(`${why} (${summary?.chars ?? 0} car., ${summary?.facts ?? 0} hechos): ${title.slice(0, 60)}`);
        continue;
      }
      if ((p.item as any).feedId) recordUsable(String((p.item as any).feedId), summary?.method ?? undefined);
      const id = `c${++candidateSequence}`;
      ctxById.set(id, {
        category: p.category,
        item: p.item,
        sourceText: paragraphs.join("\n\n"),
        videos: summary?.videos ?? [],
        coverCandidates: summary?.coverCandidates ?? [],
        score: p.score,
        ageHours: p.ageHours,
        kind: pre.kind,
      });
      const item: BatchItem = {
        id,
        title,
        description,
        // Sólo material factual para el redactor local.
        sourceName: prettySourceName(p.item.source, p.item.link),
        paragraphs,
        kind: pre.kind,
        publishedAt: p.item.publishedAt,
        eventState: pre.state,
        eventAt: pre.eventAt,
        format,
      };

      const written = writeRssArticle({
        title: item.title,
        description: item.description,
        extractedParagraphs: item.paragraphs,
        sourceName: item.sourceName,
        publishedAt: item.publishedAt,
        kind: item.kind,
      });
      if (!written) {
        const missTitle = ctxById.get(item.id)?.item.title ?? item.title;
        ledger.update(missTitle, "rejected_draft", [
          "material insuficiente para redactar una nota sin relleno",
        ]);
        runStats.reasons.push(`material insuficiente para redactar: ${item.title.slice(0, 60)}`);
        continue;
      }
      const context = ctxById.get(item.id);
      if (context) context.kind = written.angle;
      yield { id: item.id, ...written };
    }
  }
  for await (const draft of prepareDrafts()) {
    draftedCount += 1;
    // REGISTRO INDIVIDUAL OBLIGATORIO: ningún elemento del lote puede quedar
    // sin estado final. El bloque finally garantiza el registro incluso si la
    // validación lanza una excepción o el contexto no existe.
    let settled = false;
    const ctx0 = ctxById.get(draft.id);
    // La bitácora se actualiza con el TITULAR ORIGINAL del candidato: el redactor
    // reconstruye el titular y antes se creaba una entrada nueva sin cerrar la
    // anterior.
    const entryTitle = ctx0?.item.title ?? draft.title ?? `sin título (${draft.id})`;
    const settle = (outcome: "published" | "pending_review" | "rejected_draft" | "duplicate" | "parse_error", why: string[] = []) => {
      settled = true;
      ledger.update(entryTitle, outcome, why);
      void saveDraft(logId, { id: draft.id, candidate: entryTitle, status: outcome, reasons: why });
    };
    try {
    const ctx = ctx0;
    if (!ctx) {
      settle("parse_error", [`el redactor devolvió un identificador desconocido (${draft.id})`]);
      runStats.reasons.push(`respuesta sin candidato asociado (${draft.id}): ${draft.title.slice(0, 60)}`);
      continue;
    }
    const source = ctx.item;
    // GUARDADO INDIVIDUAL antes de validar: el borrador recibido no se pierde.
    await saveDraft(logId, {
      id: draft.id,
      candidate: entryTitle,
      source: source.link,
      title: draft.title,
      excerpt: draft.excerpt,
      content: draft.content,
      status: "received",
    });

    const reasons: string[] = [];
    const excludedNow = excludedTopicReason(`${source.title} ${source.description ?? ""} ${draft.title}`);
    if (excludedNow) reasons.push(excludedNow);
    // Reparación local de originalidad: se eliminan hasta dos oraciones
    // literales de la fuente. Si la copia es sustancial, sólo esa nota queda
    // en revisión. Nunca se hace una segunda llamada de IA.
    // NORMALIZACIÓN PREVIA: limpieza, reparación de entradilla con oraciones
    // completas del cuerpo y clasificación completa/breve. Todo lo que se
    // valida después es el borrador YA normalizado, nunca la respuesta cruda.
    const normalized = normalizeGeneratedDraft(draft);
    if (normalized.repaired) runStats.repaired += 1;
    if (!normalized.ok) reasons.push(normalized.reason ?? "entradilla irreparable");
    draft.title = normalized.title;
    draft.content = normalized.content;
    draft.excerpt = normalized.excerpt;
    const excerpt = normalized.excerpt;

    // Validación individual del elemento ya normalizado: un objeto defectuoso
    // no descarta el resto del lote.
    reasons.push(
      ...validateNewsDraft(draft, { declaredCategory: normalizeCategory(`${draft.title} ${draft.excerpt} ${draft.content.slice(0, 1600)}`, ctx.category).category ?? ctx.category, editorialMode: "rss" }),
    );
    const quality = reviewArticleQuality({
      editorialMode: "rss",
      title: draft.title,
      excerpt,
      content: draft.content,
    });
    if (!quality.ok) reasons.push(issuesToText(quality.issues));
    const clean = quality.clean;

    // La categoría se calcula del propio texto (titular + entradilla + cuerpo).
    const decision = normalizeCategory(
      `${clean.title} ${clean.excerpt} ${clean.content.slice(0, 1600)}`,
      ctx.category,
    );
    const detectedCategory = decision.category ?? detectSportCategory(clean.content) ?? ctx.category;
    // Fútbol sólo con una prueba clara; ante la duda, Más deportes.
    const finalCategory = detectedCategory === "futbol"
      ? confirmFootball({ ...clean, source_url: source.link })
      : detectedCategory;
    if (!decision.confident && decision.category !== ctx.category) {
      reasons.push("categoría ambigua: requiere revisión");
    }
    const unsupported = unsupportedCategoryReason(`${clean.title} ${clean.excerpt} ${clean.content.slice(0, 1600)}`);
    if (unsupported) reasons.push(unsupported);

    const intendedArticleType = ["analisis", "claves"].includes(ctx.kind)
      ? "analisis"
      : isBreakingEligible(ctx.ageHours) && isUrgentHeadline(clean.title)
      ? "breaking"
      : ctx.kind === "resultado"
        ? "resultado"
        : ctx.kind === "analisis"
          ? "analisis"
          : "noticia";
    const review = reviewPublication({
      ...clean,
      source: source.source,
      sourceUrl: source.link,
      sourceText: ctx.sourceText,
      category: finalCategory,
      automatic: true,
      articleType: intendedArticleType,
      editorialMode: "rss",
    });
    reasons.push(...review.reasons);

    // Tres párrafos informativos = nota breve (no bloquea si tiene hechos,
    // fuente y contexto). Sólo bloquea por debajo de tres párrafos.
    const shapeReason = rssStructureReason(review.clean.content);
    if (shapeReason) reasons.push(shapeReason);
    const shape = validateArticleShape(review.clean.content, "", "rss");
    if (!shape.ok) reasons.push(`Forma del artículo: ${shape.reason}`);
    if (hasForbiddenPublicationText(review.clean.title)) {
      reasons.push("Titular con texto residual de otro medio.");
    }

    const verification = await verifyFacts({
      title: clean.title,
      description: clean.excerpt,
      body: clean.content,
      sourceHost: source.source,
    });
    const impactReason = impactVerificationReason(`${source.title} ${source.description ?? ""}`, {
      official: isOfficialSource(source.link) || isOfficialPriorityUrl(source.link),
      status: verification.status,
      unconfirmed: verification.unconfirmed,
    });
    if (impactReason) reasons.push(impactReason);
    // Una fuente original confiable basta salvo resultados sin fuente oficial,
    // versiones contradictorias, acusaciones graves o rumores de fichaje.
    const extra = extraVerificationReason({
      text: `${clean.title} ${clean.excerpt} ${clean.content}`,
      official: isOfficialSource(source.link) || isOfficialPriorityUrl(source.link),
      trusted: TRUSTED_MEDIA.test(source.link) || !!(source as any).feedId,
      verification,
      fixtureConfirmed: await finishedFixtureMatches(`${clean.title} ${clean.excerpt}`),
    });
    if (extra) reasons.push(extra);
    // Se usan hasta dos fuentes. Una sola fuente NO bloquea: se permite cuando
    // es oficial o la única que reportó el hecho, dejando clara la atribución.
    const official = isOfficialSource(source.link);
    const singleSource = !official && verification.sources.length < 2;

    // Control temporal sobre el TEXTO YA REDACTADO.
    const post = await checkTemporal({
      title: review.clean.title || clean.title,
      description: review.clean.excerpt,
      body: review.clean.content,
    });
    if (!post.ok) reasons.push(...post.reasons);
    // Las advertencias temporales (futuro legítimo) no bloquean.
    if (post.warnings.length > 0) {
      runStats.reasons.push(`aviso temporal (${post.warnings.join(", ")}): ${draft.title.slice(0, 60)}`);
    }


    // Originalidad real: sin frases genéricas de relleno.
    if (CLICHE_RX.test(`${review.clean.title} ${review.clean.excerpt} ${review.clean.content}`)) {
      reasons.push("frases genéricas de relleno");
    }

    const validSource = isValidSourceUrl(source.link) && !isSearchEngineHost(source.link);
    if (!validSource) reasons.push("Falta la URL original del medio.");

    // NFL: portada propia con los escudos y la estrella de cada equipo. Si ya se usó para otra nota
    // (mismos equipos), el registro la rechaza y se sigue con la foto del medio.
    const { nflTeamsIn, nflCoverUrl } = await import("@/lib/nfl");
    const nflTeams = finalCategory === "nfl" ? nflTeamsIn({ title: review.clean.title || clean.title, excerpt: review.clean.excerpt }) : [];
    const nflCover = nflTeams.length ? nflCoverUrl(nflTeams) : null;
    // La primera conversión tarda (fotos, escudos, datos): se calienta antes de que la portada la pida.
    if (nflCover) await fetch(nflCover, { signal: AbortSignal.timeout(20_000) }).catch(() => null);
    // Publish only with a distinct photograph; never share a category fallback.
    const cover = await resolveCover({
      signal: AbortSignal.timeout(nflCover ? 25_000 : 12_000),
      registry: coverRegistry,
      articleId: source.reviewId,
      candidates: nflCover ? [{ url: nflCover, origin: "feed" as const }, ...(ctx.coverCandidates ?? [])] : ctx.coverCandidates,
      imageUrls: source.image ? [source.image] : [],
      pageUrl: source.link,
      category: finalCategory,
      credit: prettySourceName(source.source, source.link),
    });
    if (cover.image_status !== "stored") reasons.push(`Portada exclusiva: ${cover.image_rejection_reason ?? "falta una fotografía distinta"}`);
    if (nflCover && cover.image_original_url === nflCover) {
      const { nflCoverCredit } = await import("@/lib/nfl.server");
      cover.image_credit = await nflCoverCredit(nflTeams);
      cover.image_caption = `${nflTeams.map((t) => t.name).join(" vs ")}: ${nflTeams.map((t) => t.star).join(" y ")}.`;
    }
    const imageUrl = cover.image_url;
    const imageCredit = cover.image_credit;

    reasons.push(...articleDetailProblems(source.title, review.clean.content, ctx.sourceText));
    reasons.unshift(...reviewSignals(review.clean.title,review.clean.content,ctx.sourceText));
    const canPublish = AUTO_PUBLISH && rssBlockingReasons(reasons).length === 0;
    const baseSlug = slugify(review.clean.title || clean.title);
    const slug = source.reviewSlug ?? `${baseSlug}-${Date.now().toString(36).slice(-5)}-${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();

    // "Última hora" sólo si la fuente publicó hace menos de 3 horas; el resto
    // usa el género que corresponde al contenido.
    const articleType = intendedArticleType;

    const payload = {
      slug,
      title: review.clean.title || cleanEditorialField(clean.title),
      excerpt: cleanEditorialField(review.clean.excerpt),
      content: appendArticleVideos(review.clean.content, ctx.videos),
      video_url: ctx.videos[0]?.url ?? null,
      video_provider: ctx.videos[0]?.provider ?? null,
      category: finalCategory as never,
      article_type: articleType as never,
      image_url: imageUrl,
      ...(!source.reviewId && { author: "Redacción DelDeporte", content_origin: "automated" }),
      status: (canPublish ? "published" : "review") as never,
      review_reason: reasons.length ? reasons.join(" ").slice(0, 600) : null,
      source: `${prettySourceName(source.source, source.link)} · ${verificationTag(verification)}${
        singleSource ? " · atribución: fuente única" : ""
      }`.slice(0, 200),
      source_url: validSource ? source.link : null,
      image_credit: imageCredit,
      image_source_url: cover.image_source_url,
      image_original_url: cover.image_original_url,
      image_status: cover.image_status,
      image_rejection_reason: cover.image_rejection_reason,
      image_checked_at: cover.image_checked_at,
      image_caption: cover.image_caption,
      needs_source_review: !validSource,
      content_modified_at: nowIso,
      featured: false,
      // The existing schema requires this timestamp even for review rows; status controls visibility.
      published_at: nowIso,
      source_published_at: source.publishedAt ?? null,
      updated_at: nowIso,
    } as never;
    const pendingUpdate = supabaseAdmin.from("articles").update(payload)
      .eq("id",source.reviewId ?? "").eq("status","review").eq("author","Redacción DelDeporte").eq("is_original", false).or("content_origin.is.null,content_origin.eq.automated");
    await assertLease();
    const write = source.reviewId
      ? (source.reviewUpdatedAt ? pendingUpdate.eq("updated_at",source.reviewUpdatedAt) : pendingUpdate.is("updated_at",null))
      : supabaseAdmin.from("articles").insert(payload);
    const { data: saved, error } = await write.select("id").maybeSingle();
    if (!error && !saved) {
      settle("duplicate", ["La nota cambió durante la revisión; se conservaron los cambios editoriales."]);
      continue;
    }


    if (error) {
      console.error("insert failed", error);
      if (isEditorialPermissionError(error.message)) {
        runStats.writePermissionError = "Bloqueo de permisos del publicador RSS (editorial_access).";
      }
      settle("rejected_draft", [`no se pudo guardar la nota: ${error.message ?? "error de base de datos"}`]);
      runStats.reasons.push(`error al guardar: ${draft.title.slice(0, 60)}`);
      continue;
    }
    if (!saved) continue;
    coverRegistry.remember({
      id: saved.id, image_url: cover.image_url, image_original_url: cover.image_original_url,
      image_source_url: cover.image_source_url, source_url: source.link, category: finalCategory,
      title: review.clean.title || clean.title, status: canPublish ? "published" : "review", created_at: nowIso,
      fingerprint: cover.fingerprint,
    });
    if (canPublish) {
      runStats.published += 1;
      settle("published");
      if (!runStats.topPriority && ctx.score.subject) runStats.topPriority = ctx.score.subject;
      created.push(slug);
      if (logId) {
        await supabaseAdmin.from("news_run_log").update({
          published: runStats.published, pending: runStats.review,
          candidates: runStats.candidates, outcome: "publicando",
        } as never).eq("id", logId).is("finished_at",null);
      }
    } else {
      runStats.review += 1;
      settle("pending_review", reasons);
      runStats.reasons.push(`pendiente de revisión (${slug}): ${reasons.join(" ")}`);
    }
    } catch (err) {
      settle("rejected_draft", [`error inesperado al validar: ${String((err as Error)?.message ?? err).slice(0, 120)}`]);
    } finally {
      if (!settled) {
        ledger.update(entryTitle, "rejected_draft", ["el resultado terminó sin estado explícito"]);
      }
    }
  }

  await finishMaintenance();
  if (draftedCount === 0) runStats.failureKind = "sin material aprovechable";
  else if (runStats.published === 0 && runStats.review > 0) runStats.failureKind = "falló la calidad";

  return created;
}


/**
 * Ventana horaria (hora de Ciudad de México). El cron corre cada 30 min;
 * se ejecuta todo el día, incluida la madrugada.
 */
function withinSchedule(): boolean {
  return true;
}

/** Ejecuta el ciclo dejando siempre un registro en news_run_log. */
async function executeAndLog() {
  return withRssCycleLease(supabaseAdmin, (assertLease) => executePublicationAndLog(assertLease));
}

async function executePublicationAndLog(assertLease: () => Promise<void>) {
  const startedAt = new Date().toISOString();
  try { await reconcileRuns(supabaseAdmin, Date.now()); } catch { console.warn("[RSS] conciliación aplazada"); }
  const { data: logRow, error: startError } = await supabaseAdmin
    .from("news_run_log")
    .insert({ started_at: startedAt } as never)
    .select("id")
    .maybeSingle();
  const logId = (logRow as any)?.id as string | undefined;

  if (startError || !logId) console.warn("[RSS] No se pudo registrar el inicio");
  let created: string[] = [];
  let errorText: string | null = null;
  try {
    created = await runCycle(logId, assertLease, created);
    errorText = runStats.writePermissionError;
  } catch (err) {
    errorText = err instanceof Error ? err.message : String(err);
    console.error("[generate-news] ciclo con error", err);
  }

  const outcome = errorText
    ? "error"
    : runStats.published > 0
      ? "publicado"
      : runStats.candidates === 0
        ? "sin candidatos"
        : "sin publicaciones";

  if (logId) {
    try {
      await finishRun(supabaseAdmin, logId, {
        finished_at:new Date().toISOString(), published:runStats.published, outcome, error:errorText
      }, () => ({
        candidates: runStats.candidates,
        rejected: runStats.rejected,
        duplicates: runStats.duplicates,
        sent_to_ai: 0,
        pending: runStats.review,
        priority_candidates: runStats.priority,
        ai_calls: 0,
        top_priority: runStats.topPriority,
        failure_kind: runStats.writePermissionError ? "falló el permiso de publicación" : errorText ? "falló la captación" : runStats.failureKind,
        detail: ledger.entries.length
          ? ledger.summary({
              engine: "rss-deterministic",
              pendingCoverage,
              officialSources: Object.fromEntries(officialSourceStatus),
              sources: sourceHealthSnapshot(),
              sourceAlerts: sourceHealthAlerts(sourceHealthSnapshot()),
              disabledSources: DISABLED_FEEDS.map((f) => ({ name: f.name, reason: f.disabledReason })),
              suppressed: suppressedCanonicals.size,
              repaired: runStats.repaired,
              publicationMode: "continuous",
              reasons: runStats.reasons.slice(0, 10),
            })
          : runStats.reasons.join(" | ").slice(0, 1500),
      }));
    } catch {
      console.error("[RSS] Cierre pendiente",logId);
      errorText ||= "Cierre pendiente de conciliación";
    }
  }

  return { created, outcome, error: errorText };
}

export async function dispatchScheduledRss(request: Request): Promise<Response> {
  if (!(await authorizedRssRequest(request))) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  ({ supabaseAdmin } = await import("@/integrations/supabase/client.server"));
  // Las peticiones antiguas pueden incluir limit; ya no limita publicaciones.
  const res = await executeAndLog();
  return Response.json({ ok: !res.error, ...res, stats: { ...runStats } });
}

export const Route = createFileRoute("/api/public/hooks/generate-news")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!(await authorizedRssRequest(request))) return Response.json({ ok: false, error: "Unauthorized" }, { status: 401 });
        ({ supabaseAdmin } = await import("@/integrations/supabase/client.server"));
        const url = new URL(request.url);
        if (url.searchParams.get("purge") === "1") {
          return Response.json({ ok: false, error: "La purga automática de noticias está desactivada." }, { status: 410 });
        }
        const forced = url.searchParams.get("force") === "1";
        // Ejecución especial América – Chivas: sólo candidatos ya captados.
        if (url.searchParams.get("clasico") === "1") {
          const special = await executeAndLog();
          return Response.json({ ok: !special.error, ...special, stats: { ...runStats } });
        }
        if (!forced && !withinSchedule()) {
          return Response.json({ ok: true, skipped: "fuera de la ventana horaria", created: [] });
        }
        const res = await executeAndLog();
        return Response.json({ ok: !res.error, ...res, stats: { ...runStats } });
      },
      POST: async ({ request }) => dispatchScheduledRss(request),
    },
  },
});


// Partidos terminados (FT) en las últimas 48 h según nuestros marcadores
// oficiales: confirman resultados y notas postpartido sin exigir dos medios.
let finishedCache: { at: number; rows: { h: string; a: string }[] } | null = null;
function normTeam(t: string) {
  return t.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\b(club|cf|fc|cd|de|del)\b/g, " ").replace(/\s+/g, " ").trim();
}
async function finishedFixtureMatches(text: string): Promise<boolean> {
  try {
    if (!finishedCache || Date.now() - finishedCache.at > 300_000) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const since = new Date(Date.now() - 48 * 3600_000).toISOString();
      const { data } = await supabaseAdmin
        .from("football_fixtures")
        .select("home_team_name, away_team_name")
        .in("status_short", ["FT", "AET", "PEN"])
        .gte("kickoff_at", since);
      finishedCache = { at: Date.now(), rows: (data ?? []).map((r) => ({ h: normTeam(r.home_team_name), a: normTeam(r.away_team_name) })) };
    }
    return finishedCache.rows.some((r) => bothFixtureTeamsMentioned(text,r.h,r.a));
  } catch {
    return false;
  }
}
