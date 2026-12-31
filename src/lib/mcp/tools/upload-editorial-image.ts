import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { requireAction } from "@/lib/editorial-access";
import { supabaseForUser } from "../supabase";
import { uploadSignature } from "../editorial-draft";

const MAX_BYTES = 4 * 1024 * 1024;
export default defineTool({
  name: "upload_editorial_image",
  title: "Subir fotografía editorial",
  description: "Sube una fotografía autorizada al almacenamiento editorial del portal. No publica ninguna nota. Usa únicamente material propio o con autorización; elimina o difumina identificadores privados antes de subirlo. JPEG, PNG o WebP de hasta 4 MiB.",
  inputSchema: {
    base64: z.string().min(16).max(Math.ceil(MAX_BYTES / 3) * 4)
      .regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/),
    content_type: z.enum(["image/jpeg", "image/png", "image/webp"]),
    rights_confirmed: z.literal(true).describe("El usuario confirmó derechos de publicación y privacidad."),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    const userId = ctx.getUserId();
    if (!ctx.isAuthenticated() || !userId) throw new ToolError("No autenticado");
    const supabase = supabaseForUser(ctx);
    await requireAction({ supabase, userId }, "images");
    const bytes = Buffer.from(input.base64, "base64");
    if (bytes.length > MAX_BYTES || uploadSignature(bytes) !== input.content_type || !input.rights_confirmed) {
      throw new ToolError("La fotografía no tiene un formato permitido o supera 4 MiB.");
    }
    const ext = input.content_type === "image/jpeg" ? "jpg" : input.content_type.split("/")[1];
    const path = userId + "/" + Date.now() + "-" + crypto.randomUUID() + "." + ext;
    const { error } = await supabase.storage.from("article-images")
      .upload(path, bytes, { contentType: input.content_type, upsert: false, cacheControl: "31536000" });
    if (error) throw new ToolError("No fue posible subir la fotografía.");
    const result = { url: "https://www.deldeporte.com/api/public/article-image?path=" + encodeURIComponent(path) };
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
  },
});
