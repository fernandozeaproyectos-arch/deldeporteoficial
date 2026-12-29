import { LANGS, LANG_CODES, type Lang } from "./i18n/core";
import { isTranslated, pageUrl } from "./i18n/seo";
import { analyticsEntries } from "./sitemap-pages";

const STATIC = ["/en-vivo", "/resultados", "/calendario", "/posiciones", "/quienes-somos", "/contacto", "/mediakit", "/estandares-editoriales", "/politica-editorial", "/politica-de-verificacion", "/politica-de-correcciones", "/politica-ia", "/politica-de-privacidad", "/terminos-de-servicio"];

/** Enlaces hreflang de una página traducida (los mismos en los tres mapas, para que sean recíprocos). */
export function alternateLinks(path: string) {
  return [...LANG_CODES.map((l) => [LANGS[l].tag, pageUrl("https://deldeporte.com" + path, l)]), ["x-default", "https://deldeporte.com" + path]]
    .map(([tag, href]) => `    <xhtml:link rel="alternate" hreflang="${tag}" href="${href}"/>`)
    .join("\n");
}

/** Mapa de un idioma: sólo páginas traducidas, cada una con sus equivalentes. */
export async function languageSitemap(code: Exclude<Lang, "es">) {
  const { profileEntries } = await import("./profiles/profiles.server");
  const profiles = await profileEntries().catch(() => []);
  const entries: { path: string; lastmod?: string }[] = [...analyticsEntries(), ...profiles, ...STATIC.map((path) => ({ path }))];
  const alternates = alternateLinks;
  const urls = entries.filter((e) => isTranslated(e.path)).map((e) =>
    `  <url>\n    <loc>${pageUrl("https://deldeporte.com" + e.path, code)}</loc>\n${e.lastmod ? `    <lastmod>${e.lastmod}</lastmod>\n` : ""}${alternates(e.path)}\n  </url>`);
  const { translatedEntries } = await import("./translations.server");
  for (const t of await translatedEntries(code).catch(() => [])) {
    const at = (l: Lang) => pageUrl("https://deldeporte.com/noticia/" + t.slugs[l], l);
    const links = [...LANG_CODES.filter((l) => t.slugs[l]).map((l) => [LANGS[l].tag, at(l)]), ["x-default", at("es")]].map(([tag, href]) => `    <xhtml:link rel="alternate" hreflang="${tag}" href="${href}"/>`).join("\n");
    urls.push(`  <url>\n    <loc>${at(code)}</loc>\n    <lastmod>${t.lastmod}</lastmod>\n${links}\n  </url>`);
  }
  return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join("\n")}\n</urlset>`, {
    headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600" },
  });
}
