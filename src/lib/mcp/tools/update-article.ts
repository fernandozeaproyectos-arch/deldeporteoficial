import { requireAction } from "@/lib/editorial-access";
import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

const CATEGORIES = ["futbol","formula-1","historias","nba","tenis","nfl","motogp"] as const;

export default defineTool({
  name: "update_article",
  title: "Actualizar nota",
  description: "Actualiza campos de una nota existente de DelDeporte.com (por id o slug).",
  inputSchema: {
    id: z.string().describe("UUID de la nota.").optional(),
    slug: z.string().describe("Slug de la nota, alternativa al id.").optional(),
    title: z.string().optional(),
    excerpt: z.string().optional(),
    content: z.string().optional(),
    category: z.enum(CATEGORIES).optional(),
    image_url: z.string().optional(),
    status: z.enum(["draft", "review", "published", "archived"]).optional(),
    seo_title: z.string().optional(),
    seo_description: z.string().optional(),
    featured: z.boolean().optional(),
  },
  annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("No autenticado");
    if (!input.id && !input.slug) throw new ToolError("Debes indicar id o slug");
    const supabase = supabaseForUser(ctx);
    await requireAction({ supabase, userId: ctx.getUserId() }, input.status === "published" || input.status === "archived" ? "publish" : "writeMcp");
    const { reviewArticleQuality, issuesToText, sanitizeText, reviewPublication } = await import("@/lib/content-quality");

    let reviewWarning: string | undefined;
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    for (const key of [
      "title","excerpt","content","category","image_url","status","seo_title","seo_description","featured",
    ] as const) {
      if (input[key] !== undefined) patch[key] = input[key];
    }

    // Si se toca el texto, la versión resultante debe pasar la puerta de calidad.
    if (input.status === "published" || input.title || input.excerpt || input.content) {
      const { data: current } = await (input.id
        ? supabase.from("articles").select("title, excerpt, content, source, source_url").eq("id", input.id)
        : supabase.from("articles").select("title, excerpt, content, source, source_url").eq("slug", input.slug!)
      ).maybeSingle();
      const merged = {
        title: input.title ?? String(current?.title ?? ""),
        excerpt: input.excerpt ?? String(current?.excerpt ?? ""),
        content: input.content ?? String(current?.content ?? ""),
      };
      const quality = reviewArticleQuality(merged);
      if (!quality.ok) {
        throw new ToolError(
          `La actualización no cumple la guía editorial: ${issuesToText(quality.issues)}.`,
        );
      }
      // Puerta ÚNICA de publicación sobre el resultado fusionado.
      const review = reviewPublication({
        ...merged,
        source: (current as any)?.source ?? null,
        sourceUrl: (current as any)?.source_url ?? null,
      });
      if (input.title) patch.title = review.clean.title || quality.clean.title;
      if (input.excerpt) patch.excerpt = review.clean.excerpt;
      if (input.content) patch.content = review.clean.content;
      if (!review.ok && (patch.status ?? "") === "published") {
        patch.status = "review";
        reviewWarning = `Pendiente de revisión: ${review.reasons.join(" ")}`;
      }
    }
    if (input.seo_title) patch.seo_title = sanitizeText(input.seo_title);
    if (input.seo_description) patch.seo_description = sanitizeText(input.seo_description);

    let query = supabase.from("articles").update(patch as never);
    query = input.id ? query.eq("id", input.id) : query.eq("slug", input.slug!);
    const { data, error } = await query.select("id, slug, status").maybeSingle();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };
    if (!data) return { content: [{ type: "text", text: "Nota no encontrada o sin permisos" }], isError: true };

    const result = { ...data, warning: reviewWarning };
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: { article: data, warning: reviewWarning } };
  },
});
