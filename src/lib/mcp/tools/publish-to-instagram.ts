import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser, runtimeEnv } from "../supabase";

// Flujo nuevo de Meta: "Instagram API with Instagram Login".
// Dominio graph.instagram.com, tokens IGAA, sin Página de Facebook.
const IG_API = "https://graph.instagram.com/v23.0";

async function igPost(path: string, body: Record<string, unknown>, token: string) {
  const res = await fetch(`${IG_API}/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...body, access_token: token }),
  });
  const text = await res.text();
  if (!res.ok) throw new ToolError(`Instagram ${res.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text) as { id?: string };
}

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
    "Publica una imagen con caption en el feed de @deldeporte.oficial y, opcionalmente, la misma imagen en Historias. La portada debe respetar las reglas de diseño de get_brand_guidelines (foto sin tapar, titular corto en zona de respiro, logo en esquina inferior derecha).",
  inputSchema: {
    image_url: z.string().describe("URL pública absoluta de la portada 1:1 (1080x1080)."),
    caption: z.string().describe("Caption de 60-80 palabras, sin emojis, con 8-10 hashtags al final."),
    article_id: z.string().describe("UUID de la nota asociada, para no repetir publicaciones.").optional(),
    also_story: z.boolean().describe("Sube también la imagen a Historias. Por defecto true.").optional(),
    story_image_url: z.string().describe("URL 9:16 para la historia; si se omite se usa image_url.").optional(),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("No autenticado");
    const supabase = supabaseForUser(ctx);
    const token = await getToken();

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

    const container = await igPost("me/media", { image_url: input.image_url, caption: input.caption }, token);
    if (!container.id) throw new ToolError("Instagram no devolvió container id");
    const published = await igPost("me/media_publish", { creation_id: container.id }, token);
    const mediaId = published.id ?? container.id;

    let storyId: string | null = null;
    if (input.also_story !== false) {
      try {
        const storyContainer = await igPost(
          "me/media",
          { image_url: input.story_image_url ?? input.image_url, media_type: "STORIES" },
          token,
        );
        if (storyContainer.id) {
          const storyPub = await igPost("me/media_publish", { creation_id: storyContainer.id }, token);
          storyId = storyPub.id ?? storyContainer.id;
        }
      } catch (e) {
        storyId = null;
        console.error("[mcp] historia falló", e);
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
