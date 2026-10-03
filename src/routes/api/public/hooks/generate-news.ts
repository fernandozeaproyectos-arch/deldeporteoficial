import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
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
  eventState?: string;
  eventAt?: string | null;
  format?: string | null;
}
import { checkTemporal } from "@/lib/news-temporal.server";
import {
  editorialScore,
  ageHoursOf,
  isBreakingEligible,
  clasicoWindow,
  isClasicoTopic,
  mentionsClasicoClub,
  isScoreOnlyAngle,
  type EditorialScore,
} from "@/lib/news-priority";
import {
  evaluateCandidate,
  validateAiDraft,
  normalizeCategory,
  CandidateLedger,
  OFFICIAL_PRIORITY_QUERIES,
  normalizeCanonical,
  isOfficialPriorityUrl,
  reduceCopiedSentences,
} from "@/lib/news-source";
import { normalizeGeneratedDraft, draftShapeReason } from "@/lib/draft-normalizer";
import { cumulativeBudget, mexicoHour } from "@/lib/ai-call-budget";
import { fetchAllOfficialSources, officialSourceStatus } from "@/lib/official-feeds.server";
import { isNonArticleUrl, DISABLED_FEEDS } from "@/lib/feed-registry";
import { recordUsable, resetSourceHealth, sourceHealthSnapshot, sourceHealthAlerts } from "@/lib/source-health";
import {
  validateArticleShape,
  writeSourceArticleWithoutAi,
  ARTICLE_MAX_PARAGRAPHS,
} from "@/lib/non-ai-news-writer.server";
import { verifyFacts, verificationTag, extraVerificationReason } from "@/lib/news-verification.server";
import { isPriorityContext, unsupportedCategoryReason, excludedTopicReason } from "@/lib/editorial-context";
import { resolveCover } from "@/lib/cover-image.server";
import { fallbackCoverUrl } from "@/lib/cover-fallback";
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
// primero se intenta con material de las últimas 24 h y, si no hay nada nuevo
// en esa categoría, se amplía la ventana hasta 48 h como máximo.
const FRESH_HOURS_STRICT = 24;
// Hasta 36 h sólo para análisis, declaraciones o seguimiento todavía vigente.
const FRESH_HOURS_MAX = 36;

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

const MAX_CANDIDATES = 60;

const runStats = {
  candidates: 0,
  rejected: 0,
  duplicates: 0,
  sentToAi: 0,
  published: 0,
  review: 0,
  aiCalls: 0,
  priority: 0,
  /** Candidatos corregidos automáticamente (imagen, categoría, entradilla…). */
  repaired: 0,
  topPriority: null as string | null,
  failureKind: null as string | null,
  reasons: [] as string[],
};

/** Destino exacto de cada candidato del ciclo (bitácora completa). */
let ledger = new CandidateLedger();

/** Borradores recibidos de la IA en el ciclo, persistidos uno a uno. */
let draftRecords: Array<Record<string, unknown>> = [];
async function saveDraft(logId: string | undefined, rec: Record<string, unknown>) {
  const i = draftRecords.findIndex((d) => d.id === rec.id);
  if (i >= 0) draftRecords[i] = { ...draftRecords[i], ...rec, validated_at: new Date().toISOString() };
  else draftRecords.push({ ...rec, received_at: new Date().toISOString() });
  if (!logId) return;
  try {
    await supabaseAdmin.from("news_run_log").update({ drafts: draftRecords } as never).eq("id", logId);
  } catch (e) {
    console.error("[generate-news] no se pudo guardar el borrador", e);
  }
}

/** Llamadas de IA ya consumidas hoy (día editorial de Ciudad de México). */
async function aiCallsUsedToday(): Promise<number> {
  const mxNow = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Mexico_City" }));
  const offsetMs = Date.now() - mxNow.getTime();
  const mxMidnight = new Date(mxNow);
  mxMidnight.setHours(0, 0, 0, 0);
  const dayStart = new Date(mxMidnight.getTime() + offsetMs).toISOString();
  const { data } = await supabaseAdmin
    .from("news_run_log")
    .select("ai_calls")
    .gte("started_at", dayStart)
    .limit(200);
  return (data ?? []).reduce((sum: number, r: any) => sum + (r.ai_calls ?? 0), 0);
}

/**
 * Motivo de descarte GRAVE, o null si el candidato puede generarse.
 * La falta de imagen ya no descarta: se publica con respaldo visual.
 */
function preflight(item: RealNewsItem): string | null {
  const text = `${item.title} ${item.description ?? ""}`;
  if (!item.link || !isValidSourceUrl(item.link) || isSearchEngineHost(item.link))
    return "sin URL de fuente original válida";
  if (EXCLUDED_TOPIC.test(text)) return "tema excluido (femenil / Liga de Expansión)";
  if (hasForbiddenPublicationText(text)) return "texto prohibido en la fuente";
  if (NAV_FRAGMENT.test(text)) return "fragmento de navegación o minuto a minuto";
  if (looksEnglish(item.title)) return "titular en inglés";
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
    const { data: byUrl } = await supabaseAdmin
      .from("articles")
      .select("source_url")
      .in("source_url", [item.link, canonical])
      .limit(1);
    if (byUrl && byUrl.length > 0) return false;
  }

  // Duplicado SEMÁNTICO: mismo hecho central en las últimas 24 h. Mencionar de
  // nuevo a un club o jugador NO es un duplicado: previa, alineaciones,
  // resultado, declaraciones, lesiones o sanciones son noticias distintas.
  const key = normalizedTitleKey(item.title);
  const { data: recent } = await supabaseAdmin
    .from("articles")
    .select("title")
    .gte("published_at", new Date(Date.now() - DUPLICATE_HOURS * 3600_000).toISOString())
    .limit(400);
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
// 2) filtros deterministas, dedupe y extracción ANTES de gastar IA
// 3) máximo dos candidatos y UNA sola llamada de IA en lote
// 4) validación local y publicación (máx. 2 por ciclo, 6 automáticas al día)
// ─────────────────────────────────────────────────────────────────────────

/** Prioridad editorial de las secciones. */
const EDITORIAL_ORDER = ["futbol", "formula-1", "nba", "nfl", "tenis", "motogp", "historias"];
const MAX_PER_CYCLE = 3;
/** Meta operativa 12–18 notas; máximo posible 24 (8 llamadas × 3 notas). */
const MAX_AUTO_PER_DAY = 24;
export const DAILY_TARGET_MIN = 12;
export const DAILY_TARGET_MAX = 18;
/** Tope real de llamadas de IA por día (zona horaria de Ciudad de México). */
const MAX_AI_CALLS_PER_DAY = 8;
/**
 * La puntuación editorial ORDENA los candidatos; no excluye noticias válidas.
 * Sólo se descarta la puntuación negativa (señal de contenido irrelevante).
 */
const MIN_AI_SCORE = 0;

/**
 * Reserva ATÓMICA de una llamada de IA contra la bitácora existente
 * (news_run_log). Devuelve false cuando ya se agotaron las ocho del día.
 */
async function reserveAiCall(logId?: string): Promise<boolean> {
  if (!logId) return false;
  const { data, error } = await (supabaseAdmin as any).rpc("reserve_news_ai_call", {
    p_log_id: logId,
    p_limit: MAX_AI_CALLS_PER_DAY,
  });
  if (error) {
    console.error("[generate-news] no se pudo reservar la llamada de IA", error);
    return false;
  }
  return data === true;
}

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

async function autoPublishedToday(): Promise<number> {
  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  const { count } = await supabaseAdmin
    .from("articles")
    .select("id", { count: "exact", head: true })
    .eq("status", "published" as never)
    .not("source_url", "is", null)
    .gte("published_at", start.toISOString());
  return count ?? 0;
}

/**
 * Candidatos ya descartados (duplicados o bloqueos graves) en las últimas
 * 24 horas. Se leen de la bitácora existente: un candidato suprimido no vuelve
 * a competir ni a gastar procesamiento en cada ciclo.
 */
let suppressedCanonicals = new Set<string>();

/** Imagen institucional de respaldo: la imagen nunca bloquea una nota válida. */
export function fallbackImageFor(category: string): string {
  return fallbackCoverUrl(category);
}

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
        if ((c?.outcome === "duplicate" || c?.outcome === "rejected_pre_ai") && c?.source) {
          out.add(normalizeCanonical(String(c.source)));
        }
      }
    } catch {
      /* detalle antiguo en texto plano */
    }
  }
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
  // Sin imagen utilizable se continúa con el respaldo institucional.
  const safe = sanitizeArticleImageUrl(item.image);
  const candidate = { ...item, image: safe ?? fallbackImageFor(category) };
  if (!safe) {
    runStats.repaired += 1;
    (candidate as any).imageIsFallback = true;
  }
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
    ledger.record(candidate.title, dup ? "duplicate" : "rejected_pre_ai", evaluation.reasons, candidate.link);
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
    ledger.record(candidate.title, "rejected_pre_ai", [bad], candidate.link);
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
): Promise<ScoredCandidate[]> {
  const pool: ScoredCandidate[] = [];
  const seen = new Set<string>();
  // Diversidad de medios: ningún dominio aporta más de dos candidatos por ciclo.
  const perHost = new Map<string, number>();
  const hostFull = (item: RealNewsItem) => {
    const host = (() => {
      try {
        return new URL(item.link).hostname.replace(/^www\./, "");
      } catch {
        return item.source;
      }
    })();
    return { host, full: (perHost.get(host) ?? 0) >= 2 };
  };

  const consider = async (category: string, raw: RealNewsItem, maxHours: number) => {
    if (!raw.link || seen.has(raw.link)) return;
    seen.add(raw.link);
    const h = hostFull(raw);
    if (h.full) return;
    const ok = await acceptCandidate(category, raw, maxHours);
    if (!ok) return;
    perHost.set(h.host, (perHost.get(h.host) ?? 0) + 1);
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
    // Prioridad CON CONTEXTO: un nombre no basta (filiales, femenil,
    // juveniles, baloncesto u otros deportes nunca son prioritarios).
    score.priority = score.priority && isPriorityContext(text, { championsFixtures });
    if (score.priority) runStats.priority += 1;
    pool.push({ category, item: ok, score, ageHours });
  };

  // CAPTACIÓN DIRECTA (RSS o página índice oficial) de todo el registro de
  // fuentes, con caché por prioridad y sin IA. Es el mecanismo principal: el
  // buscador general queda sólo como respaldo. Una fuente caída no detiene el
  // ciclo, se anota en la tabla de salud de fuentes y se continúa.
  try {
    const officialDirect = await fetchAllOfficialSources({ skipUrls: suppressedCanonicals });
    // Primero las últimas 24 h; si falta material, se amplía hasta 36 h.
    for (const maxHours of [FRESH_HOURS_STRICT, FRESH_HOURS_MAX]) {
      for (const raw of officialDirect) {
        if (pool.length >= max || runStats.candidates >= MAX_CANDIDATES) break;
        await consider((raw as any).category ?? "futbol", raw as RealNewsItem, maxHours);
      }
      if (pool.length >= max) break;
    }
  } catch (err) {
    console.error("[generate-news] captación directa falló", err);
  }

  // Respaldo: buscador general y ESPN, sólo si las fuentes directas no llenaron.
  for (const maxHours of [FRESH_HOURS_STRICT, FRESH_HOURS_MAX]) {
    if (pool.length >= max) break;
    for (const category of EDITORIAL_ORDER) {
      if (pool.length >= max || runStats.candidates >= MAX_CANDIDATES) break;

      const espn = await fetchEspnNews(category);
      espn.sort((a, b) => Date.parse(b.publishedAt ?? "0") - Date.parse(a.publishedAt ?? "0"));
      for (const raw of espn) {
        if (pool.length >= max || runStats.candidates >= MAX_CANDIDATES) break;
        await consider(category, raw, maxHours);
      }

      // Fuentes oficiales prioritarias (mismo cron, misma captación): pasan
      // por todos los controles de duplicados, calidad y vigencia.
      if (category === "futbol") {
        for (const q of OFFICIAL_PRIORITY_QUERIES) {
          if (pool.length >= max || runStats.candidates >= MAX_CANDIDATES) break;
          const official = await fetchRealNewsItems(q, 3, { officialOnly: false });
          for (const raw of official) {
            if (pool.length >= max || runStats.candidates >= MAX_CANDIDATES) break;
            await consider(category, raw, maxHours);
          }
        }
      }

      for (const q of (CATEGORY_QUERIES[category] ?? []).slice(0, 3)) {
        if (pool.length >= max || runStats.candidates >= MAX_CANDIDATES) break;
        const items = await fetchRealNewsItems(q, 6, { officialOnly: false });
        for (const raw of items) {
          if (pool.length >= max || runStats.candidates >= MAX_CANDIDATES) break;
          await consider(category, raw, maxHours);
        }
      }
    }
  }

  // Selección determinista: mejor puntuación editorial primero.
  pool.sort((a, b) => b.score.score - a.score.score);
  return pool;
}

async function runCycle(limit = MAX_PER_CYCLE, logId?: string) {
  const created: string[] = [];
  runStats.candidates = 0;
  runStats.rejected = 0;
  runStats.duplicates = 0;
  runStats.sentToAi = 0;
  runStats.reasons = [];
  runStats.aiCalls = 0;
  runStats.published = 0;
  runStats.review = 0;
  runStats.priority = 0;
  runStats.repaired = 0;
  runStats.topPriority = null;
  runStats.failureKind = null;
  ledger = new CandidateLedger();
  draftRecords = [];
  resetSourceHealth();

  const already = await autoPublishedToday();
  const room = Math.min(limit, MAX_PER_CYCLE, Math.max(0, MAX_AUTO_PER_DAY - already));
  if (room === 0) {
    runStats.failureKind = "tope diario";
    runStats.reasons.push(`tope diario alcanzado (${MAX_AUTO_PER_DAY} notas automáticas)`);
    return created;
  }

  suppressedCanonicals = await loadSuppressedCanonicals();
  const championsFixtures = await championsFixtureDates();
  const clasicoAt = await clasicoFixtureDate();

  // Se recogen más candidatos de los necesarios: algunos no tendrán cuerpo
  // aprovechable y se descartan sin coste de IA. La lista llega ordenada por
  // puntuación editorial determinista (clubes, jugadores, Champions, frescura).
  const collected = (await collectCandidates(room * 4, championsFixtures, clasicoAt)).filter(
    (p) => p.score.score >= MIN_AI_SCORE,
  );
  // Llamadas 7 y 8: el lote se forma SÓLO con prioritarios válidos; nunca se
  // completa con notas normales. Sin prioritarios, la llamada se conserva.
  const usedBefore = await aiCallsUsedToday();
  const isPri = (p: ScoredCandidate) =>
    p.score.priority &&
    isReservedPriority(`${p.item.title} ${p.item.description ?? ""}`, { championsFixtures });
  const picked = selectBatchForCall(collected, {
    usedToday: usedBefore,
    generalCalls: AI_CALLS_GENERAL,
    max: collected.length,
    isPriority: isPri,
  });
  if (usedBefore >= AI_CALLS_GENERAL && picked.length === 0 && collected.length > 0) {
    for (const p of collected) ledger.update(p.item.title, "skipped_reserved_call", ["llamadas 7 y 8 sólo para prioritarios"]);
    runStats.failureKind = "llamadas reservadas a temas prioritarios";
    runStats.reasons.push("las llamadas 7 y 8 están reservadas a candidatos prioritarios");
    return created;
  }
  if (picked.length === 0) {
    runStats.failureKind = "sin candidatos";
    runStats.reasons.push(`ningún candidato supera la puntuación mínima (${MIN_AI_SCORE})`);
    return created;
  }

  // Material real del medio: se extrae ANTES de la llamada de IA; sin cuerpo
  // aprovechable el candidato se descarta sin gastar créditos.
  const batch: BatchCandidate[] = [];
  const ctxById = new Map<
    string,
    {
      category: string;
      item: RealNewsItem;
      sourceText: string;
      score: EditorialScore;
      ageHours: number | null;
      kind: string;
    }
  >();
  for (const p of picked) {
    const title = cleanTitleSource(p.item.title);
    const description = scrubSourceMentions(decodeEntities(p.item.description || ""));
    if (batch.length >= room) break;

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
      maxParagraphs: ARTICLE_MAX_PARAGRAPHS,
      feedDescription: (p.item as any).feedDescription ?? p.item.description,
    });
    const paragraphs = summary?.paragraphs ?? [];
    const format = summary?.format ?? null;
    if (!format || paragraphs.length === 0) {
      runStats.rejected += 1;
      const why = summary?.reason ?? "sin cuerpo legible";
      ledger.record(title, "rejected_pre_ai", [why], p.item.link);
      runStats.reasons.push(`${why} (${summary?.chars ?? 0} car., ${summary?.facts ?? 0} hechos): ${title.slice(0, 60)}`);
      continue;
    }
    if ((p.item as any).feedId) recordUsable(String((p.item as any).feedId), summary?.method ?? undefined);
    const id = `c${batch.length + 1}`;
    ctxById.set(id, {
      category: p.category,
      item: p.item,
      sourceText: paragraphs.join("\n\n"),
      score: p.score,
      ageHours: p.ageHours,
      kind: pre.kind,
    });
    batch.push({
      id,
      title,
      description,
      // Sólo los hechos esenciales: no se envían cuerpos completos a la IA.
      sourceName: prettySourceName(p.item.source, p.item.link),
      paragraphs: paragraphs.slice(0, 8),
      kind: pre.kind,
      eventState: pre.state,
      eventAt: pre.eventAt,
      format,
    });
  }
  if (batch.length === 0) {
    runStats.failureKind =
      runStats.candidates === 0
        ? "sin candidatos"
        : runStats.duplicates >= runStats.rejected
          ? "todos duplicados"
          : "sin material aprovechable";
    runStats.reasons.push("sin candidatos nuevos con material aprovechable");
    return created;
  }
  runStats.sentToAi = batch.length;

  // Reserva de llamadas: las dos últimas del día (7 y 8) quedan sólo para
  // temas prioritarios (América, Chivas, Real Madrid, Barcelona, Champions en
  // jornada o los jugadores prioritarios ya configurados).
  const usedToday = await aiCallsUsedToday();
  // Prioridad ESTRICTA para las llamadas 7 y 8: América, Chivas, Real Madrid,
  // Barcelona, Champions en jornada activa o los jugadores prioritarios.
  // TODOS los candidatos del lote deben ser prioritarios para usar 7 u 8.
  const batchHasPriority = [...ctxById.values()].every(
    (c) =>
      c.score.priority &&
      isReservedPriority(`${c.item.title} ${c.item.description ?? ""}`, { championsFixtures }),
  );
  const hourMx = mexicoHour();
  const gate = canSpendAiCall(usedToday, batchHasPriority, { hourMx });
  if (!gate.allowed) {
    runStats.sentToAi = 0;
    const outcome = gate.reason === "skipped_reserved_call" ? "skipped_reserved_call" : "skipped_daily_cap";
    for (const b of batch) ledger.update(b.title, outcome);
    runStats.failureKind =
      gate.reason === "skipped_reserved_call"
        ? "llamadas reservadas a temas prioritarios"
        : gate.reason === "skipped_hour_budget"
          ? "presupuesto de la franja horaria"
          : "tope de llamadas de IA";
    runStats.reasons.push(
      gate.reason === "skipped_reserved_call"
        ? "las llamadas 7 y 8 están reservadas a candidatos prioritarios"
        : gate.reason === "skipped_hour_budget"
          ? `presupuesto horario agotado (${usedToday}/${gate.budget} hasta las ${hourMx}:59 en Ciudad de México)`
          : `tope diario de llamadas de IA alcanzado (${MAX_AI_CALLS_PER_DAY})`,
    );
    return created;
  }

  // Reserva atómica del presupuesto diario ANTES de contactar a la IA.
  if (!(await reserveAiCall(logId))) {
    runStats.sentToAi = 0;
    runStats.failureKind = "tope de llamadas de IA";
    runStats.reasons.push(`tope diario de llamadas de IA alcanzado (${MAX_AI_CALLS_PER_DAY})`);
    return created;
  }
  runStats.aiCalls = 1;
  // Sólo tras la reserva atómica se marcan como enviados.
  for (const c of ctxById.values()) ledger.update(c.item.title, "sent_to_ai");

  // ÚNICA llamada de IA del ciclo (hasta tres candidatos, un objeto por nota).
  // Sin reintentos: una respuesta fallida termina el ciclo.
  const rewritten = await rewriteBatch(batch);
  if (rewritten.length === 0) {
    runStats.failureKind = "falló la IA";
    runStats.reasons.push("la redacción en lote no devolvió texto utilizable");
    return created;
  }

  // Elementos enviados que la IA NO devolvió (respuesta incompleta o notas
  // descartadas por formato): también reciben estado individual.
  const returnedIds = new Set(rewritten.map((r) => r.id));
  for (const item of batch) {
    if (returnedIds.has(item.id)) continue;
    const missingTitle = ctxById.get(item.id)?.item.title ?? item.title;
    ledger.update(missingTitle, "parse_error", [
      "la IA no devolvió esta nota en la respuesta del lote",
    ]);
    runStats.reasons.push(`sin respuesta de la IA: ${missingTitle.slice(0, 60)}`);
  }

  for (const draft of rewritten) {
    // REGISTRO INDIVIDUAL OBLIGATORIO: ningún elemento del lote puede quedar
    // sin estado final. El bloque finally garantiza el registro incluso si la
    // validación lanza una excepción o el contexto no existe.
    let settled = false;
    const ctx0 = ctxById.get(draft.id);
    // La bitácora se actualiza con el TITULAR ORIGINAL del candidato: la IA
    // reescribe el titular y antes se creaba una entrada nueva sin cerrar la
    // anterior.
    const entryTitle = ctx0?.item.title ?? draft.title ?? `sin título (${draft.id})`;
    const settle = (outcome: "published" | "pending_post_ai" | "rejected_post_ai" | "duplicate" | "parse_error", why: string[] = []) => {
      settled = true;
      ledger.update(entryTitle, outcome, why);
      void saveDraft(logId, { id: draft.id, candidate: entryTitle, status: outcome, reasons: why });
    };
    try {
    const ctx = ctx0;
    if (!ctx) {
      settle("parse_error", [`la IA devolvió un identificador desconocido (${draft.id})`]);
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
    const dedupText = reduceCopiedSentences(draft.content, ctx.sourceText);
    if (dedupText.substantial) reasons.push("copia sustancial de la fuente");
    if (dedupText.removed > 0) runStats.repaired += 1;
    draft.content = dedupText.content;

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
      ...validateAiDraft(draft, { declaredCategory: ctx.category, sourceText: ctx.sourceText }),
    );
    const quality = reviewArticleQuality({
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
    const finalCategory = decision.category ?? detectSportCategory(clean.content) ?? ctx.category;
    if (!decision.confident && decision.category !== ctx.category) {
      reasons.push("categoría ambigua: requiere revisión");
    }
    const unsupported = unsupportedCategoryReason(`${clean.title} ${clean.excerpt} ${clean.content.slice(0, 1600)}`);
    if (unsupported) reasons.push(unsupported);

    const intendedArticleType = isBreakingEligible(ctx.ageHours)
      ? "breaking"
      : ctx.kind === "resultado"
        ? "resultado"
        : ctx.kind === "analisis"
          ? "opinion"
          : "noticia";
    const review = reviewPublication({
      ...clean,
      source: source.source,
      sourceUrl: source.link,
      sourceText: ctx.sourceText,
      category: finalCategory,
      automatic: true,
      articleType: intendedArticleType,
    });
    reasons.push(...review.reasons);

    // Tres párrafos informativos = nota breve (no bloquea si tiene hechos,
    // fuente y contexto). Sólo bloquea por debajo de tres párrafos.
    const shapeReason = draftShapeReason(normalizeGeneratedDraft(review.clean));
    if (shapeReason) reasons.push(shapeReason);
    const shape = validateArticleShape(review.clean.content);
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
    // Una fuente original confiable basta salvo resultados sin fuente oficial,
    // versiones contradictorias, acusaciones graves o rumores de fichaje.
    const extra = extraVerificationReason({
      text: `${clean.title} ${clean.excerpt} ${clean.content}`,
      official: isOfficialSource(source.link) || isOfficialPriorityUrl(source.link),
      trusted: TRUSTED_MEDIA.test(source.link) || !!(source as any).feedId,
      verification,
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

    // Autoevaluación estructurada devuelta en la misma llamada de IA.
    const failed = failedFlags(draft.assessment);
    if (failed.length > 0) reasons.push(`autoevaluación negativa: ${failed.join(", ")}`);

    // Originalidad real: sin frases genéricas de relleno.
    if (CLICHE_RX.test(`${review.clean.title} ${review.clean.excerpt} ${review.clean.content}`)) {
      reasons.push("frases genéricas de relleno");
    }

    const validSource = isValidSourceUrl(source.link) && !isSearchEngineHost(source.link);
    if (!validSource) reasons.push("Falta la URL original del medio.");

    // Imagen: nunca bloquea. Con foto del medio se acredita al medio; sin ella
    // se usa el respaldo institucional acreditado a DelDeporte.
    // Imagen principal de la MISMA página original, validada y guardada en el
    // almacenamiento propio; sin imagen válida, respaldo neutral.
    const cover = await resolveCover({
      pageUrl: source.link,
      category: finalCategory,
      credit: prettySourceName(source.source, source.link),
    });
    const usesFallback = cover.image_status !== "stored";
    const imageUrl = cover.image_url;
    const imageCredit = cover.image_credit;

    const canPublish = AUTO_PUBLISH && reasons.length === 0;
    const baseSlug = slugify(review.clean.title || clean.title);
    const slug = `${baseSlug}-${Date.now().toString(36).slice(-5)}-${Math.random().toString(36).slice(2, 6)}`;
    const nowIso = new Date().toISOString();

    // "Última hora" sólo si la fuente publicó hace menos de 3 horas; el resto
    // usa el género que corresponde al contenido.
    const articleType = intendedArticleType;

    const { error } = await supabaseAdmin.from("articles").insert({
      slug,
      title: review.clean.title || cleanEditorialField(clean.title),
      excerpt: cleanEditorialField(review.clean.excerpt),
      content: review.clean.content,
      category: finalCategory as never,
      article_type: articleType as never,
      image_url: imageUrl,
      author: "Redacción DelDeporte",
      status: (canPublish ? "published" : "review") as never,
      review_reason: canPublish
        ? null
        : (reasons.length ? reasons.join(" ") : "modo seguro: revisión editorial previa").slice(0, 600),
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
      image_caption: usesFallback
        ? "Imagen institucional de DelDeporte"
        : `${review.clean.title || clean.title}. Imagen difundida por ${imageCredit}.`.slice(0, 300),
      needs_source_review: !validSource,
      content_modified_at: nowIso,
      featured: false,
    } as never);

    if (error) {
      console.error("insert failed", error);
      settle("rejected_post_ai", [`no se pudo guardar la nota: ${error.message ?? "error de base de datos"}`]);
      runStats.reasons.push(`error al guardar: ${draft.title.slice(0, 60)}`);
      continue;
    }
    if (canPublish) {
      runStats.published += 1;
      settle("published");
      if (!runStats.topPriority && ctx.score.subject) runStats.topPriority = ctx.score.subject;
      created.push(slug);
    } else {
      runStats.review += 1;
      settle("pending_post_ai", reasons);
      runStats.reasons.push(`pendiente de revisión (${slug}): ${reasons.join(" ")}`);
    }
    } catch (err) {
      settle("rejected_post_ai", [`error inesperado al validar: ${String((err as Error)?.message ?? err).slice(0, 120)}`]);
    } finally {
      if (!settled) {
        ledger.update(entryTitle, "rejected_post_ai", ["el resultado terminó sin estado explícito"]);
      }
    }
  }

  if (runStats.published === 0 && runStats.review > 0) runStats.failureKind = "falló la calidad";

  return created;
}


/**
 * CICLO ESPECIAL AMÉRICA – CHIVAS.
 * Revisa únicamente los candidatos recientes (72 h) ya captados sobre el
 * Clásico Nacional: no consulta fuentes nuevas, no recorre la cola histórica,
 * usa como máximo UNA llamada de IA (que cuenta dentro del tope diario) y
 * publica como máximo una nota con ángulo posterior vigente.
 */
async function runClasicoCycle(logId?: string) {
  const created: string[] = [];
  ledger = new CandidateLedger();
  runStats.candidates = 0;
  runStats.rejected = 0;
  runStats.duplicates = 0;
  runStats.sentToAi = 0;
  runStats.reasons = [];
  runStats.aiCalls = 0;
  runStats.published = 0;
  runStats.review = 0;
  runStats.priority = 0;
  runStats.repaired = 0;
  runStats.topPriority = "Clásico Nacional";
  runStats.failureKind = null;

  const clasicoAt = await clasicoFixtureDate();
  const since = new Date(Date.now() - 72 * 3600_000).toISOString();

  const { data: rows } = await supabaseAdmin
    .from("articles")
    .select(
      "id, slug, title, excerpt, content, category, image_url, image_credit, image_caption, source, source_url, created_at, published_at",
    )
    .eq("status", "review" as never)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(150);

  // Ángulos ya publicados en las últimas 72 h: no se repiten.
  const { data: publishedRows } = await supabaseAdmin
    .from("articles")
    .select("title")
    .eq("status", "published" as never)
    .gte("published_at", since)
    .limit(200);
  const publishedKeys = new Set(
    (publishedRows ?? [])
      .map((r: any) => String(r.title ?? ""))
      .filter((t) => isClasicoTopic(t))
      .map((t) => normalizedTitleKey(t)),
  );

  const batch: BatchCandidate[] = [];
  const ctxById = new Map<string, any>();

  for (const r of (rows ?? []) as any[]) {
    if (batch.length >= 3) break;
    const head = `${r.title ?? ""} ${r.excerpt ?? ""}`;
    const full = `${head} ${String(r.content ?? "").slice(0, 1500)}`;
    if (!mentionsClasicoClub(head) || !isClasicoTopic(full)) continue;
    runStats.candidates += 1;

    if (!isValidSourceUrl(r.source_url) || isSearchEngineHost(String(r.source_url ?? ""))) {
      runStats.rejected += 1;
      runStats.reasons.push(`falta de fuente verificable: ${String(r.title).slice(0, 60)}`);
      continue;
    }
    const win = clasicoWindow(full, { eventAt: clasicoAt });
    if (win.phase === "fuera") {
      runStats.rejected += 1;
      runStats.reasons.push(`antigüedad fuera de la ventana del Clásico: ${String(r.title).slice(0, 60)}`);
      continue;
    }
    if (!win.allowScoreOnly && isScoreOnlyAngle(full)) {
      runStats.rejected += 1;
      runStats.reasons.push(`sólo repite el marcador, sin ángulo posterior: ${String(r.title).slice(0, 60)}`);
      continue;
    }
    if (publishedKeys.has(normalizedTitleKey(String(r.title ?? "")))) {
      runStats.rejected += 1;
      runStats.duplicates += 1;
      runStats.reasons.push(`ángulo ya publicado: ${String(r.title).slice(0, 60)}`);
      continue;
    }

    const paragraphs = String(r.content ?? "")
      .split(/\n\n+/)
      .map((p: string) => p.trim())
      .filter(Boolean);
    if (paragraphs.length < 3) {
      runStats.rejected += 1;
      runStats.reasons.push(`material insuficiente: ${String(r.title).slice(0, 60)}`);
      continue;
    }

    const id = `k${batch.length + 1}`;
    ctxById.set(id, { row: r, sourceText: paragraphs.join("\n\n"), phase: win.phase });
    batch.push({
      id,
      title: cleanTitleSource(String(r.title ?? "")),
      description: String(r.excerpt ?? ""),
      sourceName: prettySourceName(r.source, r.source_url),
      paragraphs: paragraphs.slice(0, 8),
      kind: win.phase === "previa" ? "previa" : "analisis",
      eventState: win.phase === "previa" ? "programado" : "finalizado",
      eventAt: clasicoAt,
    });
  }

  if (batch.length === 0) {
    runStats.failureKind = runStats.candidates === 0 ? "sin candidatos" : "sin material aprovechable";
    runStats.reasons.push("sin candidatos válidos del Clásico en las últimas 72 horas");
    return created;
  }
  runStats.sentToAi = batch.length;

  if (!(await reserveAiCall(logId))) {
    runStats.sentToAi = 0;
    runStats.failureKind = "tope de llamadas de IA";
    runStats.reasons.push(`tope diario de llamadas de IA alcanzado (${MAX_AI_CALLS_PER_DAY})`);
    return created;
  }
  runStats.aiCalls = 1;

  const rewritten = await rewriteBatch(batch);
  if (rewritten.length === 0) {
    runStats.failureKind = "falló la IA";
    runStats.reasons.push("la redacción del Clásico no devolvió texto utilizable");
    return created;
  }

  for (const draft of rewritten) {
    if (runStats.published >= 1) break; // máximo una nota por ejecución especial
    const ctx = ctxById.get(draft.id);
    if (!ctx) continue;
    const row = ctx.row;

    const reasons: string[] = [];
    const normalized = normalizeGeneratedDraft(draft);
    if (!normalized.ok) reasons.push(normalized.reason ?? "entradilla irreparable");
    draft.title = normalized.title;
    draft.content = normalized.content;
    draft.excerpt = normalized.excerpt;
    const excerpt = normalized.excerpt;
    const quality = reviewArticleQuality({ title: draft.title, excerpt, content: draft.content });
    if (!quality.ok) reasons.push(issuesToText(quality.issues));
    const clean = quality.clean;

    const review = reviewPublication({
      ...clean,
      source: row.source,
      sourceUrl: row.source_url,
      sourceText: ctx.sourceText,
      category: "futbol",
      automatic: true,
      articleType: "noticia",
    });
    reasons.push(...review.reasons);

    const shapeReason = draftShapeReason(normalizeGeneratedDraft(review.clean));
    if (shapeReason) reasons.push(shapeReason);
    const shape = validateArticleShape(review.clean.content);
    if (!shape.ok) reasons.push(`Forma del artículo: ${shape.reason}`);
    const failed = failedFlags(draft.assessment);
    if (failed.length > 0) reasons.push(`autoevaluación negativa: ${failed.join(", ")}`);
    if (CLICHE_RX.test(`${review.clean.title} ${review.clean.excerpt} ${review.clean.content}`)) {
      reasons.push("frases genéricas de relleno");
    }
    const post = await checkTemporal({
      title: review.clean.title || clean.title,
      description: review.clean.excerpt,
      body: review.clean.content,
    });
    if (!post.ok) reasons.push(...post.reasons);
    if (isScoreOnlyAngle(`${review.clean.title} ${review.clean.excerpt} ${review.clean.content}`)) {
      reasons.push("la nota sólo repite el marcador");
    }
    const imageCredit = row.image_credit ?? (row.image_url ? prettySourceName(row.source, row.source_url) : null);
    if (!row.image_url || !imageCredit) reasons.push("imagen sin crédito verificable");

    const canPublish = AUTO_PUBLISH && reasons.length === 0;
    const nowIso = new Date().toISOString();
    const finalTitle = review.clean.title || cleanEditorialField(clean.title);

    const { error } = await supabaseAdmin
      .from("articles")
      .update({
        title: finalTitle,
        excerpt: cleanEditorialField(review.clean.excerpt),
        content: review.clean.content,
        article_type: "noticia" as never,
        author: "Redacción DelDeporte",
        status: (canPublish ? "published" : "review") as never,
        review_reason: canPublish ? null : reasons.join(" ").slice(0, 600),
        image_credit: imageCredit,
        image_caption: row.image_url
          ? `${finalTitle}. Imagen difundida por ${imageCredit}.`.slice(0, 300)
          : null,
        published_at: canPublish ? nowIso : row.published_at,
        content_modified_at: nowIso,
      } as never)
      .eq("id", row.id);

    if (error) {
      console.error("clasico update failed", error);
      continue;
    }
    if (canPublish) {
      runStats.published += 1;
      created.push(String(row.slug));
    } else {
      runStats.review += 1;
      runStats.reasons.push(`pendiente de revisión (${row.slug}): ${reasons.join(" ")}`);
    }
  }

  if (runStats.published === 0 && runStats.review > 0) runStats.failureKind = "falló la calidad";
  return created;
}

async function purgeBadImages() {
  const { data: rows, error } = await supabaseAdmin
    .from("articles")
    .select("id, image_url");
  if (error) return { ok: false, error: error.message };
  let deleted = 0;
  for (const r of rows ?? []) {
    if (!sanitizeArticleImageUrl(r.image_url)) {
      const { error: derr } = await supabaseAdmin.from("articles").delete().eq("id", r.id);
      if (!derr) deleted += 1;
    }
  }
  return { ok: true, deleted, total: rows?.length ?? 0 };
}

/**
 * Ventana horaria (hora de Ciudad de México). El cron corre cada 30 min;
 * de 6:00 a 23:59 se ejecuta siempre y en la madrugada sólo cada dos horas.
 */
function withinSchedule(now = new Date()): boolean {
  const mx = new Date(now.toLocaleString("en-US", { timeZone: "America/Mexico_City" }));
  const h = mx.getHours();
  const m = mx.getMinutes();
  if (h >= 6) return true;
  return h % 2 === 0 && m < 30;
}

/** Ejecuta el ciclo dejando siempre un registro en news_run_log. */
async function executeAndLog(limit: number, mode: "normal" | "clasico" = "normal") {
  const startedAt = new Date().toISOString();
  const { data: logRow } = await supabaseAdmin
    .from("news_run_log")
    .insert({ started_at: startedAt } as never)
    .select("id")
    .maybeSingle();
  const logId = (logRow as any)?.id as string | undefined;

  let created: string[] = [];
  let errorText: string | null = null;
  try {
    created = mode === "clasico" ? await runClasicoCycle(logId) : await runCycle(limit, logId);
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
    await supabaseAdmin
      .from("news_run_log")
      .update({
        finished_at: new Date().toISOString(),
        candidates: runStats.candidates,
        rejected: runStats.rejected,
        duplicates: runStats.duplicates,
        sent_to_ai: runStats.sentToAi,
        published: runStats.published,
        pending: runStats.review,
        priority_candidates: runStats.priority,
        ai_calls: runStats.aiCalls,
        top_priority: runStats.topPriority,
        failure_kind: errorText ? "falló la captación" : runStats.failureKind,
        error: errorText,
        outcome,
        detail: ledger.entries.length
          ? ledger.summary({
              sent: runStats.sentToAi,
              aiCalls: runStats.aiCalls,
              aiLimit: MAX_AI_CALLS_PER_DAY,
              hourBudget: cumulativeBudget(mexicoHour()),
              officialSources: Object.fromEntries(officialSourceStatus),
              sources: sourceHealthSnapshot(),
              sourceAlerts: sourceHealthAlerts(sourceHealthSnapshot()),
              disabledSources: DISABLED_FEEDS.map((f) => ({ name: f.name, reason: f.disabledReason })),
              suppressed: suppressedCanonicals.size,
              repaired: runStats.repaired,
              dailyTarget: `${DAILY_TARGET_MIN}-${DAILY_TARGET_MAX}`,
              reasons: runStats.reasons.slice(0, 10),
            })
          : runStats.reasons.join(" | ").slice(0, 1500),
      } as never)
      .eq("id", logId);
  }

  return { created, outcome, error: errorText };
}

export const Route = createFileRoute("/api/public/hooks/generate-news")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        if (url.searchParams.get("purge") === "1") {
          const result = await purgeBadImages();
          return Response.json(result);
        }
        const limit = Math.max(1, Math.min(MAX_PER_CYCLE, Number(url.searchParams.get("limit") ?? String(MAX_PER_CYCLE))));
        const forced = url.searchParams.get("force") === "1";
        // Ejecución especial América – Chivas: sólo candidatos ya captados.
        if (url.searchParams.get("clasico") === "1") {
          const special = await executeAndLog(1, "clasico");
          return Response.json({ ok: !special.error, ...special, stats: { ...runStats } });
        }
        if (!forced && !withinSchedule()) {
          return Response.json({ ok: true, skipped: "fuera de la ventana horaria", created: [] });
        }
        const res = await executeAndLog(limit);
        return Response.json({ ok: !res.error, ...res, stats: { ...runStats } });
      },
      POST: async ({ request }) => {
        let limit = MAX_PER_CYCLE;
        try {
          const body = (await request.json()) as { limit?: number };
          if (typeof body.limit === "number" && body.limit > 0 && body.limit <= MAX_PER_CYCLE) limit = body.limit;
        } catch {
          /* empty body ok */
        }
        if (!withinSchedule()) {
          return Response.json({ ok: true, skipped: "fuera de la ventana horaria", created: [] });
        }
        const res = await executeAndLog(limit);
        return Response.json({ ok: !res.error, ...res, stats: { ...runStats } });
      },
    },
  },
});
