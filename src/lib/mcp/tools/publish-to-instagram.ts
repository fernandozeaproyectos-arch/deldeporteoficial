import { requireAction } from "@/lib/editorial-access";
import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, runtimeEnv } from "../supabase";

// Flujo nuevo de Meta: "Instagram API with Instagram Login".
// La publicación real vive en @/lib/instagram.server (espera a que el
// contenedor esté FINISHED antes de publicar).



async function getToken(): Promise<string> {
  const { getIgAccessToken } = await import("@/lib/ig-token.server");
  const token = (await getIgAccessToken()) ?? runtimeEnv("IG_ACCESS_TOKEN");
  if (!token) throw new ToolError("Falta IG_ACCESS_TOKEN (token IGAA de Instagram Login)");
  return token;
}

export default defineTool({
  name: "publish_to_instagram",
  title: "Publicar en Instagram",
  description:
    "Publica una imagen con caption en el feed de @deldeporte.oficial y, opcionalmente, una historia 9:16 generada automáticamente con la misma foto, logo y CTA posicionado más arriba para no tapar el logo. La portada debe respetar las reglas de diseño de get_brand_guidelines (foto sin tapar, titular corto en zona de respiro, logo en esquina inferior derecha).",
  inputSchema: {
    article_slug: z
      .string()
      .describe("Slug de la nota. Si se envía, la portada 4:5 (1080x1350) y la historia 9:16 (1080x1920) con el logo se generan automáticamente.")
      .optional(),
    image_url: z
      .string()
      .describe("URL pública absoluta de la portada 4:5 (1080x1350). Opcional si se envía article_slug.")
      .optional(),
    caption: z.string().describe("Caption de 60-80 palabras, sin emojis, con 8-10 hashtags al final."),
    article_id: z.string().describe("UUID de la nota asociada, para no repetir publicaciones.").optional(),
    also_story: z.boolean().describe("Sube también la imagen a Historias. Por defecto true.").optional(),
    story_image_url: z
      .string()
      .describe("URL 9:16 para la historia; si se omite y se envía article_slug se genera automáticamente.")
      .optional(),
  },

  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("No autenticado");
    const supabase = supabaseForUser(ctx);
    await requireAction({ supabase, userId: ctx.getUserId() }, "instagram");
    const token = await getToken();

    // Puerta de calidad del caption: sin HTML sin decodificar, sin frases
    // repetidas y sin mezclar otra noticia distinta a la del artículo.
    const { reviewCaptionQuality, issuesToText } = await import("@/lib/content-quality");
    let referenceTitle = "";
    if (input.article_slug || input.article_id) {
      const { data: art } = await (input.article_id
        ? supabase.from("articles").select("title").eq("status", "published").eq("id", input.article_id)
        : supabase.from("articles").select("title").eq("status", "published").eq("slug", input.article_slug!)
      ).maybeSingle();
      if (!art) throw new ToolError("Artículo no publicado");
      referenceTitle = String(art.title);
    }
    const captionCheck = reviewCaptionQuality(input.caption, referenceTitle);
    if (!captionCheck.ok) {
      throw new ToolError(`Caption bloqueado: ${issuesToText(captionCheck.issues)}.`);
    }
    const caption = captionCheck.clean;

    if (input.article_id) {
      const { data: existing } = await supabase
        .from("ig_posts")
        .select("id")
        .eq("article_id", input.article_id)
        .maybeSingle();
      if (existing) {
        return { content: [{ type: "text", text: "Esa nota ya se publicó en Instagram. Se omite." }] };
      }
    }

    const { coverUrlForSlug, storyUrlForSlug } = await import("@/lib/ig-cover.server");
    const { nextCoverVariant } = await import("@/lib/ig-variant.server");
    const coverUrl = input.article_slug
      ? coverUrlForSlug(input.article_slug, undefined, await nextCoverVariant())
      : input.image_url;
    const storyUrl = input.article_slug ? storyUrlForSlug(input.article_slug) : input.story_image_url;
    if (!coverUrl) throw new ToolError("Falta article_slug o image_url");


    const { createAndPublish } = await import("@/lib/instagram.server");
    const mediaId = await createAndPublish(token, {
      image_url: coverUrl,
      caption,
    });

    let storyId: string | null = null;
    if (input.also_story !== false) {
      try {
        storyId = await createAndPublish(token, {
          image_url: storyUrl ?? coverUrl,
          media_type: "STORIES",
        });
      } catch (e) {
        storyId = null;
        console.error("[mcp] historia falló");
      }
    }



    if (input.article_id) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      await supabaseAdmin
        .from("ig_posts" as never)
        .insert({ article_id: input.article_id, ig_media_id: mediaId } as never);
    }

    const result = { ig_media_id: mediaId, story_media_id: storyId };
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
  },
});
