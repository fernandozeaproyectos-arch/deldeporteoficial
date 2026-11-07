import { sharesLongPhrase } from "./source-originality";

/** Texto propio: permitir hechos comunes, nunca una sucesión literal de la fuente. */
export function rssOriginalityReasons(content: string, source: string): string[] {
  if (!source.trim()) return ["Falta el material de origen para verificar la redacción."];
  const reasons: string[] = [];
  let quoteWords = 0;
  const totalWords = content.split(/\s+/).filter(Boolean).length;
  const unquoted = content
    .split(/\n\n+/)
    .map((paragraph) => {
      const attributed = /\b(segun|de acuerdo con|afirmo|declaro|dijo)\b/i.test(
        paragraph.normalize("NFD").replace(/[\u0300-\u036f]/g, ""),
      );
      return paragraph.replace(/[“«"]([^”»"]+)[”»"]/g, (original, quote: string) => {
        const count = quote.split(/\s+/).filter(Boolean).length;
        quoteWords += count;
        if (!attributed) reasons.push("Cita textual sin atribución.");
        if (count > 25) reasons.push("La cita textual excede 25 palabras.");
        // No permitir citas inventadas ni una transcripción del artículo completo.
        const canonical = (text: string) =>
          text
            .toLowerCase()
            .replace(/[^\p{L}\p{N}]+/gu, " ")
            .trim();
        if (!canonical(source).includes(canonical(quote)))
          reasons.push("La cita no aparece en el material de origen.");
        return attributed && count <= 25 ? "" : original;
      });
    })
    .join("\n\n");
  if (quoteWords > Math.max(25, totalWords * 0.2))
    reasons.push("El texto depende excesivamente de citas literales.");
  if (sharesLongPhrase(unquoted, source))
    reasons.push("El texto reproduce una oración larga del medio de origen.");
  return [...new Set(reasons)];
}

/** Extensión según los hechos: al menos tres párrafos, sin un máximo editorial fijo. */
export function rssStructureReason(content: string): string | null {
  const paragraphs = content
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  if (paragraphs.length < 3) return "La noticia RSS requiere al menos tres párrafos informativos.";
  if (content.length < 400 || paragraphs.some((p) => p.length < 60))
    return "Faltan hechos suficientes para tres párrafos informativos.";
  return null;
}

export function rssDayStart(now = new Date()): string {
  const local = new Date(now.getTime() - 6 * 3_600_000);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() + 6 * 3_600_000).toISOString();
}

/** Keep the owner's publication override for style warnings, while repairing
 * missing facts, broken sentences, false quotes and other actual errors first. */
export function rssBlockingReasons(reasons: string[]): string[] {
  const styleWarnings = new Set([
    "El texto reproduce una oración larga del medio de origen.",
    "copia una frase de más de 12 palabras de la fuente",
    "La cita textual excede 25 palabras.",
    "El texto depende excesivamente de citas literales.",
  ]);
  return reasons.filter(reason => !styleWarnings.has(reason));
}
