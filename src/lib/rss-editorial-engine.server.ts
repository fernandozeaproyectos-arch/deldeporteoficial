import { repairExcerpt } from "./excerpt-repair";
import { writeSourceArticleWithoutAi } from "./non-ai-news-writer.server";
import { constructiveEditorialTone } from "./editorial-glossary";
import { editorialText } from "./editorial-policy";

export type CoverageAngle =
  | "previa"
  | "resultado"
  | "analisis"
  | "figuras"
  | "claves"
  | "consecuencias"
  | "noticia";
export interface RssEditorialInput {
  title: string;
  description?: string;
  extractedParagraphs?: string[];
  sourceName?: string;
  publishedAt?: string;
  kind?: string;
  now?: number;
}
/** Se asigna el género según el material, nunca se fabrican seis versiones de una nota. */
export function coverageAngle(text: string): CoverageAngle {
  const t = editorialText(text);
  if (/\b(opinion|columna de opinion)\b/.test(t)) return "noticia";
  if (/\b(previa|posibles alineaciones|antes del partido)\b/.test(t)) return "previa";
  if (/\b(analisis tactico|planteamiento tactico|analisis postpartido)\b/.test(t))
    return "analisis";
  if (/\b(claves del partido|momentos decisivos|decisiones tecnicas)\b/.test(t)) return "claves";
  if (/\b(jugadores destacados|figura del partido|mejor jugador|actuaciones destacadas)\b/.test(t))
    return "figuras";
  if (/\b(consecuencias del resultado|proxima jornada|clasificacion tras|tabla tras)\b/.test(t))
    return "consecuencias";
  if (
    /\b(resultado final|cronica|finalizo|termino|vencio|empato|derroto)\b/.test(t) ||
    /\d+\s*[-–]\s*\d+/.test(t)
  )
    return "resultado";
  return "noticia";
}
export function writeRssArticle(input: RssEditorialInput) {
  // Sin fecha original fiable no se presenta material viejo como noticia actual.
  const now = input.now ?? Date.now();
  const sourceAt = Date.parse(input.publishedAt ?? "");
  if (!Number.isFinite(sourceAt) || sourceAt > now + 5 * 60_000 || now - sourceAt > 24 * 3_600_000)
    return null;
  if (!input.sourceName?.trim()) return null;
  const angle = coverageAngle(`${input.title} ${input.description ?? ""}`);
  // No producir opiniones automáticas ni especulación como análisis factual.
  if (/\b(opini[oó]n|columna de opini[oó]n)\b/i.test(input.title)) return null;
  const article = writeSourceArticleWithoutAi({
    layout: "complete",
    title: constructiveEditorialTone(input.title),
    description: constructiveEditorialTone(input.description ?? ""),
    extractedParagraphs: input.extractedParagraphs?.map(constructiveEditorialTone),
    sourceName: input.sourceName,
  });
  if (!article) return null;
  // El titular ya expresa el primer hecho: la entradilla aporta detalles distintos.
  const details = article.content.split(/\n\n+/).slice(1).join("\n\n");
  const excerpt = repairExcerpt("", details);
  if (!excerpt.ok) return null;
  return { ...article, excerpt: excerpt.excerpt, angle };
}
