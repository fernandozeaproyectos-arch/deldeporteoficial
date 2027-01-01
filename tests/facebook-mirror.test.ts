import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

const fb = readFileSync("src/lib/social/facebook.server.ts", "utf8");
const sql = readFileSync("supabase/migrations/20270101000100_facebook_mirror.sql", "utf8");

test("facebook: solo copia vídeos de Instagram ya publicados desde el panel", () => {
  expect(fb).toContain('.eq("platform", "instagram")');
  expect(fb).toContain('.eq("status", "published")');
  expect(fb).toContain('.eq("origin", "panel")');
  expect(fb).toContain('r.media[0]?.type === "video"');
});

test("facebook: nunca duplica ni publica lo anterior a la conexión", () => {
  expect(sql).toContain("source_post uuid not null unique");
  expect(fb).toContain('onConflict: "source_post", ignoreDuplicates: true');
  expect(fb).toContain('.eq("status", "pending")\n      .select("id")');
  expect(fb).toContain("settings.since");
});

test("facebook: los tokens no salen del servidor", () => {
  const status = fb.slice(fb.indexOf("export async function fbStatus"), fb.indexOf("// ── Publicación"));
  expect(status).not.toContain("token");
  expect(sql).toContain("revoke all on public.facebook_posts from anon, authenticated");
});
