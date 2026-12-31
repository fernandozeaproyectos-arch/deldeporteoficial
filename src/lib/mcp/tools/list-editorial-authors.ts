import { requireAction } from "@/lib/editorial-access";
import { defineTool, ToolError } from "@lovable.dev/mcp-js";
import { supabaseForUser } from "../supabase";
import { editorialAuthors } from "../editorial-authors.server";

export default defineTool({
  name: "list_editorial_authors",
  title: "Elegir firma editorial",
  description: "Devuelve las firmas que el usuario autenticado puede elegir. Incluye Redacción y las firmas autorizadas; un administrador puede elegir colaboradores y corresponsales visibles. No asigna ningún autor automáticamente.",
  inputSchema: {},
  annotations: { readOnlyHint: true, openWorldHint: false },
  handler: async (_input, ctx) => {
    const userId = ctx.getUserId();
    if (!ctx.isAuthenticated() || !userId) throw new ToolError("No autenticado");
    const supabase = supabaseForUser(ctx);
    const roles = await requireAction({ supabase, userId }, "writeMcp");
    const authors = await editorialAuthors(supabase, userId, roles);
    return { content: [{ type: "text", text: JSON.stringify(authors) }], structuredContent: { authors } };
  },
});
