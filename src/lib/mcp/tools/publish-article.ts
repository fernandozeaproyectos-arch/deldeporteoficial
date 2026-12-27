import { requireAction } from "@/lib/editorial-access";
import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

const CATEGORIES = ["futbol","formula-1","historias","nba","tenis","nfl","motogp"] as const;
const TYPES = ["noticia","breaking","live","cronica","entrevista","reportaje","opinion","resultado","galeria","video","podcast","columna"] as const;

function slugify(input: string) {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90);
}

export default defineTool({
  name: "publish_article",
  title: "Publicar nota",
  description:
    "Crea una nota en DelDeporte.com. Respeta la guía editorial: datos duros, sin sensacionalismo y sin información no confirmada.",
  inputSchema: {
    title: z.string().describe("Titular, máximo ~90 caracteres."),
    excerpt: z.string().describe("Entradilla de 1-2 frases."),
    content: z.string().describe("Cuerpo en texto plano o markdown, mínimo 4 párrafos."),
    category: z.enum(CATEGORIES),
    article_type: z.enum(TYPES).optional(),
    slug: z.string().describe("Slug opcional; si se omite se genera del título.").optional(),
    image_url: z.string().describe("URL absoluta de la portada.").optional(),
    source: z.string().describe("Nombre del medio de origen.").optional(),
    source_url: z.string().describe("URL de la nota original. Obligatoria para publicar; bing.com no se acepta.").optional(),
    image_credit: z.string().describe("Crédito de la imagen. Obligatorio si hay portada.").optional(),
    image_caption: z.string().describe("Pie de foto o descripción de la imagen.").optional(),
    status: z.enum(["draft", "review", "published"]).optional(),
    seo_title: z.string().optional(),
    seo_description: z.string().optional(),
    featured: z.boolean().optional(),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) throw new ToolError("No autenticado");
    const supabase = supabaseForUser(ctx);
    await requireAction({ supabase, userId: ctx.getUserId() }, (input.status ?? "published") === "published" ? "publish" : "writeMcp");
    const status = input.status ?? "published";
    const now = new Date().toISOString();

    // Puerta de calidad obligatoria: sin entidades HTML, sin frases repetidas
    // y sin mezcla de temas. Si falla, la nota no se crea.
    const { reviewArticleQuality, issuesToText, sanitizeText, cleanEditorialField, reviewPublication } = await import("@/lib/content-quality");
    const quality = reviewArticleQuality({
      title: input.title,
      excerpt: input.excerpt,
      content: input.content,
    });
    if (!quality.ok) {
      throw new ToolError(
        `La nota no cumple la guía editorial: ${issuesToText(quality.issues)}. Corrige y vuelve a enviarla.`,
      );
    }

    // Puerta ÚNICA de publicación (mismo filtro que el panel).
    const review = reviewPublication({
      ...quality.clean,
      source: input.source ?? null,
      sourceUrl: input.source_url ?? null,
      articleType: input.article_type ?? "noticia",
    });
    if (input.image_url && !input.image_credit?.trim()) {
      review.reasons.push("Falta el crédito de la imagen.");
    }
    if (input.image_url && !input.image_caption?.trim()) {
      review.reasons.push("Falta el pie de foto o descripción de la imagen.");
    }
    const blocked = review.reasons.length > 0;
    const safeStatus = blocked && status === "published" ? "review" : status;
    const row = {
      title: review.clean.title || cleanEditorialField(quality.clean.title),
      slug: input.slug?.trim() || slugify(review.clean.title || quality.clean.title),
      excerpt: cleanEditorialField(review.clean.excerpt),
      content: review.clean.content,
      category: input.category,
      article_type: input.article_type ?? "noticia",
      status: safeStatus,
      image_url: input.image_url ?? null,
      source: input.source ?? null,
      source_url: input.source_url ?? null,
      image_credit: input.image_credit ?? null,
      image_caption: input.image_caption ?? null,
      seo_title: input.seo_title ? sanitizeText(input.seo_title) : null,
      seo_description: input.seo_description ? sanitizeText(input.seo_description) : null,
      featured: input.featured ?? false,
      author: "Redacción DelDeporte",
      author_id: ctx.getUserId(),
      published_at: now,
      updated_at: now,
    };


    const { data, error } = await supabase.from("articles").insert(row as never).select("id, slug").single();
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };

    const result = {
      id: data.id,
      slug: data.slug,
      url: `https://deldeporte.com/noticia/${data.slug}`,
      status: safeStatus,
      warning: blocked ? `Pendiente de revisión: ${review.reasons.join(" ")}` : undefined,
    };
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
  },
});
