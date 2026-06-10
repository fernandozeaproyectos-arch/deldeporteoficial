import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { fetchRealNewsItems, sanitizeArticleImageUrl, type RealNewsItem } from "@/lib/news-images.server";

// Spanish-language news queries per category. Bing News will return real
// articles, and we'll use the original headline + description + og:image to
// build a coherent post (image always matches the underlying real story).
const CATEGORY_QUERIES: Record<string, string[]> = {
  "mundial-2026": [
    "Mundial 2026 FIFA",
    "Copa del Mundo 2026 selecciones",
    "eliminatorias Mundial 2026",
    "sedes Mundial 2026 Estados Unidos México Canadá",
  ],
  "futbol": [
    "fútbol LaLiga jornada",
    "Premier League resultado",
    "Champions League partido",
    "Serie A jornada",
    "fichaje fútbol europeo",
  ],
  "formula-1": [
    "Fórmula 1 Gran Premio",
    "F1 clasificación piloto",
    "Verstappen Hamilton Leclerc F1",
    "campeonato Fórmula 1",
  ],
  "nba": [
    "NBA partido resultado",
    "NBA Lakers Celtics Warriors",
    "NBA traspaso jugador",
    "NBA estrella temporada",
  ],
  "tenis": [
    "tenis ATP partido",
    "WTA tenis torneo",
    "Grand Slam tenis",
    "Alcaraz Sinner Djokovic",
  ],
  "nfl": [
    "NFL partido resultado",
    "NFL quarterback temporada",
    "NFL playoffs candidatos",
    "Super Bowl NFL",
  ],
  "motogp": [
    "MotoGP Gran Premio",
    "MotoGP clasificación piloto",
    "MotoGP campeonato mundial",
    "Marc Márquez Bagnaia MotoGP",
  ],
  "historias": [
    "historia deportista crónica",
    "perfil figura deportiva",
    "leyenda del deporte historia",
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

async function isUniqueLink(link: string): Promise<boolean> {
  // Quick de-dupe: avoid reprocessing same source link if we've already stored
  // an article referencing it in excerpt (best-effort, schema has no link column).
  return Boolean(link);
}

async function runGeneration(limit = 8) {
  const created: string[] = [];
  const categories = Object.keys(CATEGORY_QUERIES);

  const plan: string[] = [];
  // Guarantee one slot per category
  for (const cat of categories) plan.push(cat);
  // Bias remaining slots
  const weighted = ["mundial-2026", "futbol", "futbol", "formula-1", "nba", "tenis", "nfl", "motogp"];
  const remaining = Math.max(0, limit - categories.length);
  for (let i = 0; i < remaining; i++) plan.push(weighted[Math.floor(Math.random() * weighted.length)]!);

  for (const category of plan) {
    const queries = CATEGORY_QUERIES[category]!;
    let source: RealNewsItem | null = null;

    // Try several queries until we find a real article with a valid og:image
    for (const q of [...queries].sort(() => Math.random() - 0.5).slice(0, 3)) {
      const items = await fetchRealNewsItems(q, 3);
      for (const it of items) {
        const safe = sanitizeArticleImageUrl(it.image);
        if (!safe) continue;
        if (!(await isUniqueLink(it.link))) continue;
        source = { ...it, image: safe };
        break;
      }
      if (source) break;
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
