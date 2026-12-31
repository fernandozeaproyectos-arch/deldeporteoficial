import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { z } from "zod";
import { allowed, requireAction } from "@/lib/editorial-access";
import { reviewArticleQuality, issuesToText } from "@/lib/content-quality";
import { supabaseForUser } from "../supabase";
import { editorialAuthors, NEWSROOM_AUTHOR } from "../editorial-authors.server";
import { EDITORIAL_CATEGORIES, EDITORIAL_TYPES, editorialSlug, requireSelectedAuthor } from "../editorial-draft";

export default defineTool({
  name: "create_editorial_draft",
  title: "Crear borrador con firma elegida",
  description: "Crea un borrador privado en la redacción. Llama primero a list_editorial_authors y pregunta qué firma debe llevar. No publica ni comparte en redes. Para un corresponsal aplica la delegación administrativa auditada; para otro redactor se usa la reasignación auditada.",
  inputSchema: {
    title: z.string().trim().min(3).max(220),
    excerpt: z.string().trim().min(10).max(500),
    content: z.string().trim().min(20).max(100000),
    category: z.enum(EDITORIAL_CATEGORIES),
    article_type: z.enum(EDITORIAL_TYPES).default("noticia"),
    author_key: z.string().min(1).max(100).describe("Clave exacta devuelta por list_editorial_authors. No elegir automáticamente."),
    attribution_confirmed: z.boolean().default(false).describe("Confirma que el usuario autorizó la firma seleccionada."),
    request_id: z.string().uuid().optional().describe("UUID estable para reintentos de delegación a un corresponsal; obligatorio en ese caso."),
    slug: z.string().regex(/^[a-z0-9-]{3,220}$/).optional(),
  },
  annotations: { readOnlyHint: false, destructiveHint: false, openWorldHint: false },
  handler: async (input, ctx) => {
    const userId = ctx.getUserId();
    if (!ctx.isAuthenticated() || !userId) throw new ToolError("No autenticado");
    const supabase = supabaseForUser(ctx);
    const context = { supabase, userId };
    const roles = await requireAction(context, "writeMcp");
    const author = requireSelectedAuthor(
      await editorialAuthors(supabase, userId, roles), input.author_key, input.attribution_confirmed,
    );
    const quality = reviewArticleQuality({ title: input.title, excerpt: input.excerpt, content: input.content });
    if (!quality.ok) throw new ToolError("Revisa el texto: " + issuesToText(quality.issues));
    const slug = input.slug || editorialSlug(quality.clean.title);
    if (slug.length < 3) throw new ToolError("Slug inválido.");
    const now = new Date().toISOString();
    const base = {
      ...quality.clean, category: input.category, article_type: input.article_type,
      status: "draft", slug, updated_at: now, content_modified_at: now,
    };
    let id: string;
    let actualSlug = slug;
    let actualAuthor = author.name;
    let warning: string | undefined;

    if (author.kind === "correspondent") {
      await requireAction(context, "roles");
      if (!input.request_id) throw new ToolError("Indica request_id para una delegación auditada y segura.");
      const { data, error } = await supabase.rpc("quick_dispatch", { payload: {
        item: null, version: null, bureau: author.key.slice("correspondent:".length),
        project: "", topic: input.article_type === "reportaje" ? "Reportaje" :
          input.article_type === "entrevista" ? "Entrevista" : "",
        title: quality.clean.title, description: quality.clean.excerpt,
        kind: "Artículo", category: input.category, body: quality.clean.content,
        recorded: null, asset: null, poster: null, url: "", stream: null,
        begins: null, ends: null, confirmed: false, mode: "draft",
        delegated: true, authorized: true, requestId: input.request_id,
      } });
      if (error || !data) throw new ToolError("No se pudo crear la delegación editorial.");
      id = String(data);
      // The RPC owns author_id, original-content flags and audit history. Do not change them.
      // A repeated request must never replace another editor's changes or publish a draft.
      const { data: current, error: readError } = await supabase.from("articles")
        .select("slug,author,status,title,excerpt,content,updated_at").eq("id", id).maybeSingle();
      if (readError || !current || current.status !== "draft") {
        throw new ToolError("La operación previa no está disponible como borrador; no se modificó.");
      }
      actualSlug = current.slug;
      actualAuthor = current.author;
      if (current.slug === "original-" + id && current.title === quality.clean.title &&
          current.excerpt === quality.clean.excerpt && current.content === quality.clean.content) {
        const { data: updated, error: updateError } = await supabase.from("articles")
          .update(base).eq("id", id).eq("status", "draft").eq("updated_at", current.updated_at)
          .select("id,slug,author").maybeSingle();
        if (updateError || !updated) {
          warning = "Borrador creado con la firma elegida; falta completar los metadatos. Usa edit_editorial_article con su ID.";
        } else {
          actualSlug = updated.slug;
          actualAuthor = updated.author;
        }
      } else {
        warning = "Este identificador ya tenía un borrador. No se sobrescribió; edítalo por ID si corresponde.";
      }
    } else {
      const selectedAccount = author.kind === "staff" ? author.key.slice("staff:".length) : userId;
      const assigningOther = selectedAccount !== userId;
      if (assigningOther) await requireAction(context, "roles");
      const signature = assigningOther || !allowed(roles, "publish") ? NEWSROOM_AUTHOR.name : author.name;
      const { data, error } = await supabase.from("articles").insert({
        ...base, author_id: userId, author: signature, featured: false,
        created_by: userId, content_origin: "newsroom", published_at: now,
      }).select("id,slug,author").single();
      if (error || !data) throw new ToolError("No se pudo guardar el borrador: " + (error?.message ?? "sin ID"));
      id = data.id;
      actualSlug = data.slug;
      actualAuthor = data.author;
      if (assigningOther) {
        // Reassignment is audited by the existing security-definer RPC. Never impersonate.
        const { error: assignmentError } = await supabase.rpc("reassign_article", {
          p_id: id, p_author: selectedAccount, p_reason: "Autoría confirmada por administrador en Codex",
        });
        if (assignmentError) {
          warning = "Borrador privado guardado sin reasignar la firma. No publiques hasta resolver la atribución.";
        } else {
          actualAuthor = author.name;
        }
      }
    }
    const result = { id, slug: actualSlug, author: actualAuthor, status: "draft", warning };
    return { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result };
  },
});
