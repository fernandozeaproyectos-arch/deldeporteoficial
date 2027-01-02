import { requireAction } from "@/lib/editorial-access";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export interface IgQueueItem {
  article_id: string;
  slug: string;
  title: string;
  category: string;
  image_url: string | null;
  published_at: string;
  caption: string;
  ig_status: "pending" | "published" | "skipped" | "error";
  ig_media_id: string | null;
  posted_at: string | null;
  ig_error: string | null;
}

/** Cola de Instagram: noticias publicadas + estado de su post. */
export const listInstagramQueue = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { limit?: number } | undefined) => d ?? {})
  .handler(async ({ data, context }) => {
    await requireAction(context, "instagram");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { writeInstagramPost } = await import("@/lib/ig-post-writer.server");

    const limit = Math.min(Math.max(data.limit ?? 40, 1), 100);
    const { data: rows, error } = await supabaseAdmin
      .from("articles")
      .select("id, slug, title, excerpt, content, category, image_url, published_at")
      .eq("status", "published" as never)
      .order("published_at", { ascending: false })
      .limit(limit);
    if (error) throw new Error(error.message);

    const ids = (rows ?? []).map((r: any) => String(r.id));
    const { data: posts } = await supabaseAdmin
      .from("ig_posts" as never)
      .select("article_id, ig_media_id, posted_at, caption, status, error")
      .in("article_id", ids.length ? ids : ["00000000-0000-0000-0000-000000000000"]);

    const byArticle = new Map<string, any>();
    for (const p of (posts ?? []) as any[]) byArticle.set(String(p.article_id), p);

    const items: IgQueueItem[] = (rows ?? []).map((r: any) => {
      const post = byArticle.get(String(r.id));
      const draft = writeInstagramPost({
        title: String(r.title ?? ""),
        excerpt: String(r.excerpt ?? ""),
        content: String(r.content ?? ""),
        category: String(r.category ?? "historias"),
        slug: String(r.slug ?? ""),
      }).caption;
      return {
        article_id: String(r.id),
        slug: String(r.slug ?? ""),
        title: String(r.title ?? ""),
        category: String(r.category ?? ""),
        image_url: r.image_url ?? null,
        published_at: String(r.published_at ?? ""),
        caption: post?.caption ?? draft,
        ig_status: (post?.status as IgQueueItem["ig_status"]) ?? (post ? "published" : "pending"),
        ig_media_id: post?.ig_media_id ?? null,
        posted_at: post?.posted_at ?? null,
        ig_error: post?.error ?? null,
      };
    });

    return {
      items,
      stats: {
        published: items.filter((i) => i.ig_status === "published").length,
        pending: items.filter((i) => i.ig_status === "pending").length,
        skipped: items.filter((i) => i.ig_status === "skipped").length,
        error: items.filter((i) => i.ig_status === "error").length,
      },
    };
  });

/** Vuelve a generar el caption automático de un artículo. */
export const regenerateIgCaption = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { articleId: string }) => z.object({ articleId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAction(context, "instagram");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { writeInstagramPost } = await import("@/lib/ig-post-writer.server");
    const { data: row, error } = await supabaseAdmin
      .from("articles")
      .select("title, excerpt, content, category, slug")
      .eq("id", data.articleId)
      .maybeSingle();
    if (error || !row) throw new Error(error?.message ?? "Artículo no encontrado");
    return {
      caption: writeInstagramPost({
        title: String(row.title ?? ""),
        excerpt: String(row.excerpt ?? ""),
        content: String(row.content ?? ""),
        category: String(row.category ?? "historias"),
        slug: String(row.slug ?? ""),
      }).caption,
    };
  });

/** Publica ahora en Instagram el caption editado por la redacción. */
export const publishArticleToInstagram = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { articleId: string; caption: string; imageUrl?: string; story?: boolean }) =>
    z
      .object({
        articleId: z.string().uuid(),
        caption: z.string().min(10).max(2200),
        imageUrl: z.string().url().optional(),
        story: z.boolean().optional(),
      })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAction(context, "instagram");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { getIgAccessToken } = await import("@/lib/ig-token.server");
    const { publishToInstagram } = await import("@/lib/instagram.server");
    const { reviewCaptionQuality, issuesToText } = await import("@/lib/content-quality");

    const { coverUrlForSlug, storyUrlForSlug } = await import("@/lib/ig-cover.server");


    const { data: row } = await supabaseAdmin
      .from("articles")
      .select("slug, title, image_url")
      .eq("status", "published")
      .eq("id", data.articleId)
      .maybeSingle();
    if (!row?.image_url) throw new Error("La noticia no tiene portada; Instagram requiere imagen.");

    // Puerta de calidad: el caption no puede llevar HTML sin decodificar,
    // frases repetidas ni mezclar otra noticia.
    const check = reviewCaptionQuality(data.caption, String(row.title ?? ""));
    if (!check.ok) throw new Error(`Caption bloqueado — ${issuesToText(check.issues)}`);
    const caption = check.clean;

    // Siempre se publica la portada 4:5 con el logo de DelDeporte.
    const { nextCoverVariant } = await import("@/lib/ig-variant.server");
    const imageUrl = data.imageUrl ?? coverUrlForSlug(String(row.slug), undefined, await nextCoverVariant());
    const storyImageUrl = data.story !== false ? storyUrlForSlug(String(row.slug)) : undefined;


    const token = await getIgAccessToken();
    if (!token) throw new Error("Falta el token de Instagram (IG_ACCESS_TOKEN).");

    try {
      const mediaId = await publishToInstagram(token, imageUrl, caption, {
        story: data.story,
        storyImageUrl,
      });

      await supabaseAdmin.from("ig_posts" as never).upsert(
        {
          article_id: data.articleId,
          ig_media_id: mediaId,
          caption,
          image_url: imageUrl,
          status: "published",
          error: null,
          posted_at: new Date().toISOString(),
        } as never,
        { onConflict: "article_id" } as never,
      );
      return { ok: true, ig_media_id: mediaId };
    } catch (e) {
      const message = (e as Error).message;
      await supabaseAdmin.from("ig_posts" as never).upsert(
        {
          article_id: data.articleId,
          caption,
          image_url: imageUrl,
          status: "error",
          error: message.slice(0, 500),
        } as never,
        { onConflict: "article_id" } as never,
      );
      throw new Error(message);
    }
  });

/** Marca una noticia para que el automático no la publique (o revierte). */
export const setIgSkip = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { articleId: string; skip: boolean; caption?: string }) =>
    z
      .object({ articleId: z.string().uuid(), skip: z.boolean(), caption: z.string().max(2200).optional() })
      .parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAction(context, "instagram");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (!data.skip) {
      await supabaseAdmin
        .from("ig_posts" as never)
        .delete()
        .eq("article_id", data.articleId)
        .neq("status", "published");
      return { ok: true, status: "pending" as const };
    }
    await supabaseAdmin.from("ig_posts" as never).upsert(
      {
        article_id: data.articleId,
        caption: data.caption ?? null,
        status: "skipped",
        error: null,
      } as never,
      { onConflict: "article_id" } as never,
    );
    return { ok: true, status: "skipped" as const };
  });

/** Guarda el caption editado sin publicar (borrador para el automático). */
export const saveIgCaption = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { articleId: string; caption: string }) =>
    z.object({ articleId: z.string().uuid(), caption: z.string().min(10).max(2200) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAction(context, "instagram");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: existing } = await supabaseAdmin
      .from("ig_posts" as never)
      .select("status")
      .eq("article_id", data.articleId)
      .maybeSingle();
    if ((existing as any)?.status === "published") {
      throw new Error("Esta noticia ya se publicó en Instagram.");
    }
    await supabaseAdmin.from("ig_posts" as never).upsert(
      { article_id: data.articleId, caption: data.caption, status: "draft", error: null } as never,
      { onConflict: "article_id" } as never,
    );
    return { ok: true };
  });

/**
 * Publica en Instagram (post 4:5 + historia 9:16) una nota recién publicada
 * desde el panel, generando el caption automáticamente.
 */
export const autoPublishArticleToInstagram = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { articleId: string }) => z.object({ articleId: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAction(context, "instagram");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { writeInstagramPost } = await import("@/lib/ig-post-writer.server");
    const { getIgAccessToken } = await import("@/lib/ig-token.server");
    const { publishToInstagram } = await import("@/lib/instagram.server");
    const { coverUrlForSlug, storyUrlForSlug } = await import("@/lib/ig-cover.server");

    const { data: row } = await supabaseAdmin
      .from("articles")
      .select("id, slug, title, excerpt, content, category, image_url, status")
      .eq("is_original", false)
      .eq("id", data.articleId)
      .maybeSingle();
    if (!row) throw new Error("Artículo no encontrado");
    if (row.status !== "published") throw new Error("La nota debe estar publicada");
    if (!row.image_url) throw new Error("La noticia no tiene portada; Instagram requiere imagen.");

    const { data: existing } = await supabaseAdmin
      .from("ig_posts" as never)
      .select("status")
      .eq("article_id", data.articleId)
      .maybeSingle();
    if ((existing as { status?: string } | null)?.status === "published") {
      return { ok: true, skipped: true as const, ig_media_id: null };
    }

    const caption = writeInstagramPost({
      title: String(row.title ?? ""),
      excerpt: String(row.excerpt ?? ""),
      content: String(row.content ?? ""),
      category: String(row.category ?? "historias"),
      slug: String(row.slug ?? ""),
    }).caption;

    const token = await getIgAccessToken();
    if (!token) throw new Error("Falta el token de Instagram (IG_ACCESS_TOKEN).");

    const { nextCoverVariant } = await import("@/lib/ig-variant.server");
    const imageUrl = coverUrlForSlug(String(row.slug), undefined, await nextCoverVariant());
    const storyImageUrl = storyUrlForSlug(String(row.slug));

    try {
      const mediaId = await publishToInstagram(token, imageUrl, caption, { storyImageUrl });
      await supabaseAdmin.from("ig_posts" as never).upsert(
        {
          article_id: data.articleId,
          ig_media_id: mediaId,
          caption,
          image_url: imageUrl,
          status: "published",
          error: null,
          posted_at: new Date().toISOString(),
        } as never,
        { onConflict: "article_id" } as never,
      );
      return { ok: true, skipped: false as const, ig_media_id: mediaId };
    } catch (e) {
      const message = (e as Error).message;
      await supabaseAdmin.from("ig_posts" as never).upsert(
        { article_id: data.articleId, caption, image_url: imageUrl, status: "error", error: message.slice(0, 500) } as never,
        { onConflict: "article_id" } as never,
      );
      throw new Error(message);
    }
  });

/** Vista previa de la selección automática: qué saldría ahora y por qué se descarta cada nota. */
export const previewAutoInstagram = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "instagram");
    const { runAutoInstagram } = await import("@/lib/ig-auto.server");
    const r = await runAutoInstagram({ limit: 1, dry: true });
    // Sin noticia de las prioridades, sale una pieza de datos: se muestra cuál.
    let data: { due: boolean; why: string; post: string; story: string; caption: string } | null = null;
    if (!r.decisions.some((d) => d.decision === "publicar")) {
      try {
        const { planDataCard } = await import("@/lib/ig-data-cards.server");
        const { embedImages } = await import("@/lib/ig-cards.server");
        const { cardSvg, cardCaption } = await import("@/lib/ig-cards");
        const { ISOTIPO_JPEG_B64 } = await import("@/lib/ig-logo");
        const now = await planDataCard();
        const plan = now.candidate ? now : await planDataCard(Date.now(), true);
        if (plan.candidate) {
          const p = await embedImages(plan.candidate.payload);
          const logo = `data:image/jpeg;base64,${ISOTIPO_JPEG_B64}`;
          data = { due: now.due, why: now.due ? now.why : `${plan.why} (ahora no toca: ${now.why})`, post: cardSvg(p, "post", logo), story: cardSvg(p, "story", logo), caption: cardCaption(p) };
        }
      } catch {
        data = null;
      }
    }
    return { ...r, data };
  });
