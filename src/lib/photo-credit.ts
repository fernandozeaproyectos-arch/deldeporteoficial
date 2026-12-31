// Crédito a partir del enlace de donde se sacó la foto: "Foto: realmadrid.com".
export function photoCreditFromUrl(raw: string): string | null {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    const host = url.hostname.replace(/^www\./i, "").toLowerCase();
    if (!/\.[a-z]{2,}$/.test(host)) return null;
    if (/(^|\.)upload\.wikimedia\.org$|(^|\.)commons\.wikimedia\.org$/.test(host)) return "Foto: Wikimedia Commons";
    return `Foto: ${host}`.slice(0, 160);
  } catch {
    return null;
  }
}
