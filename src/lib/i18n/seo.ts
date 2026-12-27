import { LANGS, LANG_CODES, lang, type Lang } from "./core";
import { toPublic } from "./paths";

const BASE = "https://deldeporte.com";
/**
 * Páginas cuyo contenido está completo en los tres idiomas: interfaz, datos y
 * textos institucionales. Las que viven de noticias o videos en español no se
 * ofrecen a los buscadores en otro idioma hasta que sus notas se traduzcan.
 */
const TRANSLATED = /^\/(?:analytics(?:\/.+)?|clubes(?:\/[^/]+)?|jugadores\/[^/]+|en-vivo|resultados|calendario|posiciones|quienes-somos|contacto|mediakit|estandares-editoriales|politica-[a-z-]+|terminos-de-servicio)\/?$/;
/** Páginas legales: la traducción informa, el original es el español. */
export const LEGAL = /^\/(?:politica-de-privacidad|terminos-de-servicio)\/?$/;
/** Portada, secciones y notas: la interfaz está traducida, las noticias no. */
export const isTranslated = (path: string) => TRANSLATED.test(path);

const split = (url: string) => { const u = new URL(url, BASE); return { path: u.pathname, search: u.search, hash: u.hash }; };
/** Dirección absoluta de una página en un idioma, a partir de la española. */
export function pageUrl(url: string, code: Lang = lang()): string {
  const { path, search, hash } = split(url);
  return code === "es" ? url : BASE + toPublic(path, code) + search + hash;
}
/** Canónica y versiones equivalentes. Sin traducción suficiente no hay equivalentes que anunciar. */
export function pageLinks(url: string) {
  if (!isTranslated(split(url).path)) return lang() === "es" ? [{ rel: "canonical", href: url }] : [];
  return [
    { rel: "canonical", href: pageUrl(url) },
    ...LANG_CODES.map((code) => ({ rel: "alternate", hrefLang: LANGS[code].tag, href: pageUrl(url, code) })),
    { rel: "alternate", hrefLang: "x-default", href: url },
  ];
}
