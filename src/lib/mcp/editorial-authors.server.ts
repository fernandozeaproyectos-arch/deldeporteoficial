import { allowed } from "@/lib/editorial-access";

export type EditorialAuthor = {
  key: string;
  name: string;
  kind: "newsroom" | "staff" | "correspondent";
};

export const NEWSROOM_AUTHOR: EditorialAuthor = {
  key: "redaccion",
  name: "Redacción DelDeporte",
  kind: "newsroom",
};

/** Public signatures only. Private account lists are administrator-only. */
export async function editorialAuthors(
  supabase: any,
  actor: string,
  roles: readonly string[],
): Promise<EditorialAuthor[]> {
  if (!allowed(roles, "writeMcp")) throw new Error("Forbidden");
  const authors: EditorialAuthor[] = [NEWSROOM_AUTHOR];
  if (!allowed(roles, "publish")) return authors;

  if (!allowed(roles, "roles")) {
    const { data, error } = await supabase
      .from("profiles").select("id,display_name").eq("id", actor).maybeSingle();
    if (error) throw new Error("No se pudo consultar tu firma editorial.");
    if (data?.display_name?.trim()) {
      authors.push({ key: "staff:" + actor, name: data.display_name.trim(), kind: "staff" });
    }
    return authors;
  }

  // Read only after authorization; do not return email, account linkage or private profiles.
  // All writes are performed separately with the authenticated caller, not this client.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const [roleResult, bureauResult] = await Promise.all([
    supabaseAdmin.from("user_roles").select("user_id,role"),
    supabaseAdmin.from("bureaus").select("slug,name").eq("visible", true).order("name"),
  ]);
  if (roleResult.error || bureauResult.error) throw new Error("No se pudieron consultar las firmas autorizadas.");
  const byAccount = new Map<string, string[]>();
  for (const row of roleResult.data ?? []) {
    const list = byAccount.get(row.user_id) ?? [];
    list.push(row.role);
    byAccount.set(row.user_id, list);
  }
  const ids = [...byAccount.entries()].filter(([, r]) => allowed(r, "writeMcp")).map(([id]) => id);
  // Keep each query bounded; never expose private contact information.
  for (let offset = 0; offset < ids.length; offset += 100) {
    const { data, error } = await supabaseAdmin.from("profiles")
      .select("id,display_name").in("id", ids.slice(offset, offset + 100));
    if (error) throw new Error("No se pudieron consultar las firmas de redacción.");
    for (const profile of data ?? []) {
      if (profile.display_name?.trim()) {
        authors.push({ key: "staff:" + profile.id, name: profile.display_name.trim(), kind: "staff" });
      }
    }
  }
  for (const profile of bureauResult.data ?? []) {
    if (profile.name?.trim()) {
      authors.push({ key: "correspondent:" + profile.slug, name: profile.name.trim(), kind: "correspondent" });
    }
  }
  return [NEWSROOM_AUTHOR, ...authors.slice(1).sort((a, b) => a.name.localeCompare(b.name, "es"))];
}
