import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { fetchRealNewsItems, sanitizeArticleImageUrl, type RealNewsItem } from "@/lib/news-images.server";
import { fetchAndSummarize } from "@/lib/article-extractor.server";
import {
  writeSourceArticleWithoutAi,
  enforceArticleShape,
  validateArticleShape,
  ARTICLE_MIN_PARAGRAPHS,
  ARTICLE_MAX_PARAGRAPHS,
} from "@/lib/non-ai-news-writer.server";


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

const STOP_WORDS = new Set([
  "ante", "cada", "como", "contra", "copa", "desde", "donde", "esta", "este",
  "fifa", "hacia", "hasta", "hoy", "liga", "mundial", "para", "partido",
  "porque", "sobre", "seleccion", "torneo", "tras", "world", "pero", "entre",
  "cuando", "mientras", "luego", "tambien", "muy", "mas", "menos", "todo",
  "todos", "todas", "fueron", "estaba", "estaban",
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
  const rawDesc = scrubSourceMentions((source.description || "").replace(/\s+/g, " ").trim());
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
      minParagraphs: 3,
      maxParagraphs: ARTICLE_MAX_PARAGRAPHS,
    });
  }

  const article = writeSourceArticleWithoutAi({
    title: rawTitle,
    description: rawDesc,
    extractedParagraphs: summary?.paragraphs ?? [],
  });
  if (!article) return null;

  // Dedupe local + registro de párrafos para próximas notas.
  const localSeen = new Set<string>();
  const draft: string[] = [];
  for (const para of article.content.split(/\n\n+/)) {
    const norm = normalizeParagraph(para);
    if (!norm || localSeen.has(norm)) continue;
    localSeen.add(norm);
    draft.push(para);
  }

  // Forzar 5-6 párrafos con 3-5 renglones — reparación no bloqueante.
  let shaped = enforceArticleShape(draft, rawTitle);
  let validation = validateArticleShape(shaped.join("\n\n"));
  if (!validation.ok) {
    console.warn(`[generate-news] reparando forma (${validation.reason}) en "${rawTitle.slice(0, 60)}"`);
    shaped = enforceArticleShape(shaped, `${rawTitle}-retry`);
    validation = validateArticleShape(shaped.join("\n\n"));
    if (!validation.ok) {
      console.warn(`[generate-news] forma sub-óptima tras reparación (${validation.reason}); se publica de todas formas`);
    }
  }

  for (const p of shaped) usedParagraphs.add(normalizeParagraph(p));

  return { title: article.title, excerpt: article.excerpt, content: shaped.join("\n\n") };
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

async function repairShortArticles(limit = 8): Promise<string[]> {
  const { data } = await supabaseAdmin
    .from("articles")
    .select("id, title, excerpt, content, source_url")
    .eq("category", "mundial-2026")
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
  await repairShortArticles(4);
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


    const article = await buildArticleFromSource(source, usedParagraphs);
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
      author: "Steven Cudriz",
      source: null,
      source_url: null,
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
