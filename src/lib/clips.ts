// Sección «Exclusivas»: los reels publicados en Instagram desde el Studio
// aparecen en la web en el mismo momento, con su vídeo servido desde nuestro Storage.
export type Clip = {
  id: string;
  title: string;
  caption: string;
  publishedAt: string;
  permalink: string | null;
  thumb: string | null;
  bureau: { slug: string; name: string } | null;
};

/** Texto del caption sin hashtags ni líneas vacías sobrantes. */
export function clipText(caption: string) {
  return caption
    .replace(/(^|\s)#[\p{L}\p{N}_]+/gu, "")
    .split("\n")
    .map((l) => l.trim())
    .filter((l, i, a) => l || (i > 0 && a[i - 1]))
    .join("\n")
    .trim();
}

/** Titular: el título interno o la primera frase del caption. */
export function clipTitle(c: { title?: string | null; caption: string }) {
  const first = clipText(c.caption).split("\n")[0] ?? "";
  const t = (c.title?.trim() || first).replace(/\s+/g, " ");
  return t.length > 110 ? t.slice(0, 107).trimEnd() + "…" : t;
}
