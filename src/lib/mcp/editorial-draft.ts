/** This module has no access to storage, database credentials or remote content. */
export const EDITORIAL_CATEGORIES = [
  "futbol", "formula-1", "nba", "tenis", "nfl", "motogp", "otros-deportes",
] as const;
export const EDITORIAL_TYPES = [
  "noticia", "breaking", "cronica", "analisis", "entrevista", "reportaje",
  "opinion", "resultado", "columna",
] as const;

export function editorialSlug(title: string): string {
  return title.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 200).replace(/-+$/g, "");
}

// Only the site's uploaded-photo endpoint is allowed for new assets. No SSRF-style
// remote photo requests or arbitrary user-supplied storage hosts.
export function portalPhotoUrl(value: string): boolean {
  try {
    const url = new URL(value);
    const path = url.searchParams.get("path");
    return url.protocol === "https:" && !url.username && !url.password &&
      !url.port && !url.hash &&
      ["deldeporte.com", "www.deldeporte.com"].includes(url.hostname) &&
      url.pathname === "/api/public/article-image" &&
      [...url.searchParams.keys()].length === 1 &&
      !!path && /^[0-9a-f-]{36}\/\d+-[a-z0-9-]+\.(jpe?g|png|webp)$/i.test(path);
  } catch { return false; }
}

export function uploadSignature(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if ([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10].every((byte, i) => bytes[i] === byte)) return "image/png";
  const ascii = (from: number, to: number) => String.fromCharCode(...bytes.slice(from, to));
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "image/webp";
  return null;
}

export function requestedStatus(current: string, next: "draft" | "review" | "published" | undefined, reasons: readonly string[]) {
  const target = next ?? current;
  if (current === "published" && target === "published" && reasons.length) {
    throw new Error("No se modificó la noticia publicada: " + reasons.join(" "));
  }
  return target === "published" && reasons.length ? "review" : target;
}

export function requireSelectedAuthor(
  authors: readonly { key: string; name: string; kind: "newsroom" | "staff" | "correspondent" }[],
  key: string,
  confirmed: boolean,
) {
  const selected = authors.find((author) => author.key === key);
  if (!selected) throw new Error("Selecciona una firma disponible en list_editorial_authors.");
  if (selected.kind !== "newsroom" && !confirmed) {
    throw new Error("Confirma que la persona elegida escribió o autorizó la atribución del material.");
  }
  return selected;
}
