// Utilidades puras de «Retirar y redirigir».
const SLUG = /^[a-z0-9][a-z0-9-]{0,200}$/;

export function cleanSlug(raw: string) {
  const s = raw.trim().replace(/^https?:\/\/(www\.)?deldeporte\.com/i, "").replace(/^\/?noticia\//, "").replace(/[?#].*$/, "").replace(/\/$/, "");
  return SLUG.test(s) ? s : null;
}

/**
 * Destino de la redirección: una dirección de deldeporte.com (completa o empezando por /)
 * o el slug de otra nota. Devuelve la ruta interna o null si no es válida.
 */
export function redirectTarget(raw: string) {
  const v = raw.trim();
  if (!v) return null;
  let path: string;
  const abs = /^https?:\/\/(www\.)?deldeporte\.com(\/.*)?$/i.exec(v);
  if (abs) path = abs[2] || "/";
  else if (v.startsWith("/")) path = v;
  else if (SLUG.test(v)) path = `/noticia/${v}`;
  else return null;
  path = path.replace(/#.*$/, "");
  if (!/^\/[^/]/.test(path) && path !== "/") return null;
  if (path.length > 400 || /\s/.test(path)) return null;
  return path;
}
