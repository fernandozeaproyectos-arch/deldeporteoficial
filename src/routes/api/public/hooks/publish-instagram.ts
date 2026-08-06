import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getIgAccessToken } from "@/lib/ig-token.server";
import { writeInstagramPost } from "@/lib/ig-post-writer.server";
import { publishToInstagram } from "@/lib/instagram.server";

// ─────────────────────────────────────────────────────────────────────────────
// DelDeporte → Instagram
// Toma las noticias publicadas más recientes, redacta el post con el motor
// propio (sin IA externa / sin Anthropic) y lo publica en @deldeporte.oficial.
// ?dry=1 devuelve la vista previa del caption sin publicar.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Estado del post en la cola editorial:
 * published/skipped → el automático no lo toca.
 * draft → usa el caption editado en el panel.
 */
async function igState(articleId: string): Promise<{ status: string; caption: string | null } | null> {
  const { data } = await supabaseAdmin
    .from("ig_posts" as never)
    .select("status, caption")
    .eq("article_id", articleId)
    .maybeSingle();
  return (data as { status: string; caption: string | null } | null) ?? null;
}

async function run(limit: number, dry: boolean) {
  const { data: rows } = await supabaseAdmin
    .from("articles")
    .select("id, slug, title, excerpt, content, category, image_url")
    .eq("status", "published" as never)
    .not("image_url", "is", null)
    .order("published_at", { ascending: false })
    .limit(20);

  const results: Array<{ slug: string; caption: string; ig_media_id?: string; error?: string }> = [];
  const token = dry ? null : await getIgAccessToken();
  if (!dry && !token) {
    return { ok: false, error: "Falta IG_ACCESS_TOKEN" };
  }


  for (const row of rows ?? []) {
    if (results.length >= limit) break;
    const id = String(row.id);
    const state = await igState(id);
    if (state && (state.status === "published" || state.status === "skipped")) continue;

    const post = writeInstagramPost({
      title: String(row.title ?? ""),
      excerpt: String(row.excerpt ?? ""),
      content: String(row.content ?? ""),
      category: String(row.category ?? "historias"),
      slug: String(row.slug ?? ""),
    });

    const caption = state?.caption?.trim() ? state.caption.trim() : post.caption;

    if (dry) {
      results.push({ slug: String(row.slug), caption });
      continue;
    }

    try {
      const mediaId = await publishToInstagram(token!, String(row.image_url), caption);
      await supabaseAdmin.from("ig_posts" as never).upsert(
        {
          article_id: id,
          ig_media_id: mediaId,
          caption,
          image_url: String(row.image_url),
          status: "published",
          error: null,
          posted_at: new Date().toISOString(),
        } as never,
        { onConflict: "article_id" } as never,
      );
      results.push({ slug: String(row.slug), caption, ig_media_id: mediaId });
    } catch (e) {
      const message = (e as Error).message;
      await supabaseAdmin.from("ig_posts" as never).upsert(
        { article_id: id, caption, image_url: String(row.image_url), status: "error", error: message.slice(0, 500) } as never,
        { onConflict: "article_id" } as never,
      );
      results.push({ slug: String(row.slug), caption, error: message });
    }
  }

  return { ok: true, dry, posts: results };
}

export const Route = createFileRoute("/api/public/hooks/publish-instagram")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const dry = url.searchParams.get("dry") === "1";
        const limit = Math.max(1, Math.min(4, Number(url.searchParams.get("limit") ?? "1")));
        return Response.json(await run(limit, dry));
      },
      POST: async ({ request }) => {
        let limit = 1;
        try {
          const body = (await request.json()) as { limit?: number };
          if (typeof body.limit === "number") limit = Math.max(1, Math.min(4, body.limit));
        } catch {
          /* empty body ok */
        }
        return Response.json(await run(limit, false));
      },
    },
  },
});
