import { expect, test } from "bun:test";
import { CATEGORIES } from "../src/lib/categories";
import { PUBLIC_CATEGORIES, PUBLIC_NAV_CATEGORIES, publicSection, publicSectionMeta, sectionCategories } from "../src/lib/public-sections";
import { pickHomeCategory } from "../src/lib/home-feed";
import { articleQuerySchema } from "../src/lib/public-api";

const NOW = Date.parse("2026-12-20T12:00:00Z");
test("el menú principal deja Más deportes al final sin reordenar las demás secciones públicas", () => {
  expect(PUBLIC_NAV_CATEGORIES.map((c) => c.short)).toEqual([
    "Fútbol", "F1", "NBA", "NFL", "Historias", "Más deportes",
  ]);
  expect(PUBLIC_NAV_CATEGORIES.map((c) => c.slug).sort()).toEqual(PUBLIC_CATEGORIES.map((c) => c.slug).sort());
  expect(PUBLIC_CATEGORIES[0]?.slug).toBe("otros-deportes");
});

const card = (id: string, category: string, hoursAgo: number, extra: Record<string, unknown> = {}) => ({
  id, category, slug: id, title: id, image_url: `https://cdn.example/${id}.jpg`, image_status: "stored",
  published_at: new Date(NOW - hoursAgo * 3_600_000).toISOString(), updated_at: null, ...extra,
});

test("MotoGP y Tenis se muestran dentro de Más deportes y el resto conserva su sección", () => {
  expect(publicSection("motogp")).toBe("otros-deportes");
  expect(publicSection("tenis")).toBe("otros-deportes");
  expect(publicSectionMeta("motogp").name).toBe("Más deportes");
  for (const c of CATEGORIES) if (!["motogp", "tenis"].includes(c.slug)) expect(publicSection(c.slug)).toBe(c.slug);
});

test("las secciones públicas omiten MotoGP y Tenis sin quitarlo de la lista interna", () => {
  expect(PUBLIC_CATEGORIES.map((c) => c.slug)).not.toContain("motogp");
  expect(PUBLIC_CATEGORIES.map((c) => c.slug)).not.toContain("tenis");
  expect(PUBLIC_CATEGORIES).toHaveLength(CATEGORIES.length - 2);
  expect(CATEGORIES.map((c) => c.slug)).toContain("motogp");
});

test("el listado de Más deportes consulta las tres categorías; el filtro motogp sigue siendo propio", () => {
  expect(sectionCategories("otros-deportes")).toEqual(["otros-deportes", "motogp", "tenis"]);
  expect(sectionCategories("motogp")).toEqual(["motogp"]);
  expect(sectionCategories("futbol")).toEqual(["futbol"]);
  expect(articleQuerySchema.parse({ category: "motogp" }).category).toBe("motogp");
});

test("la descripción de Más deportes menciona el motociclismo", () => {
  expect(publicSectionMeta("otros-deportes").description).toMatch(/motociclismo/i);
});

test("el bloque de portada mezcla ambas disciplinas por fecha, sin duplicar ni usar notas antiguas", () => {
  const pool = [
    card("golf", "otros-deportes", 5),
    card("moto-1", "motogp", 1),
    card("moto-1", "motogp", 1),
    card("box", "otros-deportes", 3),
    card("moto-vieja", "motogp", 24 * 20),
    card("moto-sin-foto", "motogp", 2, { image_url: null }),
    card("futbol", "futbol", 0.5),
    card("moto-destacada", "motogp", 0.2),
  ];
  const picked = pickHomeCategory(pool, sectionCategories("otros-deportes"), NOW, new Set(["moto-destacada"]), new Set());
  expect(picked.map((a) => a.id)).toEqual(["moto-1", "box", "golf"]);
});

test("un bloque de una sola categoría no recibe notas de MotoGP", () => {
  const pool = [card("moto", "motogp", 1), card("f1", "formula-1", 2)];
  expect(pickHomeCategory(pool, "formula-1", NOW, new Set(), new Set()).map((a) => a.id)).toEqual(["f1"]);
});
