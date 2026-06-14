import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { CategorySlug } from "@/lib/categories";
import { outpaintToHorizontal } from "@/lib/outpaint-cover.server";
import { getIgAccessToken, refreshIgToken, saveIgAccessToken } from "@/lib/ig-token.server";

// ─────────────────────────────────────────────────────────────────────────────
// Instagram → DelDeporte sync
//
// Pulls latest posts from the @deldeporte.oficial Instagram Business account
// via the Meta Graph API and converts each post into a sports news article.
// Uses the post's caption as the editorial seed (we rewrite it with the AI
// gateway into a proper article body) and uses the ORIGINAL Instagram image
// as the article cover (never re-encoded or deformed). Portrait images get
// `cover_fit = "blur-frame"` so the frontend renders them with a blurred
// 16:9 backdrop + the full image centered on top.
// ─────────────────────────────────────────────────────────────────────────────

const IG_GRAPH = "https://graph.facebook.com/v21.0";

interface IGMediaItem {
  id: string;
  caption?: string;
  media_type: "IMAGE" | "VIDEO" | "CAROUSEL_ALBUM";
  media_url?: string;
  thumbnail_url?: string;
  permalink: string;
  timestamp: string;
  children?: { data: Array<{ id: string; media_type: string; media_url?: string; thumbnail_url?: string }> };
}

const CATEGORY_KEYWORDS: Record<CategorySlug, string[]> = {
  "mundial-2026": ["mundial 2026", "copa del mundo", "fifa world cup", "eliminatorias"],
  "futbol": [
    "fútbol", "futbol", "laliga", "la liga", "premier", "champions",
    "uefa", "serie a", "bundesliga", "messi", "cristiano", "ronaldo",
    "mbapp", "neymar", "vinicius", "real madrid", "barcelona", "psg",
    "manchester", "liverpool", "bayern", "selección", "seleccion",
  ],
  "formula-1": ["fórmula 1", "formula 1", " f1 ", "gran premio", "verstappen", "hamilton", "leclerc", "ferrari", "mclaren", "alpine"],
  "nba": ["nba", "lakers", "celtics", "warriors", "lebron", "curry", "doncic", "jokic", "playoffs nba"],
  "tenis": ["tenis", "tennis", "atp", "wta", "grand slam", "roland garros", "wimbledon", "us open", "alcaraz", "sinner", "djokovic", "nadal"],
  "nfl": ["nfl", "super bowl", "quarterback", "patriots", "chiefs", "mahomes", "playoffs nfl"],
  "motogp": ["motogp", "moto gp", "marc márquez", "marc marquez", "bagnaia", "ducati moto"],
  "historias": [],
};

function classifyCategory(caption: string): CategorySlug {
  const c = caption.toLowerCase();
  for (const cat of Object.keys(CATEGORY_KEYWORDS) as CategorySlug[]) {
    if (CATEGORY_KEYWORDS[cat].some((kw) => c.includes(kw))) return cat;
  }
  return "historias";
}

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
}

async function fetchLatestPosts(token: string, igUserId: string, limit: number): Promise<IGMediaItem[]> {
  const fields = [
    "id", "caption", "media_type", "media_url", "thumbnail_url",
    "permalink", "timestamp",
    "children{id,media_type,media_url,thumbnail_url}",
  ].join(",");
  const url = `${IG_GRAPH}/${igUserId}/media?fields=${encodeURIComponent(fields)}&limit=${limit}&access_token=${encodeURIComponent(token)}`;
  const res = await fetch(url);
  if (!res.ok) {
    const body = await res.text();
    console.error("[sync-instagram] Graph API error", res.status, body);
    throw new Error(`Instagram Graph API ${res.status}: ${body.slice(0, 500)}`);
  }
  const json = (await res.json()) as { data?: IGMediaItem[] };
  return json.data ?? [];
}

function pickCoverImage(item: IGMediaItem): string | null {
  if (item.media_type === "IMAGE" && item.media_url) return item.media_url;
  if (item.media_type === "VIDEO") return item.thumbnail_url || item.media_url || null;
  if (item.media_type === "CAROUSEL_ALBUM") {
    const first = item.children?.data?.find((c) => c.media_url || c.thumbnail_url);
    if (first) return first.media_url ?? first.thumbnail_url ?? null;
  }
  return item.media_url ?? item.thumbnail_url ?? null;
}

async function probeAspect(url: string): Promise<"portrait" | "landscape" | "square" | null> {
  // Instagram CDN supports HEAD; we can't decode without canvas. Default to
  // "portrait" when the URL pattern hints at 1080x1350 / 1080x1920 (IG defaults
  // for feed portrait / story / reel covers). Otherwise null → fallback to cover.
  try {
    const u = new URL(url);
    // Heuristic via Instagram CDN `stp` token (e.g. e35_p1080x1080, e35_p1080x1350)
    const stp = u.searchParams.get("stp") || "";
    const m = stp.match(/p(\d+)x(\d+)/);
    if (m) {
      const w = Number(m[1]);
      const h = Number(m[2]);
      if (w && h) {
        if (h > w * 1.05) return "portrait";
        if (w > h * 1.05) return "landscape";
        return "square";
      }
    }
  } catch { /* ignore */ }
  return null;
}

interface RewrittenArticle {
  title: string;
  excerpt: string;
  content: string;
}

async function rewriteFromCaption(category: string, caption: string): Promise<RewrittenArticle | null> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) {
    console.error("[sync-instagram] LOVABLE_API_KEY missing");
    return null;
  }
  const today = new Date().toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
  const systemPrompt = `Eres redactor de DelDeporte.com. A partir de la descripción de un post de Instagram de @deldeporte.oficial, redactas una noticia deportiva en español, manteniendo TODOS los datos verificables (nombres, marcadores, fechas, lugares, declaraciones). Tono periodístico, claro y profesional. NUNCA inventes datos. NUNCA menciones que viene de Instagram. Hoy es ${today}.`;
  const userPrompt = `Convierte este caption de Instagram en una noticia deportiva real:

CATEGORÍA: ${category}
CAPTION ORIGINAL: ${caption}

Reglas:
- Mantén exactamente los hechos del caption.
- Si faltan detalles, escribe en términos generales sin inventar cifras.
- No incluyas hashtags, emojis ni menciones (@usuario).
- No menciones Instagram ni @deldeporte.oficial.

Devuelve EXCLUSIVAMENTE JSON válido (sin markdown):
{
  "title": "Titular en español, máximo 110 caracteres",
  "excerpt": "Bajada de 1-2 frases, máximo 220 caracteres",
  "content": "Cuerpo entre 220 y 450 palabras, 3-5 párrafos separados por \\n\\n"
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
      console.error("[sync-instagram] AI gateway error", res.status, await res.text());
      return null;
    }
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const raw = json.choices?.[0]?.message?.content;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RewrittenArticle;
    if (!parsed.title || !parsed.content) return null;
    return parsed;
  } catch (e) {
    console.error("[sync-instagram] rewrite failed", e);
    return null;
  }
}

async function runSync(limit: number) {
  let token = await getIgAccessToken();
  const igUserId = process.env.IG_BUSINESS_ACCOUNT_ID;
  if (!token || !igUserId) {
    return { ok: false, error: "Missing IG_ACCESS_TOKEN or IG_BUSINESS_ACCOUNT_ID" };
  }

  let posts: IGMediaItem[];
  try {
    posts = await fetchLatestPosts(token, igUserId, limit);
  } catch (e: unknown) {
    // If the token expired (Graph API 400/401/190), try to refresh it
    // automatically and retry once before giving up.
    const msg = e instanceof Error ? e.message : String(e);
    if (/Instagram Graph API (400|401)/.test(msg)) {
      try {
        console.warn("[sync-instagram] token rejected, attempting refresh");
        const refreshed = await refreshIgToken(token);
        await saveIgAccessToken(refreshed.token, refreshed.expiresIn);
        token = refreshed.token;
        posts = await fetchLatestPosts(token, igUserId, limit);
      } catch (re: unknown) {
        const rmsg = re instanceof Error ? re.message : String(re);
        throw new Error(`token refresh failed: ${rmsg}; original: ${msg}`);
      }
    } else {
      throw e;
    }
  }
  const created: string[] = [];
  const skipped: string[] = [];

  for (const post of posts) {
    const caption = (post.caption ?? "").trim();
    if (!caption || caption.length < 30) {
      skipped.push(`${post.id}:short_caption`);
      continue;
    }
    const cover = pickCoverImage(post);
    if (!cover) {
      skipped.push(`${post.id}:no_image`);
      continue;
    }

    // De-dupe via unique source_url
    const { data: existing } = await supabaseAdmin
      .from("articles")
      .select("id")
      .eq("source_url", post.permalink)
      .maybeSingle();
    if (existing) {
      skipped.push(`${post.id}:duplicate`);
      continue;
    }

    const category = classifyCategory(caption);
    // Outpaint vertical/square IG covers into a true horizontal 16:9 image
    // via OpenAI gpt-image-2. Falls back to the original URL on failure.
    const outpainted = await outpaintToHorizontal(cover, `posts/${post.id}`);
    const finalCover = outpainted.url;
    const cover_fit = "cover";

    const article = await rewriteFromCaption(category, caption);
    if (!article) {
      skipped.push(`${post.id}:rewrite_failed`);
      continue;
    }

    const baseSlug = slugify(article.title);
    const slug = `${baseSlug}-${post.id.slice(-6)}`;

    const { error } = await supabaseAdmin.from("articles").insert({
      slug,
      title: article.title.slice(0, 180),
      excerpt: article.excerpt.slice(0, 280),
      content: article.content,
      category: category as never,
      image_url: finalCover,
      featured: false,
      source: "instagram",
      source_url: post.permalink,
      cover_fit,
      published_at: post.timestamp,
    } as never);
    if (error) {
      console.error("[sync-instagram] insert failed", error);
      skipped.push(`${post.id}:insert_error`);
      continue;
    }
    created.push(slug);
  }

  return { ok: true, created, skipped, scanned: posts.length };
}

export const Route = createFileRoute("/api/public/hooks/sync-instagram")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const limit = Math.max(1, Math.min(25, Number(url.searchParams.get("limit") ?? "10")));
        try {
          const result = await runSync(limit);
          return Response.json(result);
        } catch (e: unknown) {
          const message = e instanceof Error ? e.message : "unknown";
          return Response.json({ ok: false, error: message }, { status: 500 });
        }
      },
      POST: async ({ request }) => {
        let limit = 10;
        try {
          const body = (await request.json()) as { limit?: number };
          if (typeof body.limit === "number" && body.limit > 0 && body.limit <= 25) limit = body.limit;
        } catch { /* empty body ok */ }
        try {
          const result = await runSync(limit);
          return Response.json(result);
        } catch (e: unknown) {
          const message = e instanceof Error ? e.message : "unknown";
          return Response.json({ ok: false, error: message }, { status: 500 });
        }
      },
    },
  },
});