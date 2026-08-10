/** Helpers compartidos del chat. Viven fuera de chat.functions.ts porque
 * los archivos con createServerFn deben ser wrappers finos (el bundler
 * elimina cualquier código hermano al hacer el split cliente/servidor). */

const COLOR_PALETTE = [
  "#1a8a3d", "#c8102e", "#1e3a8a", "#f59e0b", "#7c3aed",
  "#0ea5e9", "#e35305", "#16a34a", "#db2777", "#0f766e",
];

export function colorFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return COLOR_PALETTE[Math.abs(h) % COLOR_PALETTE.length]!;
}

export const MESSAGE_FIELDS =
  "id, author_type, author_name, author_color, team, content, media, created_at, user_id, is_staff, pinned";

export async function assertModerator(context: any) {
  const { data } = await context.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", context.userId);
  const roles = (data ?? []).map((r: any) => r.role as string);
  if (!roles.includes("admin") && !roles.includes("editor")) throw new Error("Forbidden");
  return roles;
}
