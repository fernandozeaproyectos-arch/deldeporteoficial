import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { requireAction } from "@/lib/editorial-access";
import { reviewArticleQuality, issuesToText, reviewPublication } from "@/lib/content-quality";
import { verifiedCoverMetadata } from "@/lib/cover-delivery";
import { supabaseForUser } from "../supabase";
import { EDITORIAL_CATEGORIES, EDITORIAL_TYPES, portalPhotoUrl, requestedStatus } from "../editorial-draft";

const photoUrl = z.string().refine(portalPhotoUrl, "Usa una fotografía devuelta por upload_editorial_image.");
const photo = z.object({
  url: photoUrl,
  caption: z.string().trim().min(3).max(300),
  credit: z.string().trim().min(2).max(160),
});
const FIELDS = [
  "title", "excerpt", "content", "slug", "article_type", "category", "source", "source_url",
  "image_url", "image_credit", "image_caption", "gallery_images",
  "seo_title", "seo_description", "featured",
] as const;

export default defineTool({
  name: "edit_editorial_article",
  title: "Editar o publicar reportaje",
  description: "Edita título, contenido, fuente, portada, fotografías de respaldo, SEO y destaque de un artículo existente sin cambiar su autoría. Por defecto conserva el estado. Solo una instrucción explícita status=published solicita publicar; la puerta editorial puede devolverlo a revisión.",
  inputSchema: {
    id: z.string().uuid(),
    title: z.string().trim().min(3).max(220).optional(),
    excerpt: z.string().trim().min(10).max(500).optional(),
    content: z.string().trim().min(20).max(100000).optional(),
    slug: z.string().regex(/^[a-z0-9-]{3,220}$/).optional(),
    category: z.enum(EDITORIAL_CATEGORIES).optional(),
    article_type: z.enum(EDITORIAL_TYPES).optional(),
    source: z.string().trim().max(120).nullable().optional(),
    source_url: z.string().url().nullable().optional(),
    image_url: photoUrl.nullable().optional(),
    image_caption: z.string().trim().max(300).nullable().optional(),
    image_credit: z.string().trim().max(160).nullable().optional(),
    gallery_images: z.array(photo).max(12).nullable().optional(),
    seo_title: z.string().trim().max(120).nullable().optional(),
    seo_description: z.string().trim().max(220).nullable().optional(),
    featured: z.boolean().optional(),
    status: z.enum(["draft", "review", "published"]).optional(),
  },
  annotations: { readOnlyHint: false, destructiveHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    const userId = ctx.getUserId();
    if (!ctx.isAuthenticated() || !userId) throw new ToolError("No autenticado");
    const supabase = supabaseForUser(ctx);
    const context = { supabase, userId };
    await requireAction(context, "writeMcp");
    if (input.status === "published" || input.featured !== undefined) await requireAction(context, "publish");

    const { data: current, error } = await supabase.from("articles")
      .select("id,slug,title,excerpt,content,category,article_type,status,author,is_original,source,source_url,image_url,image_caption,image_credit,gallery_images,seo_title,seo_description,featured,updated_at")
      .eq("id", input.id).maybeSingle();
    if (error || !current) throw new ToolError("Nota no encontrada o sin permisos.");
    if (current.status === "published" || ["scheduled", "archived"].includes(current.status)) {
      await requireAction(context, "publish");
    }
    if (current.status === "published" && input.slug && input.slug !== current.slug) {
      throw new ToolError("Conserva la URL de una nota ya publicada.");
    }
    if (["scheduled", "archived"].includes(current.status)) {
      throw new ToolError("Gestiona las notas programadas o archivadas desde el panel editorial.");
    }

    const patch: Record<string, unknown> = {};
    for (const key of FIELDS) {
      if (input[key] !== undefined) patch[key] = input[key];
    }
    const candidate = { ...current, ...patch };
    const textEdited = ["title", "excerpt", "content"].some((key) => key in patch);
    if (textEdited) {
      const quality = reviewArticleQuality({ title: candidate.title, excerpt: candidate.excerpt, content: candidate.content });
      if (!quality.ok) throw new ToolError("Revisa el texto: " + issuesToText(quality.issues));
      Object.assign(patch, quality.clean);
      Object.assign(candidate, quality.clean);
    }

    const target = input.status ?? current.status;
    const now = new Date().toISOString();
    let reasons: string[] = [];
    if (target === "published") {
      const review = reviewPublication({
        title: candidate.title, excerpt: candidate.excerpt, content: candidate.content,
        category: candidate.category, articleType: candidate.article_type,
        preserveHeadline: true,
        // A genuine own correspondent report is already a protected DB origin.
        // Do not invent an external source for it. Other notes keep the source gate.
        ...(!current.is_original || candidate.source_url || candidate.source
          ? { source: candidate.source, sourceUrl: candidate.source_url }
          : {}),
      });
      reasons = [...review.reasons];
      if (!candidate.image_url || !portalPhotoUrl(candidate.image_url)) {
        reasons.push("Falta una portada propia o autorizada subida desde la redacción.");
      }
      if (!String(candidate.image_credit ?? "").trim()) reasons.push("Falta el crédito de la portada.");
      if (!String(candidate.image_caption ?? "").trim()) reasons.push("Falta el pie de foto de la portada.");

      if (candidate.image_url && portalPhotoUrl(candidate.image_url)) {
        // Shared cover exclusivity checker, with a verified portal-only URL.
        // The service client is read-only here; the article mutation is user-authenticated.
        const [{ supabaseAdmin }, { loadCoverRegistry }, { exclusiveCoverProblem }] = await Promise.all([
          import("@/integrations/supabase/client.server"),
          import("@/lib/cover-registry.server"),
          import("@/lib/cover-image.server"),
        ]);
        const problem = await exclusiveCoverProblem(candidate.image_url, await loadCoverRegistry(supabaseAdmin), input.id, current.status === "published");
        if (problem) reasons.push("Portada: " + problem);
        Object.assign(patch, verifiedCoverMetadata(candidate.image_url, current.image_url, problem, now));
      }

      // Validate the complete gallery, including images saved in an earlier draft.
      if (Array.isArray(candidate.gallery_images)) {
        const seen = new Set([candidate.image_url]);
        for (const asset of candidate.gallery_images) {
          if (!asset || typeof asset.url !== "string" || !portalPhotoUrl(asset.url) ||
              !String(asset.caption ?? "").trim() || !String(asset.credit ?? "").trim()) {
            reasons.push("Cada fotografía de respaldo requiere archivo autorizado, pie y crédito.");
            continue;
          }
          if (seen.has(asset.url)) reasons.push("No repitas la portada ni las imágenes de respaldo.");
          seen.add(asset.url);
        }
      }
      Object.assign(patch, review.clean);
    }

    const status = requestedStatus(current.status, input.status, reasons);
    if (status !== current.status || input.status !== undefined) patch.status = status;
    if (status === "published" && current.status !== "published") patch.published_at = now;
    if (status !== "published" && input.featured === true) {
      // Do not leave a failed draft featured.
      if (target !== "published") throw new ToolError("El destaque se aplica al publicar.");
      patch.featured = false;
    }
    if (["title", "excerpt", "content"].some((key) => key in patch && patch[key] !== current[key])) {
      patch.content_modified_at = now;
    }
    patch.updated_at = now;
    // Optimistic version check: do not overwrite a human editor's concurrent edits.
    const { data: updated, error: saveError } = await supabase.from("articles").update(patch)
      .eq("id", input.id).eq("status", current.status).eq("updated_at", current.updated_at)
      .select("id,slug,status,author").maybeSingle();
    if (saveError || !updated) throw new ToolError("No se pudo guardar: revisa permisos o una edición concurrente.");
    const result = {
      ...updated,
      url: updated.status === "published" ? "https://deldeporte.com/noticia/" + updated.slug : undefined,
      warning: reasons.length ? "Pendiente de revisión: " + reasons.join(" ") : undefined,
    };
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
  },
});
