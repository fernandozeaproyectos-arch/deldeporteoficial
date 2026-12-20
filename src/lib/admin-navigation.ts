/** URL-backed CMS modules. Unknown values fall back to the normal dashboard. */
export const BUSINESS_MODULES = ["equipo", "portal", "seo", "comercial"] as const;
export type BusinessModule = (typeof BUSINESS_MODULES)[number];
export function readBusinessSearch(search: Record<string, unknown>): { modulo?: BusinessModule } {
  const modulo = BUSINESS_MODULES.find(value => value === search.modulo);
  return modulo ? { modulo } : {};
}
export const DESK_SECTIONS = ["people", "invites", "publications", "projects", "stats", "tools"] as const;
export type DeskSection = (typeof DESK_SECTIONS)[number];
export function readDeskSearch(search: Record<string, unknown>): { seccion?: DeskSection } {
  const seccion = DESK_SECTIONS.find(value => value === search.seccion);
  return seccion ? { seccion } : {};
}
