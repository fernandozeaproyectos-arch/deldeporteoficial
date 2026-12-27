import { authorizedRssRequest } from "@/lib/rss-cycle-auth.server";
import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import type { CategorySlug } from "@/lib/categories";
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
  "otros-deportes": ["boxeo", "canelo", "ufc", "mma", "mlb", "béisbol", "beisbol", "atletismo", "natación", "ciclismo", "golf", "olímpicos"],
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
    throw new Error(`Instagram Graph API ${res.status}`);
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

// SIN IA: convierte el caption en nota usando únicamente el texto ya
// publicado por DelDeporte en Instagram. No inventa datos ni rellena.
function rewriteFromCaption(_category: string, caption: string): RewrittenArticle | null {
  // Limpieza determinista: quita hashtags, menciones, enlaces y emojis.
  const clean = caption
    .replace(/#[\p{L}\p{N}_]+/gu, "")
    .replace(/@[\w.]+/g, "")
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  if (clean.length < 60) return null;

  const sents = clean
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 15);
  if (sents.length === 0) return null;

  // Titular: primera oración, recortada a 110 caracteres en un corte limpio.
  let title = sents[0]!.replace(/[.!]+$/, "");
  if (title.length > 110) {
    const cut = title.slice(0, 110);
    title = cut.slice(0, Math.max(cut.lastIndexOf(" "), 60)).trim();
  }
  if (title.length < 20) return null;

  // Entradilla: las siguientes oraciones hasta 220 caracteres.
  const rest = sents.slice(1);
  let excerpt = "";
  for (const s of rest) {
    if ((excerpt + " " + s).trim().length > 220) break;
    excerpt = (excerpt + " " + s).trim();
  }
  if (!excerpt) excerpt = title;

  // Cuerpo: el texto restante en párrafos de 2-3 oraciones, sin añadir nada.
  const bodySents = rest.length > 0 ? rest : sents;
  const paragraphs: string[] = [];
  for (let i = 0; i < bodySents.length; i += 3) {
    paragraphs.push(bodySents.slice(i, i + 3).join(" "));
  }
  const content = paragraphs.join("\n\n");
  if (content.length < 120) return null;

  return { title, excerpt, content };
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
    // Conservar la fotografía original, sin generación ni ampliación.
    const finalCover = cover;
    const cover_fit = "cover";

    const article = await rewriteFromCaption(category, caption);
    if (!article) {
      skipped.push(`${post.id}:rewrite_failed`);
      continue;
    }

    const baseSlug = slugify(article.title);
    const slug = `${baseSlug}-${post.id.slice(-6)}`;

    const { error } = await supabaseAdmin.from("articles").insert({
      content_origin: "automated",
      author: "Redacción DelDeporte",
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
        if (!(await authorizedRssRequest(request))) return new Response(null, { status: 401 });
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
        if (!(await authorizedRssRequest(request))) return new Response(null, { status: 401 });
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