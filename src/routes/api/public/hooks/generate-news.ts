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

async function rewriteFromSource(
  category: string,
  source: RealNewsItem,
): Promise<RewrittenArticle | null> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) {
    console.error("LOVABLE_API_KEY missing");
    return null;
  }

  const today = new Date().toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });

  const systemPrompt = `Eres redactor jefe de DelDeporte.com, portal profesional de noticias deportivas en español. Reescribes con tus propias palabras noticias reales recientes, manteniendo TODOS los datos verificables del original (nombres, marcadores, fechas, lugares, declaraciones). Tono periodístico, claro y neutral. NUNCA inventes datos. NUNCA cites la fuente original. Hoy es ${today}.`;

  const userPrompt = `Reescribe en español, con tus propias palabras, una noticia deportiva basada ESTRICTAMENTE en este material real:

TITULAR ORIGINAL: ${source.title}
RESUMEN ORIGINAL: ${source.description || "(sin resumen)"}
CATEGORÍA: ${category}

Reglas estrictas:
- Mantén exactamente los mismos hechos, nombres y datos del original.
- NO añadas marcadores, fechas ni declaraciones que no aparezcan arriba.
- Si falta información, escribe en términos generales sin inventar cifras concretas.
- NO menciones la fuente ni que estás reescribiendo.

Devuelve EXCLUSIVAMENTE JSON válido (sin markdown, sin \`\`\`):
{
  "title": "Titular en español, máximo 110 caracteres, fiel al hecho real",
  "excerpt": "Bajada de 1-2 frases, máximo 220 caracteres",
  "content": "Cuerpo entre 280 y 500 palabras, 4-6 párrafos separados por \\n\\n. Solo hechos derivados del material original."
}`;

  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
      }),
    });
    if (!res.ok) {
      console.error("AI gateway error", res.status, await res.text());
      return null;
    }
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const raw = json.choices?.[0]?.message?.content;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RewrittenArticle;
    if (!parsed.title || !parsed.content) return null;
    return parsed;
  } catch (e) {
    console.error("rewriteFromSource failed", e);
    return null;
  }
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


    const article = await rewriteFromSource(category, source);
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
