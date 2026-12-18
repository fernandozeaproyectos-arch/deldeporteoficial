/** Detecta copia literal; no compara semejanza temática entre hechos. */
const PHRASE_WORDS = 13;

interface Tok {
  norm: string;
  /** Palabra común: no es nombre propio, cifra ni denominación oficial. */
  common: boolean;
}

function tokensOf(text: string): Tok[] {
  return String(text ?? "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => ({
      norm: w
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, ""),
      common: !/^\p{Lu}/u.test(w) && !/\d/.test(w),
    }));
}

/**
 * ¿Reproduce una frase literal de más de 12 palabras consecutivas, excluidos
 * nombres propios, denominaciones oficiales, marcadores y cifras?
 */
export function sharesLongPhrase(a: string, b: string): boolean {
  const ta = tokensOf(a);
  const tb = tokensOf(b);
  if (ta.length < PHRASE_WORDS || tb.length < PHRASE_WORDS) return false;
  const grams = new Set<string>();
  for (let i = 0; i + PHRASE_WORDS <= tb.length; i += 1) {
    grams.add(
      tb
        .slice(i, i + PHRASE_WORDS)
        .map((t) => t.norm)
        .join(" "),
    );
  }
  for (let i = 0; i + PHRASE_WORDS <= ta.length; i += 1) {
    const window = ta.slice(i, i + PHRASE_WORDS);
    // Al menos siete palabras comunes: si casi todo son nombres y cifras,
    // la coincidencia es factual y no una copia.
    if (window.filter((t) => t.common).length < 7) continue;
    if (grams.has(window.map((t) => t.norm).join(" "))) return true;
  }
  return false;
}
