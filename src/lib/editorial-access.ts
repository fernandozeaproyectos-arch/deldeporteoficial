const staff = ["admin", "editor", "redactor"];
const publishers = ["admin", "editor"];
const permissions = {
  socialImport:["admin","contributor"],
  privatePhoto: ["fotografo", "contributor"], photoAssignments: ["fotografo"],
  cms: staff, images: staff, instagram: publishers, correspondentStats: ["admin"], portalAnalytics: ["admin"],
  save: [...publishers, "redactor"], publish: publishers, roles: ["admin"],
  radar: publishers, translations: publishers, radarSources: ["admin"],
  writeMcp: [...publishers, "redactor"], submission: ["contributor"],
};

export function allowed(roles: readonly string[], action: keyof typeof permissions) {
  if (roles.includes("contributor")) return (action === "socialImport" || action === "submission" || action === "privatePhoto") && roles.length === 1;
  return roles.some(role => permissions[action].includes(role));
}

export async function requireAction(
  ctx: { supabase: any; userId: string | null | undefined },
  action: keyof typeof permissions,
) {
  if (!ctx.userId) throw new Error("Forbidden");
  const { data, error } = await ctx.supabase.from("user_roles").select("role").eq("user_id", ctx.userId);
  const roles: string[] = (data ?? []).map((row: { role: string }) => row.role);
  if (error || !allowed(roles, action)) throw new Error("Forbidden");
  return roles;
}

export function stevenByline(name?: string | null, original = false) {
  return !original && name?.trim().toLowerCase() === "steven cudriz";
}

/** Firma que ve el público: mientras el perfil de Steven Cudriz está oculto, sus notas salen como Redacción DelDeporte. */
export function publicAuthor(name?: string | null, original = false) {
  return !name?.trim() || stevenByline(name, original) ? "Redacción DelDeporte" : name;
}
