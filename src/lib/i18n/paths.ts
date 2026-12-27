import { LANGS, lang, langOfPath, type Lang } from "./core";

/** Primer tramo de cada dirección. Lo que no está aquí se llama igual en los tres idiomas. */
const FIRST: Record<string, { en: string; pt: string }> = {
  noticia: { en: "article", pt: "noticia" },
  noticias: { en: "news", pt: "noticias" },
  categoria: { en: "sports", pt: "categoria" },
  "en-vivo": { en: "live", pt: "ao-vivo" },
  resultados: { en: "results", pt: "resultados" },
  calendario: { en: "schedule", pt: "calendario" },
  posiciones: { en: "standings", pt: "classificacao" },
  clubes: { en: "clubs", pt: "clubes" },
  jugadores: { en: "players", pt: "jogadores" },
  corresponsales: { en: "correspondents", pt: "correspondentes" },
  proyectos: { en: "projects", pt: "projetos" },
  "radar-deportivo": { en: "sports-radar", pt: "radar-esportivo" },
  buscar: { en: "search", pt: "busca" },
  contacto: { en: "contact", pt: "contato" },
  "quienes-somos": { en: "about", pt: "sobre" },
  talento: { en: "talent", pt: "talentos" },
  revista: { en: "magazine", pt: "revista" },
  galerias: { en: "galleries", pt: "galerias" },
  autor: { en: "author", pt: "autor" },
  "politica-editorial": { en: "editorial-policy", pt: "politica-editorial" },
  "politica-ia": { en: "ai-policy", pt: "politica-ia" },
  "politica-de-privacidad": { en: "privacy-policy", pt: "politica-de-privacidade" },
  "terminos-de-servicio": { en: "terms-of-service", pt: "termos-de-servico" },
  "politica-de-verificacion": { en: "fact-checking-policy", pt: "politica-de-verificacao" },
  "politica-de-correcciones": { en: "corrections-policy", pt: "politica-de-correcoes" },
  "estandares-editoriales": { en: "editorial-standards", pt: "padroes-editoriais" },
};
/** Segundo tramo, sólo dentro de su sección. */
const SECOND: Record<string, Record<string, { en: string; pt: string }>> = {
  categoria: {
    futbol: { en: "football", pt: "futebol" },
    historias: { en: "stories", pt: "historias" },
    "otros-deportes": { en: "more-sports", pt: "mais-esportes" },
  },
  analytics: { partido: { en: "match", pt: "partida" } },
};
/** Sin versión por idioma: panel, servicios, archivos y mapas del sitio. */
const FIXED = /^\/(?:api|admin|studio|mi-redaccion|mis-estadisticas|estadisticas-redes|mcp|_[^/]*|\.[^/]*|~[^/]*)(?:\/|$)|\/[^/]+\.[a-z0-9]{2,5}$/i;

const find = (table: Record<string, { en: string; pt: string }> | undefined, code: "en" | "pt", word: string) =>
  table && Object.keys(table).find((key) => table[key]![code] === word);

/** Dirección interna (la española de siempre) → dirección pública en un idioma. */
export function toPublic(path: string, code: Lang = lang()): string {
  if (code === "es" || FIXED.test(path) || langOfPath(path) !== "es") return path;
  const [, first = "", second, ...rest] = path.split("/");
  const parts = [FIRST[first]?.[code] ?? first, ...(second === undefined ? [] : [SECOND[first]?.[second]?.[code] ?? second]), ...rest];
  return LANGS[code].prefix + (first ? "/" + parts.join("/") : "");
}
/** Dirección pública → dirección interna. También acepta la palabra española: /en/clubes. */
export function toInternal(path: string): string {
  const code = langOfPath(path);
  if (code === "es") return path;
  const [, first = "", second, ...rest] = path.slice(LANGS[code].prefix.length).split("/");
  const home = find(FIRST, code, first) ?? first;
  return "/" + [home, ...(second === undefined ? [] : [find(SECOND[home], code, second) ?? second]), ...rest].join("/");
}
/** Para <a href>: conserva búsqueda y ancla. <Link> ya lo hace solo. */
export function lp(href: string, code: Lang = lang()): string {
  const at = href.search(/[?#]/);
  return at < 0 ? toPublic(href, code) : toPublic(href.slice(0, at), code) + href.slice(at);
}
export const rewrite = {
  input: ({ url }: { url: URL }) => { const next = toInternal(url.pathname); if (next === url.pathname) return undefined; url.pathname = next; return url; },
  output: ({ url }: { url: URL }) => { const next = toPublic(url.pathname); if (next === url.pathname) return undefined; url.pathname = next; return url; },
};
