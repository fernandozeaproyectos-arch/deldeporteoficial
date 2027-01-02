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

import { scoreForInstagram } from "../src/lib/ig-selection";
test("instagram automático: solo prioridades (fútbol top, México, figuras o NFL)", () => {
  const now = Date.UTC(2027, 0, 2, 12);
  const at = new Date(now - 3600e3).toISOString();
  const s = (title: string) => scoreForInstagram({ id: "1", slug: "x", title, published_at: at, source: "Marca · verificado: Marca" }, now);
  expect(s("Alexis Sánchez firma en la MLS").blocked).toContain("Fuera de las prioridades");
  expect(s("Huracán cierra el año con victoria").blocked).toContain("Fuera de las prioridades");
  expect(s("El Real Madrid vuelve a Valdebebas").blocked).toBeNull();
  expect(s("Premier League: el Newcastle remonta al Brighton").blocked).toBeNull();
  expect(s("Los Chiefs preparan los playoffs de la NFL").blocked).toBeNull();
  expect(s("Toluca presenta a su nuevo refuerzo").blocked).toBeNull();
});

test("instagram automático: el Barça de baloncesto y el Espanyol no cuentan como el Barça", () => {
  const now = Date.UTC(2027, 0, 2, 12);
  const at = new Date(now - 3600e3).toISOString();
  const s = (title: string, excerpt = "") => scoreForInstagram({ id: "1", slug: "x", title, excerpt, published_at: at, source: "Marca · verificado: Marca" }, now);
  expect(s("Galbiati, un aprendiz de uno de los mejores entrenadores de la historia de la NBA para el Barça").blocked).toContain("Fuera de las prioridades");
  const esp = s("Roberto Fernández, delantero del Espanyol: «Me educaron para ser un currante»", "El delantero del RCD Espanyol de Barcelona habla de su llegada.");
  expect(esp.reasons.join()).not.toContain("Equipo prioritario");
  expect(esp.blocked).toBeNull(); // LaLiga: cinco grandes ligas
  expect(s("El Barça gana 3-0 y es líder de LaLiga").reasons.join()).toContain("Equipo prioritario");
});
