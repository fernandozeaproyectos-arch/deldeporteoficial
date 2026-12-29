import { localAsset } from "./dispatch-media";
export const domain = "https://deldeporte.com";
export function publicImage(path?: string | null) {
  if (!path) return;
  try {
    const url = new URL(path, domain);
    // Un solo dominio en Open Graph, JSON-LD y sitemaps: www redirige y los rastreadores lo marcan.
    if (url.hostname === "www.deldeporte.com") url.hostname = "deldeporte.com";
    if (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      !url.searchParams.has("token") &&
      !url.pathname.includes("/sign/")
    )
      return url.href;
  } catch {
    return;
  }
}
export function xml(s: string) {
  return s
    .replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}
export function videoEntry(
  a: {
    slug: string;
    title: string;
    excerpt: string;
    published_at: string;
    video_url: string | null;
    image_url: string | null;
    stream?: string | null;
    kind: string;
  },
  now = Date.now(),
) {
  if (
    a.stream ||
    !["Vídeo", "Video", "Short"].includes(a.kind) ||
    !a.video_url ||
    !localAsset(a.video_url) ||
    !a.image_url ||
    !localAsset(a.image_url) ||
    !a.title?.trim() ||
    !a.excerpt?.trim() ||
    !(Date.parse(a.published_at) <= now)
  )
    return "";
  return `<url><loc>${domain}/noticia/${xml(encodeURIComponent(a.slug))}</loc><video:video>
<video:thumbnail_loc>${domain}${a.image_url}</video:thumbnail_loc>
<video:title>${xml(a.title)}</video:title>
<video:description>${xml(Array.from(a.excerpt).slice(0, 2048).join(""))}</video:description>
<video:content_loc>${domain}${a.video_url}</video:content_loc>
<video:publication_date>${new Date(a.published_at).toISOString()}</video:publication_date>
</video:video></url>`;
}
export function privateRoute(path: string) {
  return /^\/(admin|mi-redaccion|auth|buscar|chat|[.]lovable)(?:\/|$)/i.test(path);
}
export function archivePath(page: number) {
  return page <= 4 ? "/sitemap-articles-" + page + ".xml" : "/archivo-sitemap/" + page + ".xml";
}

// Article and News sitemaps must always emit absolute public image URLs.
export function sitemapImage(path?: string | null) {
  if (!path || !/^(?:https:\/\/|\/(?!\/))/i.test(path)) return "";
  const src = publicImage(path);
  if (!src || src.length >= 2048) return "";
  return `\n    <image:image><image:loc>${xml(src)}</image:loc></image:image>`;
}
