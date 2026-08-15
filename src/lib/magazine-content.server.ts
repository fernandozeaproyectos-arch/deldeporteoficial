// ─────────────────────────────────────────────────────────────────────────────
// Saneado de contenido para la REVISTA (flipbook + PDF).
//
// El pipeline de la revista leía filas crudas de `articles` y por eso nunca
// recibió las correcciones que sí tiene web/Instagram (content-quality.ts):
// párrafos duplicados, residuos de scraping, botones de la fuente original y
// oraciones sin traducir. Este módulo aplica EXACTAMENTE la misma capa.
// ─────────────────────────────────────────────────────────────────────────────

import {
  dedupeSentences,
  dedupeSimilar,
  filterOnTopic,
  sanitizeText,
  stripUntranslated,
} from "./content-quality";
import type { ArticleRow } from "./articles.functions";

function htmlToParagraphs(html: string): string[] {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|h[1-6]|li)>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);
}

export interface MagazineArticle extends ArticleRow {
  /** Párrafos ya saneados y deduplicados, listos para maquetar. */
  body: string[];
  /** true si hay cuerpo suficiente para tratamiento completo de revista. */
  full: boolean;
}

/** Aplica la puerta de calidad del pipeline web a un artículo de la revista. */
export function cleanForMagazine(row: ArticleRow): MagazineArticle {
  const title = sanitizeText(row.title ?? "");
  const excerpt = stripUntranslated(dedupeSentences(sanitizeText(row.excerpt ?? "")));

  const rawParas = htmlToParagraphs(row.content ?? "")
    .map((p) => stripUntranslated(dedupeSentences(sanitizeText(p))))
    .filter((p) => p.length > 0);

  // 1) fuera navegación/teasers de otra nota, 2) fuera párrafos duplicados,
  // 3) fuera el párrafo que sólo repite la entradilla.
  const onTopic = filterOnTopic(title, excerpt, rawParas);
  const body = dedupeSimilar([excerpt, ...onTopic], 0.7)
    .slice(1)
    .filter((p) => p.length >= 40);

  const chars = body.join(" ").length;
  return {
    ...row,
    title,
    excerpt,
    body,
    full: body.length >= 2 && chars >= 420,
  };
}
