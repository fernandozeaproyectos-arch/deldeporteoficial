import { CATEGORIES, CATEGORY_MAP, type CategoryMeta, type CategorySlug } from "./categories";

/**
 * Secciones públicas del portal. La categoría interna de cada nota no cambia
 * (fuentes, clasificación, redes e integraciones la siguen usando); aquí sólo
 * se decide bajo qué sección la ve el lector.
 */
const MERGED_INTO: Partial<Record<CategorySlug, CategorySlug>> = {
  motogp: "otros-deportes",
  tenis: "otros-deportes",
};

/** Sección pública donde se muestra una categoría interna. */
export function publicSection(slug: CategorySlug): CategorySlug {
  return MERGED_INTO[slug] ?? slug;
}

/** Categorías internas que alimentan el listado de una sección. */
export function sectionCategories(slug: CategorySlug): CategorySlug[] {
  const merged = (Object.keys(MERGED_INTO) as CategorySlug[]).filter((key) => MERGED_INTO[key] === slug);
  return [slug, ...merged];
}

/** Secciones con página propia: menú, pie, exploración y sitemap. */
export const PUBLIC_CATEGORIES: CategoryMeta[] = CATEGORIES.filter((c) => publicSection(c.slug) === c.slug);

/** Orden exclusivo del menú principal; no altera pie, portada ni sitemap. */
export const PUBLIC_NAV_CATEGORIES: CategoryMeta[] = [
  ...PUBLIC_CATEGORIES.filter((c) => c.slug !== "otros-deportes"),
  ...PUBLIC_CATEGORIES.filter((c) => c.slug === "otros-deportes"),
];

/** Datos de la sección pública de una categoría interna (enlaces y migas). */
export function publicSectionMeta(slug: CategorySlug): CategoryMeta {
  return CATEGORY_MAP[publicSection(slug)];
}
