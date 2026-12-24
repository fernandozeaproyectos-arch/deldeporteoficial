// Convierte el HTML saneado de una noticia en bloques de texto nativos (sin WebView).
export type Block = { type: 'p' | 'h' | 'li' | 'quote'; text: string };

const ENT: Record<string, string> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
  laquo: '«',
  raquo: '»',
  ndash: '–',
  mdash: '—',
  hellip: '…',
};
export const decode = (s: string) =>
  s
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);

export function htmlBlocks(html: string): Block[] {
  const out: Block[] = [];
  const clean = html
    .replace(/<(script|style|iframe|figure|figcaption)[\s\S]*?<\/\1>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n');
  const re = /<(p|h[1-6]|li|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(clean))) {
    const text = decode(m[2].replace(/<[^>]+>/g, ''))
      .replace(/[ \t]+/g, ' ')
      .trim();
    if (!text) continue;
    const tag = m[1].toLowerCase();
    out.push({ type: tag.startsWith('h') ? 'h' : tag === 'li' ? 'li' : tag === 'blockquote' ? 'quote' : 'p', text });
  }
  if (!out.length) {
    const text = decode(clean.replace(/<[^>]+>/g, '\n'))
      .split(/\n{2,}/)
      .map((x) => x.trim())
      .filter(Boolean);
    for (const t of text) out.push({ type: 'p', text: t });
  }
  return out;
}
