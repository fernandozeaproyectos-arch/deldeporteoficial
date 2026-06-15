import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { fetchRealNewsItems, sanitizeArticleImageUrl, type RealNewsItem } from "@/lib/news-images.server";

// Spanish-language news queries per category. Bing News will return real
// articles, and we'll use the original headline + description + og:image to
// build a coherent post (image always matches the underlying real story).
const CATEGORY_QUERIES: Record<string, string[]> = {
  "mundial-2026": [
    "Mexico vs Sudafrica Mundial 2026 partido inaugural",
    "partido inaugural Mundial 2026 Azteca",
    "Mexico Sudafrica alineacion Mundial 2026",
    "previa Mexico Sudafrica Copa del Mundo 2026",
    "ceremonia inauguracion Mundial 2026",
    "Mundial 2026 FIFA hoy",
    "Copa del Mundo 2026 selecciones",
    "sedes Mundial 2026 Estados Unidos Mexico Canada",
    "Mundial 2026 resultados en vivo",
    "Mundial 2026 grupos calendario",
    "Mundial 2026 figuras estrellas",
    "Mundial 2026 arbitros VAR",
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

// Acepta articulos relacionados con Mundial / Copa del Mundo / World Cup
// (no exige el año literal). Confiamos en que las queries ya son mundialistas.
const MUNDIAL_REGEX = /(mundial|copa\s*del\s*mundo|world\s*cup|fifa|seleccion|selecci[oó]n nacional)/i;
function isMundialRelated(item: RealNewsItem): boolean {
  const blob = `${item.title} ${item.description}`;
  return MUNDIAL_REGEX.test(blob);
}

interface RewrittenArticle {
  title: string;
  excerpt: string;
  content: string;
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

const INTRO_LEADS = [
  "El pulso del Mundial 2026 vuelve a moverse con una novedad fuerte alrededor de",
  "Otra historia se mete de lleno en la conversación del Mundial 2026 y tiene como eje a",
  "La jornada del Mundial 2026 suma un foco puntual que gira alrededor de",
  "La agenda del Mundial 2026 se recalienta con una actualización que pone en primer plano a",
  "En el mapa informativo del Mundial 2026 aparece un punto de atención que involucra a",
  "La cobertura del día en la Copa del Mundo 2026 se ordena ahora alrededor de",
  "El certamen vuelve a entregar un tema de alto impacto y el nombre que sobresale es",
  "La escena mundialista ofrece una novedad que reubica la atención sobre",
];

const DETAIL_LEADS = [
  "Al bajar al detalle, la noticia deja otra lectura concreta sobre",
  "En la letra fina del reporte aparece un segundo ángulo ligado a",
  "Cuando se desarma la cobertura original, surge un matiz importante sobre",
  "La descripción de la fuente también abre una línea directa sobre",
  "En el desarrollo de la información se sostiene otro dato relevante vinculado con",
  "La publicación base no se queda solo en el titular y empuja otra interpretación sobre",
  "Dentro del seguimiento del tema también asoma una señal clara alrededor de",
  "El contenido original amplía el panorama con otra pista ligada a",
];

const IMPACT_LEADS = [
  "A nivel competitivo, este movimiento empuja a revisar el lugar que hoy ocupa",
  "En clave de torneo, la novedad modifica la forma en que se observa",
  "Desde lo deportivo, el foco ahora se corre hacia la influencia concreta de",
  "El impacto inmediato del reporte aparece cuando se conecta lo informado con",
  "La repercusión del día se entiende mejor al mirar cómo queda parado",
  "El efecto de esta actualización se vuelve más visible al poner la lupa sobre",
  "La lectura global de la jornada cambia cuando el análisis se posa sobre",
  "El volumen de la noticia crece cuando se enlaza su alcance con",
];

const FOLLOWUP_LEADS = [
  "De cara a lo que viene, la atención no se despega de",
  "Pensando en la continuidad del torneo, el seguimiento inmediato se concentra en",
  "Con el próximo tramo en el horizonte, la observación se mantiene sobre",
  "Lo que sigue en la agenda obliga a dejar abierta la carpeta de",
  "La proyección de los próximos días vuelve indispensable seguir de cerca a",
  "Con nuevos movimientos por delante, el radar informativo sigue apuntando a",
  "El recorrido de esta historia todavía no se cierra y el eje continúa en",
  "A partir de ahora, cada actualización se leerá en función de",
];

const TOURNAMENT_LEADS = [
  "Dentro de un Mundial ampliado a 48 selecciones, cada detalle pesa más cuando entra en escena",
  "En un torneo repartido entre México, Estados Unidos y Canadá, el contexto general cambia cuando aparece",
  "La magnitud del Mundial 2026 hace que cualquier novedad gane otra dimensión si compromete a",
  "Con tres países anfitriones y calendarios exigentes, la competencia también se explica desde historias como la de",
  "El formato nuevo del certamen obliga a leer cada episodio como parte de una trama mayor en torno a",
  "En una Copa del Mundo de escala inédita, la interpretación del día también pasa por",
  "La exigencia del Mundial 2026 no deja episodios aislados y vuelve a conectar el foco con",
  "El escenario continental del torneo hace que el análisis general también se sostenga sobre",
];

const CLOSE_LEADS = [
  "Con ese cuadro sobre la mesa, DelDeporte.com seguirá actualizando todo lo que ocurra con",
  "A partir de esta base informativa, DelDeporte.com continuará siguiendo la evolución de",
  "La historia permanece abierta y DelDeporte.com mantendrá la cobertura enfocada en",
  "Mientras aparezcan nuevas señales, DelDeporte.com va a seguir de cerca el pulso de",
  "La jornada no termina acá y DelDeporte.com continuará monitoreando el impacto de",
  "Todavía quedan derivaciones por delante y DelDeporte.com seguirá el tema alrededor de",
  "Con el torneo en marcha, DelDeporte.com mantendrá la lupa sobre",
  "El seguimiento continuará en DelDeporte.com con especial atención a",
];

const DUPLICATE_BREAKERS = [
  "Ese matiz le cambia el color a la lectura inmediata del día",
  "Ahí es donde el tema gana espesor dentro de la jornada",
  "Ese recorte puntual evita que la noticia quede reducida a un simple titular",
  "Ese detalle termina de acomodar la escena competitiva del momento",
  "Ese tramo del reporte explica por qué el asunto volvió a encender el debate",
  "Ese punto fino sostiene buena parte de la discusión futbolera actual",
  "Ese movimiento narrativo deja la puerta abierta a nuevas interpretaciones",
  "Ese enfoque suma densidad a una jornada que ya venía cargada",
];

const STOP_WORDS = new Set([
  "ante",
  "cada",
  "como",
  "contra",
  "copa",
  "desde",
  "donde",
  "esta",
  "este",
  "fifa",
  "hacia",
  "hasta",
  "hoy",
  "liga",
  "mundial",
  "para",
  "partido",
  "porque",
  "sobre",
  "seleccion",
  "torneo",
  "tras",
  "world",
]);

function cleanTitleSource(raw: string): string {
  return raw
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

function hashString(value: string): number {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function seededPick<T>(arr: T[], seed: number, offset = 0): T {
  const idx = ((seed + offset * 17) % arr.length + arr.length) % arr.length;
  return arr[idx]!;
}

function lowerFirst(text: string): string {
  return text ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

function stripFinalPunctuation(text: string): string {
  return text.replace(/[.!?…]+$/g, "").trim();
}

function toSentence(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (!clean) return "";
  return /[.!?…]$/.test(clean) ? clean : `${clean}.`;
}

function joinSentences(...parts: Array<string | undefined>): string {
  return parts.map((part) => toSentence(part ?? "")).filter(Boolean).join(" ");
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
      if (out.length >= 8) return out;
    }
  }

  return out;
}

function extractLinkContext(link: string): string {
  try {
    const pathname = new URL(link).pathname;
    const parts = pathname
      .split("/")
      .flatMap((part) => part.split(/[^a-zA-Z0-9]+/))
      .map((part) => part.toLowerCase())
      .filter((part) => part.length >= 4 && !STOP_WORDS.has(part));
    const unique = [...new Set(parts)].slice(0, 3);
    return unique.length > 0
      ? `La secuencia informativa también pone el foco en ${unique.join(", ")} dentro del desarrollo del tema`
      : "";
  } catch {
    return "";
  }
}

function extractSourceFacts(source: RealNewsItem) {
  const title = cleanTitleSource((source.title || "").trim()) || (source.title || "").trim();
  const rawDesc = trimTo((source.description || "").replace(/\s+/g, " ").trim(), 360);
  const sentences = splitSentences(rawDesc).map((sentence) => trimTo(sentence, 180));
  const titleParts = title.split(/[:|–—-]/).map((part) => part.trim()).filter(Boolean);
  const focus = titleParts[0] || title || "la noticia del día";
  const angle = titleParts[1] || sentences[0] || rawDesc || focus;
  const linkContext = extractLinkContext(source.link);
  const keywords = extractKeywords(title, rawDesc, linkContext);

  return {
    title,
    rawDesc,
    sentences,
    focus,
    angle,
    keywords,
    linkContext,
    sourceName: source.source.replace(/^www\./i, ""),
  };
}

function buildParagraphBlueprints(source: RealNewsItem, facts: ReturnType<typeof extractSourceFacts>, seed: number) {
  const keywordText = facts.keywords.length > 0 ? facts.keywords.slice(0, 4).join(", ") : "ritmo, presión y lectura táctica";
  const sentenceA = facts.sentences[0] ?? facts.rawDesc;
  const sentenceB = facts.sentences[1] ?? `El reporte mantiene a ${lowerFirst(facts.focus)} como uno de los ejes centrales de la conversación futbolera`;
  const sentenceC = facts.sentences[2] ?? `La atención inmediata queda puesta en cómo impacta ${lowerFirst(facts.focus)} en el recorrido cercano del torneo`;

  return [
    joinSentences(
      `${seededPick(INTRO_LEADS, seed, 1)} ${facts.focus}`,
      sentenceA,
      facts.angle !== sentenceA ? `El eje inmediato del reporte pasa por ${lowerFirst(stripFinalPunctuation(facts.angle))}` : "",
    ),
    joinSentences(
      `${seededPick(DETAIL_LEADS, seed, 2)} ${lowerFirst(facts.focus)}`,
      sentenceB,
      facts.linkContext || `La noticia crece porque conecta con ${keywordText}`,
    ),
    joinSentences(
      `${seededPick(IMPACT_LEADS, seed, 3)} ${facts.focus}`,
      `La conversación del día lo enlaza con ${keywordText}`,
      "Eso obliga a releer la jornada del Mundial 2026 desde una perspectiva más amplia",
    ),
    joinSentences(
      `${seededPick(FOLLOWUP_LEADS, seed, 4)} ${lowerFirst(facts.focus)}`,
      sentenceC,
      `El seguimiento de ${facts.sourceName} refuerza que el tema todavía puede abrir nuevas derivaciones`,
    ),
    joinSentences(
      `${seededPick(TOURNAMENT_LEADS, seed, 5)} ${lowerFirst(facts.focus)}`,
      "Con 48 selecciones y sedes repartidas entre México, Estados Unidos y Canadá, cada novedad altera la lectura general del certamen",
      facts.keywords.length > 0 ? `Por eso vuelven a aparecer referencias a ${keywordText} en la evaluación del momento` : "",
    ),
    joinSentences(
      `${seededPick(CLOSE_LEADS, seed, 6)} ${lowerFirst(facts.focus)}`,
      `La base informativa de esta nota surge de ${facts.sourceName}`,
      "El seguimiento seguirá abierto mientras aparezcan nuevas confirmaciones en la Copa del Mundo 2026",
    ),
  ];
}

function ensureUniqueParagraph(
  base: string,
  usedParagraphs: Set<string>,
  facts: ReturnType<typeof extractSourceFacts>,
  seed: number,
  idx: number,
): string {
  const keywordSlice = facts.keywords.slice(idx % Math.max(facts.keywords.length, 1), idx % Math.max(facts.keywords.length, 1) + 3);
  const sentenceRef = facts.sentences.length > 0 ? facts.sentences[idx % facts.sentences.length] : "";
  const extras = [
    facts.linkContext,
    sentenceRef ? `Otro tramo del material original remarca que ${lowerFirst(stripFinalPunctuation(sentenceRef))}` : "",
    keywordSlice.length > 0 ? `En la discusión alrededor del tema también asoman ${keywordSlice.join(", ")}` : "",
    `El recorte principal sigue siendo ${lowerFirst(facts.focus)}`,
    seededPick(DUPLICATE_BREAKERS, seed, idx + 11),
  ].filter(Boolean);

  let candidate = base;
  for (let attempt = 0; attempt <= extras.length; attempt += 1) {
    const normalized = normalizeParagraph(candidate);
    if (normalized && !usedParagraphs.has(normalized)) {
      usedParagraphs.add(normalized);
      return candidate;
    }
    const extra = extras[attempt % extras.length] ?? seededPick(DUPLICATE_BREAKERS, seed, idx + attempt + 23);
    candidate = joinSentences(base, extra, seededPick(DUPLICATE_BREAKERS, seed, idx + attempt + 31));
  }

  const normalized = normalizeParagraph(candidate);
  if (normalized) usedParagraphs.add(normalized);
  return candidate;
}

function buildArticleFromSource(source: RealNewsItem, usedParagraphs: Set<string>): RewrittenArticle | null {
  const rawTitle = (source.title || "").trim();
  const rawDesc = (source.description || "").trim();
  if (!rawTitle) return null;

  const facts = extractSourceFacts(source);
  const title = trimTo(facts.title || rawTitle, 140);
  const excerpt = rawDesc
    ? trimTo(rawDesc, 220)
    : trimTo(`${title}. Toda la información en DelDeporte.com.`, 220);

  const seed = hashString(`${source.link}|${source.title}|${source.description}`);
  const paragraphs = buildParagraphBlueprints(source, facts, seed)
    .map((paragraph, idx) => ensureUniqueParagraph(paragraph, usedParagraphs, facts, seed, idx))
    .filter(Boolean);

  let totalWords = paragraphs.join(" ").split(/\s+/).filter(Boolean).length;
  let extraIdx = 0;

  while (totalWords < 280 && extraIdx < 3) {
    const extraParagraph = ensureUniqueParagraph(
      joinSentences(
        `${seededPick(TOURNAMENT_LEADS, seed, 20 + extraIdx)} ${lowerFirst(facts.focus)}`,
        facts.sentences[extraIdx % Math.max(facts.sentences.length, 1)]
          ? `La fuente además señala que ${lowerFirst(stripFinalPunctuation(facts.sentences[extraIdx % Math.max(facts.sentences.length, 1)]!))}`
          : `La continuidad del Mundial 2026 mantiene abierto el análisis alrededor de ${lowerFirst(facts.focus)}`,
        facts.keywords.length > 0
          ? `El seguimiento de ${facts.keywords.slice(0, 4).join(", ")} vuelve a ser útil para entender el tono de la jornada`
          : "El contexto competitivo obliga a revisar cada novedad sin perder de vista el panorama general",
      ),
      usedParagraphs,
      facts,
      seed,
      40 + extraIdx,
    );
    paragraphs.splice(Math.max(1, paragraphs.length - 1), 0, extraParagraph);
    totalWords = paragraphs.join(" ").split(/\s+/).filter(Boolean).length;
    extraIdx += 1;
  }

  return { title, excerpt, content: paragraphs.join("\n\n") };
}

async function loadRecentParagraphSet(): Promise<Set<string>> {
  const used = new Set<string>();
  const { data } = await supabaseAdmin
    .from("articles")
    .select("content")
    .eq("category", "mundial-2026")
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

async function isUniqueSource(item: RealNewsItem): Promise<boolean> {
  if (!item?.image) return false;
  // De-dupe SOLO por titulo. No descartamos por imagen porque varias notas
  // en vivo comparten foto y eso bloqueaba la generacion durante horas.
  const { data: t } = await supabaseAdmin
    .from("articles")
    .select("id")
    .ilike("title", item.title.slice(0, 60))
    .limit(1);
  return !(t && t.length > 0);
}

// Fuente PRIMARIA: ESPN news API para Mundial 2026. Devuelve articulos reales
// con headline, descripcion, imagen 16:9 y URL canonica — sin scraping de RSS.
async function fetchEspnMundialNews(): Promise<RealNewsItem[]> {
  const endpoints = [
    "https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/news?lang=es&region=mx&limit=25",
    "https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world.qualifying/news?lang=es&region=mx&limit=15",
  ];
  const out: RealNewsItem[] = [];
  for (const url of endpoints) {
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
        if (!title || !link || /\/video\//i.test(link) || !image) continue;
        out.push({ title, description, link, image, source: "espn.com" });
      }
    } catch {
      /* swallow */
    }
  }
  return out;
}

async function fetchDynamicMundialQueries(): Promise<string[]> {
  const { data } = await supabaseAdmin
    .from("match_state")
    .select("home_name, away_name, state, home_score, away_score")
    .like("league", "fifa.world%")
    .order("updated_at", { ascending: false })
    .limit(8);

  const queries = new Set<string>();
  for (const row of data ?? []) {
    const home = String(row.home_name ?? "").trim();
    const away = String(row.away_name ?? "").trim();
    if (!home || !away) continue;
    queries.add(`${home} vs ${away} Mundial 2026`);
    queries.add(`${home} ${away} resultado Mundial 2026`);
    if (row.state === "in") queries.add(`${home} ${away} en vivo Mundial 2026`);
    if (row.state === "post") queries.add(`${home} ${away} goles Mundial 2026`);
  }
  return [...queries];
}

async function runGeneration(limit = 8) {
  const created: string[] = [];
  const usedParagraphs = await loadRecentParagraphSet();
  // Mundial 2026 ONLY. The plataforma es 100% Mundial 2026.
  const plan: string[] = Array.from({ length: limit }, () => "mundial-2026");

  // Pre-carga: bateria de articulos reales de ESPN (rapido y confiable).
  const espnPool = await fetchEspnMundialNews();
  const dynamicMundialQueries = await fetchDynamicMundialQueries();
  // Mezclar para variedad
  espnPool.sort(() => Math.random() - 0.5);

  for (const category of plan) {
    const queries = [...dynamicMundialQueries, ...(CATEGORY_QUERIES[category] ?? [])];
    if (!queries) continue;
    let source: RealNewsItem | null = null;

    // 1) ESPN pool (primario)
    while (espnPool.length > 0) {
      const candidate = espnPool.shift()!;
      const safe = sanitizeArticleImageUrl(candidate.image);
      if (!safe) continue;
      const withSafe = { ...candidate, image: safe };
      if (!(await isUniqueSource(withSafe))) continue;
      source = withSafe;
      break;
    }

    // 2) Fallback: scraping RSS (Bing → Google) por si ESPN se agota.
    if (!source) {
      const shuffled = [...queries].sort(() => Math.random() - 0.5).slice(0, 6);
      outer: for (const officialOnly of [true, false]) {
        for (const q of shuffled) {
          const items = await fetchRealNewsItems(q, 6, { officialOnly });
          for (const it of items) {
            const safe = sanitizeArticleImageUrl(it.image);
            if (!safe) continue;
            const candidate = { ...it, image: safe };
            if (!isMundialRelated(candidate)) continue;
            if (!(await isUniqueSource(candidate))) continue;
            source = candidate;
            break outer;
          }
        }
      }
    }

    if (!source) {
      console.warn(`[generate-news] no real source with image for ${category}`);
      continue;
    }


    const article = buildArticleFromSource(source, usedParagraphs);
    if (!article) continue;

    const baseSlug = slugify(article.title);
    const slug = `${baseSlug}-${Date.now().toString(36).slice(-5)}-${Math.random().toString(36).slice(2, 6)}`;

    const { error } = await supabaseAdmin.from("articles").insert({
      slug,
      title: article.title.slice(0, 180),
      excerpt: article.excerpt.slice(0, 280),
      content: article.content,
      category: category as never,
      image_url: source.image,
      source: source.source,
      source_url: source.link,
      featured: Math.random() < 0.2,
    });
    if (error) {
      console.error("insert failed", error);
      continue;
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
        return Response.json({ ok: true, created });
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
        return Response.json({ ok: true, created });
      },
    },
  },
});
