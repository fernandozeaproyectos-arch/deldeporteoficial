import { isFallbackCover } from "./cover-fallback";
export const COVER_PATH = /^[0-9a-f-]{36}\/[0-9]+-[a-z0-9-]+\.(jpe?g|png|webp|avif|gif)$/i;
export function ownCoverPath(url: string): string | null {
  try {
    const parsed = new URL(url, "https://www.deldeporte.com");
    if (
      parsed.pathname !== "/api/public/article-image" ||
      !["www.deldeporte.com", "deldeporte.com"].includes(parsed.hostname)
    )
      return null;
    const path = parsed.searchParams.get("path");
    return path && COVER_PATH.test(path) ? path : null;
  } catch {
    return null;
  }
}
export function coverRequestSources(src?: string | null, articleId?: string) {
  const urls: string[] = [];
  if (src && !isFallbackCover(src)) {
    const path = ownCoverPath(src);
    urls.push(path ? `/api/public/article-image?path=${encodeURIComponent(path)}` : src);
  }
  if (articleId) urls.push(`/api/public/article-image?article=${encodeURIComponent(articleId)}`);
  return [...new Set(urls)];
}
export function hasReadyCover(article: {
  image_url?: string | null;
  image_status?: string | null;
}) {
  return (
    !!article.image_url &&
    !isFallbackCover(article.image_url) &&
    (!article.image_status || article.image_status === "stored")
  );
}

/** A corrected CMS photo must not keep an obsolete 'missing' status or aliases. */
export function verifiedCoverMetadata(
  url: string | null | undefined,
  previousUrl: string | null | undefined,
  problem: string | null | undefined,
  checkedAt: string,
) {
  if (problem === undefined) return {};
  return {
    image_status: problem ? "missing" : "stored",
    image_rejection_reason: problem ?? null,
    image_checked_at: checkedAt,
    ...(!problem && url && url !== previousUrl
      ? { image_original_url: url, image_source_url: url }
      : {}),
  };
}

/** Delivery accepts the actual browser image formats, independently of the
 * stricter pixel decoder used at publication. Do not reject valid AVIF here. */
export function coverContentType(bytes: Uint8Array): string | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return "image/jpeg";
  if (bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47)
    return "image/png";
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (ascii(0, 3) === "GIF") return "image/gif";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  if (ascii(4, 8) === "ftyp" && /avif|avis/.test(ascii(8, Math.min(bytes.length, 64))))
    return "image/avif";
  return null;
}
