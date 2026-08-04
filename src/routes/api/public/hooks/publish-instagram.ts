import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getIgAccessToken } from "@/lib/ig-token.server";
import { writeInstagramPost } from "@/lib/ig-post-writer.server";

// ─────────────────────────────────────────────────────────────────────────────
// DelDeporte → Instagram
// Toma las noticias publicadas más recientes, redacta el post con el motor
// propio (sin IA externa / sin Anthropic) y lo publica en @deldeporte.oficial.
// ?dry=1 devuelve la vista previa del caption sin publicar.
// ─────────────────────────────────────────────────────────────────────────────

const IG_GRAPH = "https://graph.facebook.com/v21.0";

async function alreadyPosted(articleId: string): Promise<boolean> {
  const { data } = await supabaseAdmin
    .from("ig_posts" as never)
    .select("article_id")
    .eq("article_id", articleId)
    .maybeSingle();
  return Boolean(data);
}

async function publishToInstagram(token: string, igUserId: string, imageUrl: string, caption: string) {
  const createRes = await fetch(`${IG_GRAPH}/${igUserId}/media`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ image_url: imageUrl, caption, access_token: token }),
  });
  const createBody = await createRes.text();
  if (!createRes.ok) throw new Error(`IG create ${createRes.status}: ${createBody.slice(0, 300)}`);
  const containerId = (JSON.parse(createBody) as { id?: string }).id;
  if (!containerId) throw new Error("IG create: sin container id");

  const pubRes = await fetch(`${IG_GRAPH}/${igUserId}/media_publish`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ creation_id: containerId, access_token: token }),
  });
  const pubBody = await pubRes.text();
  if (!pubRes.ok) throw new Error(`IG publish ${pubRes.status}: ${pubBody.slice(0, 300)}`);
  return (JSON.parse(pubBody) as { id?: string }).id ?? containerId;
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
  const igUserId = process.env["IG_BUSINESS_ACCOUNT_ID"] ?? "";
  if (!dry && (!token || !igUserId)) {
    return { ok: false, error: "Faltan IG_ACCESS_TOKEN o IG_BUSINESS_ACCOUNT_ID" };
  }

  for (const row of rows ?? []) {
    if (results.length >= limit) break;
    const id = String(row.id);
    if (await alreadyPosted(id)) continue;

    const post = writeInstagramPost({
      title: String(row.title ?? ""),
      excerpt: String(row.excerpt ?? ""),
      content: String(row.content ?? ""),
      category: String(row.category ?? "historias"),
      slug: String(row.slug ?? ""),
    });

    if (dry) {
      results.push({ slug: String(row.slug), caption: post.caption });
      continue;
    }

    try {
      const mediaId = await publishToInstagram(token!, igUserId, String(row.image_url), post.caption);
      await supabaseAdmin.from("ig_posts" as never).insert({
        article_id: id,
        ig_media_id: mediaId,
      } as never);
      results.push({ slug: String(row.slug), caption: post.caption, ig_media_id: mediaId });
    } catch (e) {
      results.push({ slug: String(row.slug), caption: post.caption, error: (e as Error).message });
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
