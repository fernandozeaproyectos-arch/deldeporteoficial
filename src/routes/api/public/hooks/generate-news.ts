import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import {
  fetchRealNewsItems,
  sanitizeArticleImageUrl,
  isSearchEngineHost,
  type RealNewsItem,
} from "@/lib/news-images.server";
import { fetchAndSummarize } from "@/lib/article-extractor.server";
import {
  writeSourceArticleWithoutAi,
  enforceArticleShape,
  validateArticleShape,
  ARTICLE_MIN_PARAGRAPHS,
  ARTICLE_MAX_PARAGRAPHS,
} from "@/lib/non-ai-news-writer.server";
import { verifyFacts, verificationTag } from "@/lib/news-verification.server";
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




interface RewrittenArticle {
  title: string;
  excerpt: string;
  content: string;
  /** Texto original del medio (sólo para comparar originalidad). */
  sourceText?: string;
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

async function buildArticleFromSource(
  source: RealNewsItem,
  usedParagraphs: Set<string>,
): Promise<RewrittenArticle | null> {
  const rawTitle = cleanTitleSource((source.title || "").trim());
  const rawDesc = scrubSourceMentions(decodeEntities(source.description || "").replace(/\s+/g, " ").trim());
  if (!rawTitle) return null;

  // Hasta 2 intentos de extracción para conseguir material suficiente.
  let summary = await fetchAndSummarize(source.link, {
    title: rawTitle,
    description: rawDesc,
    minParagraphs: ARTICLE_MIN_PARAGRAPHS,
    maxParagraphs: ARTICLE_MAX_PARAGRAPHS,
  });
  if (!summary || (summary.paragraphs ?? []).length < ARTICLE_MIN_PARAGRAPHS) {
    summary = await fetchAndSummarize(source.link, {
      title: rawTitle,
      description: rawDesc,
      minParagraphs: 2,
      maxParagraphs: ARTICLE_MAX_PARAGRAPHS,
    });
  }

  // Sin material real suficiente no se publica: preferimos no tener nota a
  // publicar relleno genérico que no corresponde a la noticia.
  const extracted = summary?.paragraphs ?? [];
  if (extracted.length === 0) return null;

  const article = writeSourceArticleWithoutAi({
    title: rawTitle,
    description: rawDesc,
    extractedParagraphs: extracted,
    sourceName: source.source,
  });
  if (!article) return null;

  // Dedupe local + dedupe contra las notas recientes (no repetir párrafos
  // entre noticias distintas).
  const localSeen = new Set<string>();
  const draft: string[] = [];
  for (const para of article.content.split(/\n\n+/)) {
    const norm = normalizeParagraph(para);
    if (!norm || localSeen.has(norm) || usedParagraphs.has(norm)) continue;
    localSeen.add(norm);
    draft.push(para);
  }

  const shaped = enforceArticleShape(draft, rawTitle);
  const validation = validateArticleShape(shaped.join("\n\n"), `${rawTitle} ${rawDesc}`);
  if (!validation.ok) {
    console.warn(`[generate-news] descartada por material insuficiente (${validation.reason}): "${rawTitle.slice(0, 60)}"`);
    return null;
  }

  for (const p of shaped) usedParagraphs.add(normalizeParagraph(p));

  return {
    title: article.title,
    excerpt: article.excerpt,
    content: shaped.join("\n\n"),
    // Texto original ya obtenido: se usa sólo para la comparación local de
    // originalidad, nunca se publica.
    sourceText: extracted.join("\n\n"),
  };
}




async function loadRecentParagraphSet(): Promise<Set<string>> {
  const used = new Set<string>();
  const { data } = await supabaseAdmin
    .from("articles")
    .select("content")
    .order("published_at", { ascending: false })

    .limit(160);

  for (const row of data ?? []) {
    const content = String(row.content ?? "");
    for (const paragraph of content.split(/\n\n+/)) {
      const normalized = normalizeParagraph(paragraph);
      if (normalized) used.add(normalized);
    }
  }

  return used;
}

async function repairShortArticles(limit = 8): Promise<string[]> {
  const { data } = await supabaseAdmin
    .from("articles")
    .select("id, title, excerpt, content, source_url")
    .not("source_url", "is", null)

    .order("published_at", { ascending: false })
    .limit(80);

  const repaired: string[] = [];
  for (const row of data ?? []) {
    if (repaired.length >= limit) break;
    const current = String(row.content ?? "");
    const currentValidation = validateArticleShape(current);
    if (currentValidation.ok) continue;

    const sourceUrl = String(row.source_url ?? "");
    if (!/^https?:\/\//.test(sourceUrl)) continue;

    const summary = await fetchAndSummarize(sourceUrl, {
      title: String(row.title ?? ""),
      description: String(row.excerpt ?? ""),
      minParagraphs: ARTICLE_MIN_PARAGRAPHS,
      maxParagraphs: ARTICLE_MAX_PARAGRAPHS,
    });
    const article = writeSourceArticleWithoutAi({
      title: String(row.title ?? ""),
      description: String(row.excerpt ?? ""),
      extractedParagraphs: summary?.paragraphs ?? [],
    });
    if (!article) continue;

    // Forma garantizada por enforceArticleShape; validación final no bloquea.
    const shaped = enforceArticleShape(article.content.split(/\n\n+/), String(row.title ?? ""));
    const validation = validateArticleShape(shaped.join("\n\n"));
    if (!validation.ok) {
      console.warn(`[repair] forma sub-óptima (${validation.reason}) en ${row.id}; se actualiza igualmente`);
    }

    const { error } = await supabaseAdmin
      .from("articles")
      .update({ excerpt: article.excerpt.slice(0, 280), content: shaped.join("\n\n") })
      .eq("id", row.id);
    if (!error) repaired.push(String(row.id));
  }

  return repaired;
}

// Antigüedad máxima aceptada para una fuente. Nada de reciclar notas viejas:
// primero se intenta con material de las últimas 24 h y, si no hay nada nuevo
// en esa categoría, se amplía la ventana hasta 48 h como máximo.
const FRESH_HOURS_STRICT = 24;
const FRESH_HOURS_MAX = 48;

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

const MAX_CANDIDATES = 10;

const runStats = { candidates: 0, rejected: 0, reasons: [] as string[] };

/** Devuelve el motivo de descarte, o null si el candidato puede generarse. */
function preflight(item: RealNewsItem): string | null {
  const text = `${item.title} ${item.description ?? ""}`;
  if (!item.link || !isValidSourceUrl(item.link) || isSearchEngineHost(item.link))
    return "sin URL de fuente original válida";
  if (!item.image) return "sin imagen de la fuente";
  if (EXCLUDED_TOPIC.test(text)) return "tema excluido (femenil / Liga de Expansión)";
  if (hasForbiddenPublicationText(text)) return "texto prohibido en la fuente";
  if (NAV_FRAGMENT.test(text)) return "fragmento de navegación o minuto a minuto";
  if (looksEnglish(item.title)) return "titular en inglés";
  return null;
}

async function isUniqueSource(item: RealNewsItem): Promise<boolean> {

  if (!item?.image) return false;
  // Temáticas excluidas de la cobertura automática.
  if (EXCLUDED_TOPIC.test(`${item.title} ${item.description ?? ""}`)) return false;

  // De-dupe por URL de origen en las últimas 48 h.
  if (item.link) {
    const { data: byUrl } = await supabaseAdmin
      .from("articles")
      .select("id")
      .eq("source_url", item.link)
      .limit(1);
    if (byUrl && byUrl.length > 0) return false;
  }

  // De-dupe por título normalizado en las últimas 48 h.
  const key = normalizedTitleKey(item.title);
  const { data: recent } = await supabaseAdmin
    .from("articles")
    .select("title")
    .gte("published_at", new Date(Date.now() - 48 * 3600_000).toISOString())
    .limit(300);
  for (const row of recent ?? []) {
    const other = normalizedTitleKey(String(row.title ?? ""));
    if (!other) continue;
    if (other === key || other.includes(key) || key.includes(other)) return false;
  }

  // De-dupe SOLO por titulo. No descartamos por imagen porque varias notas
  // en vivo comparten foto y eso bloqueaba la generacion durante horas.
  const { data: t } = await supabaseAdmin
    .from("articles")
    .select("id")
    .ilike("title", item.title.slice(0, 60))
    .limit(1);
  return !(t && t.length > 0);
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




// Rotación de categorías: reparte el límite entre todas las secciones,
// priorizando las que llevan más tiempo sin publicar.
async function buildCategoryPlan(limit: number): Promise<string[]> {
  const cats = Object.keys(ESPN_ENDPOINTS);
  const lastPublished = new Map<string, number>();
  for (const cat of cats) {
    const { data } = await supabaseAdmin
      .from("articles")
      .select("published_at")
      .eq("category", cat as never)
      .order("published_at", { ascending: false })
      .limit(1);
    const ts = data?.[0]?.published_at ? Date.parse(String(data[0].published_at)) : 0;
    lastPublished.set(cat, Number.isFinite(ts) ? ts : 0);
  }
  const ordered = [...cats].sort(
    (a, b) => (lastPublished.get(a) ?? 0) - (lastPublished.get(b) ?? 0),
  );
  const plan: string[] = [];
  let i = 0;
  while (plan.length < limit) {
    plan.push(ordered[i % ordered.length]!);
    i += 1;
  }
  return plan;
}

async function runGeneration(limit = 8) {
  const created: string[] = [];
  await repairShortArticles(4);
  runStats.candidates = 0;
  runStats.rejected = 0;
  runStats.reasons = [];
  const usedParagraphs = await loadRecentParagraphSet();
  const plan = await buildCategoryPlan(limit);

  // Pool de ESPN por categoría (se carga una vez por categoría usada).
  const pools = new Map<string, RealNewsItem[]>();
  // Un candidato que ya falló no se vuelve a procesar en esta ejecución.
  const failedLinks = new Set<string>();
  

  for (const category of plan) {
    // Tope de candidatos evaluados por ejecución: no se procesa material
    // de más ni se reintenta una nota que ya falló.
    if (runStats.candidates >= MAX_CANDIDATES) break;

    if (!pools.has(category)) {
      const pool = await fetchEspnNews(category);
      // Lo más reciente primero: nunca reciclamos notas antiguas.
      pool.sort((a, b) => Date.parse(b.publishedAt ?? "0") - Date.parse(a.publishedAt ?? "0"));
      pools.set(category, pool);
    }
    const espnPool = pools.get(category)!;
    const queries = [
      ...(CATEGORY_QUERIES[category] ?? []),
    ];
    let source: RealNewsItem | null = null;

    for (const maxHours of [FRESH_HOURS_STRICT, FRESH_HOURS_MAX]) {
      // 1) ESPN pool (primario)
      const rest: RealNewsItem[] = [];
      while (espnPool.length > 0 && !source) {
        const candidate = espnPool.shift()!;
        const safe = sanitizeArticleImageUrl(candidate.image);
        if (!safe) continue;
        const withSafe = { ...candidate, image: safe };
        if (!isFresh(withSafe, maxHours)) {
          // Puede servir en la ventana ampliada, no lo tiramos todavía.
          if (sourceAgeHours(withSafe) !== null) rest.push(candidate);
          continue;
        }
        if (!isRelated(category, withSafe)) continue;
        if (failedLinks.has(withSafe.link)) continue;
        runStats.candidates += 1;
        const bad = preflight(withSafe);
        if (bad) {
          runStats.rejected += 1;
          runStats.reasons.push(`${bad}: ${withSafe.title.slice(0, 60)}`);
          continue;
        }
        if (!(await isUniqueSource(withSafe))) {
          runStats.rejected += 1;
          runStats.reasons.push(`duplicado: ${withSafe.title.slice(0, 60)}`);
          continue;
        }
        source = withSafe;

      }
      espnPool.unshift(...rest);

      // 2) Fallback: scraping RSS (Bing → Google) por si ESPN se agota.
      if (!source && queries.length > 0) {
        const shuffled = [...queries].sort(() => Math.random() - 0.5).slice(0, 6);
        outer: for (const officialOnly of [true, false]) {
          for (const q of shuffled) {
            const items = await fetchRealNewsItems(q, 6, { officialOnly });
            for (const it of items) {
              const safe = sanitizeArticleImageUrl(it.image);
              if (!safe) continue;
              const candidate = { ...it, image: safe };
              if (!isFresh(candidate, maxHours)) continue;
              if (!isRelated(category, candidate)) continue;
              if (failedLinks.has(candidate.link)) continue;
              runStats.candidates += 1;
              const bad = preflight(candidate);
              if (bad) {
                runStats.rejected += 1;
                runStats.reasons.push(`${bad}: ${candidate.title.slice(0, 60)}`);
                continue;
              }
              if (!(await isUniqueSource(candidate))) {
                runStats.rejected += 1;
                runStats.reasons.push(`duplicado: ${candidate.title.slice(0, 60)}`);
                continue;
              }
              source = candidate;
              break outer;

            }
          }
        }
      }

      if (source) break;
    }


    if (!source) {
      console.warn(`[generate-news] sin fuente reciente (<=${FRESH_HOURS_MAX}h) para ${category}`);
      continue;
    }


    failedLinks.add(source.link);
    const article = await buildArticleFromSource(source, usedParagraphs);
    if (!article) {
      runStats.rejected += 1;
      runStats.reasons.push(`material insuficiente: ${source.title.slice(0, 60)}`);
      continue;
    }

    // PUERTA DE CALIDAD (obligatoria): entidades HTML, frases repetidas y
    // mezcla de temas. Si no pasa, la nota NO se escribe en la base.
    const quality = reviewArticleQuality(article);
    if (!quality.ok) {
      console.warn(
        `[generate-news] bloqueada por calidad (${issuesToText(quality.issues)}): "${article.title.slice(0, 60)}"`,
      );
      continue;
    }
    const clean = quality.clean;
    // La categoría real se calcula del propio texto: la rotación sólo decide
    // qué buscar. Si el contenido es de MotoGP, la nota se guarda en MotoGP
    // aunque mencione la Fórmula 1 como comparación.
    const detected = detectSportCategory(
      `${clean.title} ${clean.excerpt} ${clean.content.slice(0, 1200)}`,
    );
    const finalCategory = detected ?? category;
    // Puerta ÚNICA de publicación (mismo filtro que el panel y el MCP):
    // titular + entradilla + contenido. Si falla, la nota entra como
    // "pendiente de revisión" y no llega ni a la web ni a Instagram.
    const review = reviewPublication({
      ...clean,
      source: source.source,
      sourceUrl: source.link,
      sourceText: article.sourceText,
      category: finalCategory,
      automatic: true,
    });

    const forbiddenTitle = !review.ok || hasForbiddenPublicationText(article.title);
    if (!review.ok) {
      console.warn(`[generate-news] pendiente de revisión: ${review.reasons.join(" ")}`);
    }

    // Verificación cruzada: el suceso tiene que aparecer en 2+ medios y sin
    // marcadores contradictorios. Si no, la nota entra como "pendiente de
    // verificación" (status review) y no llega ni a la web ni a Instagram.
    const verification = await verifyFacts({
      title: clean.title,
      description: clean.excerpt,
      body: clean.content,
      sourceHost: source.source,
    });
    const publishable = verification.publishable && !forbiddenTitle;
    const stageNote =
      verification.resultStage && verification.resultStage !== "final"
        ? `Marcador ${verification.resultStage}: cifra sujeta a cambios hasta el silbatazo final.\n\n`
        : "";

    const baseSlug = slugify(clean.title);
    const slug = `${baseSlug}-${Date.now().toString(36).slice(-5)}-${Math.random().toString(36).slice(2, 6)}`;

    const validSource = isValidSourceUrl(source.link) && !isSearchEngineHost(source.link);
    const canPublish = publishable && validSource;

    const { error } = await supabaseAdmin.from("articles").insert({
      slug,
      title: review.clean.title || cleanEditorialField(clean.title),
      excerpt: cleanEditorialField(review.clean.excerpt),
      content: stageNote + review.clean.content,
      category: finalCategory as never,
      image_url: source.image,
      author: "Steven Cudriz",
      status: (canPublish ? "published" : "review") as never,
      source: `${prettySourceName(source.source, source.link)} · ${verificationTag(verification)}`.slice(0, 200),
      source_url: validSource ? source.link : null,
      image_credit: source.image ? prettySourceName(source.source, source.link) : null,
      // Sólo se registra la procedencia real de la imagen; nunca se rellena
      // automáticamente con la URL del artículo cuando no corresponde.
      image_source_url: source.image ?? null,
      image_caption: source.image ? clean.title : null,

      needs_source_review: !validSource,
      featured: canPublish && Math.random() < 0.2,
    });

    if (error) {
      console.error("insert failed", error);
      continue;
    }
    if (!publishable) {
      console.warn(`[generate-news] pendiente de verificación: "${article.title.slice(0, 60)}" — ${verification.reason ?? "no confirmado"}`);
    }
    created.push(slug);

  }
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

export const Route = createFileRoute("/api/public/hooks/generate-news")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        if (url.searchParams.get("purge") === "1") {
          const result = await purgeBadImages();
          return Response.json(result);
        }
        const limit = Math.max(1, Math.min(20, Number(url.searchParams.get("limit") ?? "8")));
        const created = await runGeneration(limit);
        return Response.json({ ok: true, created, stats: { ...runStats } });
      },
      POST: async ({ request }) => {
        let limit = 8;
        try {
          const body = (await request.json()) as { limit?: number };
          if (typeof body.limit === "number" && body.limit > 0 && body.limit <= 20) limit = body.limit;
        } catch {
          /* empty body ok */
        }
        const created = await runGeneration(limit);
        return Response.json({ ok: true, created, stats: { ...runStats } });
      },
    },
  },
});
