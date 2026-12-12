import { requireAction } from "@/lib/editorial-access";
import { defineTool } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { supabaseForUser } from "../supabase";

export default defineTool({
  name: "list_recent_articles",
  title: "Listar notas recientes",
  description:
    "Lista las notas más recientes de DelDeporte.com. Permite filtrar por estado, categoría y excluir las que ya se publicaron en Instagram (pending_instagram).",
  inputSchema: {
    limit: z.number().int().describe("Cantidad de notas a devolver (1-50).").optional(),
    status: z.string().describe("draft | review | scheduled | published | archived").optional(),
    category: z.string().describe("Categoría del sitio, p. ej. futbol o nba.").optional(),
    pending_instagram: z
      .boolean()
      .describe("Si es true, sólo devuelve notas publicadas que aún NO se han publicado en Instagram.")
      .optional(),
  },
  annotations: { readOnlyHint: true, openWorldHint: false },
  handler: async (input, ctx) => {
    if (!ctx.isAuthenticated()) {
      return { content: [{ type: "text", text: "No autenticado" }], isError: true };
    }
    const supabase = supabaseForUser(ctx);
    await requireAction({ supabase, userId: ctx.getUserId() }, "cms");
    const limit = Math.min(Math.max(input.limit ?? 10, 1), 50);

    let query = supabase
      .from("articles")
      .select(
        "id, slug, title, excerpt, category, article_type, status, author, image_url, published_at, updated_at",
      )
      .order("published_at", { ascending: false })
      .limit(input.pending_instagram ? 50 : limit);

    if (input.status) query = query.eq("status", input.status as never);
    else if (input.pending_instagram) query = query.eq("status", "published" as never);
    if (input.category) query = query.eq("category", input.category as never);

    const { data, error } = await query;
    if (error) return { content: [{ type: "text", text: error.message }], isError: true };

    let rows = data ?? [];
    if (input.pending_instagram && rows.length > 0) {
      const { data: posted } = await supabase
        .from("ig_posts")
        .select("article_id")
        .in("article_id", rows.map((r) => r.id as string));
      const done = new Set((posted ?? []).map((p) => p.article_id as string));
      rows = rows.filter((r) => !done.has(r.id as string)).slice(0, limit);
    }

    const articles = rows.map((r) => ({
      ...r,
      url: `https://deldeporte.com/noticia/${r.slug}`,
    }));

    return {
      content: [{ type: "text", text: JSON.stringify(articles, null, 2) }],
      structuredContent: { articles },
    };
  },
});
