import { authorizedRssRequest } from "@/lib/rss-cycle-auth.server";
import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getIgAccessToken } from "@/lib/ig-token.server";
import { writeInstagramPost } from "@/lib/ig-post-writer.server";
import { publishToInstagram } from "@/lib/instagram.server";
import { coverUrlForSlug, storyUrlForSlug } from "@/lib/ig-cover.server";
import { reviewArticleQuality, reviewCaptionQuality, issuesToText } from "@/lib/content-quality";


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
const RUMOR_RX =
  /\b(rumor(?:es)?|se rumorea|suena para|estar[ií]a interesado|podr[ií]a fichar|podr[ií]a llegar|no confirmad[oa]|sin confirmar|presuntamente|al parecer|trascendi[oó]|especulaci[oó]n)\b/i;

/** Prioridad editorial: resultados y fichajes confirmados por encima de opinión. */
function relevance(row: { title?: unknown; excerpt?: unknown; article_type?: unknown }): number {
  const text = `${row.title ?? ""} ${row.excerpt ?? ""}`.toLowerCase();
  const type = String(row.article_type ?? "");
  let score = 0;
  if (/\b\d{1,2}\s*[-–]\s*\d{1,2}\b/.test(text)) score += 5;
  if (/(gan[oó]|venci[oó]|derrot[oó]|campe[oó]n|clasific[oó]|r[eé]cord)/.test(text)) score += 4;
  if (/(fichaje|firm[oó]|renov[oó]|traspaso oficial|es nuevo jugador)/.test(text)) score += 4;
  if (type === "resultado" || type === "breaking") score += 3;
  if (type === "opinion" || type === "columna") score -= 5;
  return score;
}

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
    .select("id, slug, title, excerpt, content, category, image_url, source, article_type")
    .eq("is_original", false)
    .eq("status", "published" as never)
    .not("image_url", "is", null)
    .order("published_at", { ascending: false })
    .limit(20);

  const results: Array<{ slug: string; caption: string; ig_media_id?: string; error?: string; image_url?: string; story_url?: string }> = [];

  const token = dry ? null : await getIgAccessToken();
  if (!dry && !token) {
    return { ok: false, error: "Falta IG_ACCESS_TOKEN" };
  }


  const ordered = [...(rows ?? [])].sort((a, b) => relevance(b as never) - relevance(a as never));

  for (const row of ordered) {
    if (results.length >= limit) break;
    const id = String(row.id);
    const state = await igState(id);
    if (state && (state.status === "published" || state.status === "skipped")) continue;

    // Válvula de seguridad: sólo salen a Instagram notas con verificación
    // cruzada (2+ fuentes coincidentes) y sin lenguaje de rumor.
    const verified = /(^|·\s*)(verificado|fuente unica)\b/i.test(String(row.source ?? ""));
    const rumor = RUMOR_RX.test(`${row.title ?? ""} ${row.excerpt ?? ""}`);
    if (!verified || rumor) continue;

    // La nota debe pasar la puerta de calidad antes de convertirse en post.
    const quality = reviewArticleQuality({
      title: String(row.title ?? ""),
      excerpt: String(row.excerpt ?? ""),
      content: String(row.content ?? ""),
    });
    if (!quality.ok) {
      console.warn(`[ig] bloqueada por calidad (${issuesToText(quality.issues)}): ${row.slug}`);
      continue;
    }

    const post = writeInstagramPost({
      title: quality.clean.title,
      excerpt: quality.clean.excerpt,
      content: quality.clean.content,
      category: String(row.category ?? "historias"),
      slug: String(row.slug ?? ""),
    });

    const draftCaption = state?.caption?.trim() ? state.caption.trim() : post.caption;
    const captionCheck = reviewCaptionQuality(draftCaption, quality.clean.title);
    if (!captionCheck.ok) {
      console.warn(`[ig] caption bloqueado (${issuesToText(captionCheck.issues)}): ${row.slug}`);
      continue;
    }
    const caption = captionCheck.clean;
    // Portada 4:5 (1080x1350) e historia 9:16 (1080x1920) con el logo de DelDeporte.
    const coverUrl = coverUrlForSlug(String(row.slug));
    const storyUrl = storyUrlForSlug(String(row.slug));

    if (dry) {
      results.push({ slug: String(row.slug), caption, image_url: coverUrl, story_url: storyUrl });
      continue;
    }


    try {
      const mediaId = await publishToInstagram(token!, coverUrl, caption, { storyImageUrl: storyUrl });

      await supabaseAdmin.from("ig_posts" as never).upsert(
        {
          article_id: id,
          ig_media_id: mediaId,
          caption,
          image_url: coverUrl,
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
        { article_id: id, caption, image_url: coverUrl, status: "error", error: message.slice(0, 500) } as never,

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
        if (!(await authorizedRssRequest(request))) return new Response(null, { status: 401 });
        const url = new URL(request.url);
        const dry = url.searchParams.get("dry") === "1";
        const limit = Math.max(1, Math.min(4, Number(url.searchParams.get("limit") ?? "1")));
        return Response.json(await run(limit, dry));
      },
      POST: async ({ request }) => {
        if (!(await authorizedRssRequest(request))) return new Response(null, { status: 401 });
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
