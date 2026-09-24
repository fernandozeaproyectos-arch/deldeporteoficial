// Respaldos institucionales NEUTRALES por categoría (sin jugadores, escudos,
// trofeos ni texto). Se usan cuando no hay una fotografía válida del medio.
import { CATEGORY_MAP } from "@/lib/categories";

export const SITE_ORIGIN = "https://www.deldeporte.com";

const PATHS: Record<string, string> = {
  futbol: "/respaldo/futbol-neutral.jpg",
  "formula-1": "/respaldo/formula-1-neutral.jpg",
  nba: "/respaldo/nba.jpg",
};
const GENERAL = "/respaldo/general-neutral.jpg";

export const FALLBACK_CREDIT = "DelDeporte";
export const FALLBACK_CAPTION = "Imagen institucional de DelDeporte";

/** Ruta relativa (para el navegador). */
export function fallbackCoverPath(category?: string | null): string {
  return (category && PATHS[category]) || GENERAL;
}

/** URL absoluta (para base de datos, Open Graph, JSON-LD, RSS y sitemap). */
export function fallbackCoverUrl(category?: string | null): string {
  return `${SITE_ORIGIN}${fallbackCoverPath(category)}`;
}

export function isFallbackCover(url?: string | null): boolean {
  return !!url && /\/respaldo\//.test(url);
}

export function fallbackAlt(category?: string | null): string {
  const name = (category && (CATEGORY_MAP as any)[category]?.name) || "deportes";
  return `Imagen institucional de ${name} de DelDeporte`;
}
