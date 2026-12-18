/** Same CDN asset with different size, crop, quality or tracking is still the same photo. */
export function coverAssetKey(raw?: string | null): string | null {
  if (!raw) return null;
  try {
    const url = new URL(raw, "https://www.deldeporte.com");
    if (!/^https?:$/.test(url.protocol)) return null;
    for (const key of [...url.searchParams.keys()]) {
      if (
        /^(?:utm_.*|fbclid|gclid|w|h|width|height|q|quality|format|fm|fit|crop|resize|auto|dpr)$/i.test(
          key,
        )
      )
        url.searchParams.delete(key);
    }
    url.hash = "";
    url.pathname = url.pathname.replace(/[-_]\d{2,5}x\d{2,5}(?=\.(?:jpe?g|png|webp|avif))/gi, "");
    url.searchParams.sort();
    return url.href;
  } catch {
    return null;
  }
}
