// ─────────────────────────────────────────────────────────────────────────────
// NORMALIZACIÓN DE LOS BORRADORES DEVUELTOS POR LA IA.
//
// Se ejecuta ANTES de cualquier validación: limpia espacios, puntos
// suspensivos y cortes, repara la entradilla con oraciones completas del
// cuerpo ya generado y reclasifica como "breve" la nota de tres párrafos.
// Nunca inventa texto ni realiza una segunda llamada de IA.
// ─────────────────────────────────────────────────────────────────────────────

import { repairExcerpt } from "./excerpt-repair";
import { EXCERPT_ALLOWED_RANGE } from "./content-quality";

export interface RawDraft {
  title: string;
  excerpt: string;
  content: string;
}

export interface NormalizedDraft {
  title: string;
  excerpt: string;
  content: string;
  /** "full" (4+ párrafos) | "brief" (3 párrafos informativos). */
  format: "full" | "brief";
  paragraphs: number;
  words: number;
  /** Cómo quedó la entradilla: original | reparada | sin-reparar. */
  excerptMethod: string;
  repaired: boolean;
  /** true cuando la entradilla quedó dentro del rango permitido. */
  ok: boolean;
  reason?: string;
}

const TRAILING_CUT = /[\s,;:·\-–—]+$/;
const ELLIPSIS = /(\.\.\.|…)+/g;

function tidy(text: string): string {
  return String(text ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(ELLIPSIS, "")
    .replace(/ +\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .replace(TRAILING_CUT, "");
}

function paragraphsOf(content: string): string[] {
  return content
    .split(/\n\n+/)
    .map((p) => tidy(p))
    .filter((p) => p.length > 0);
}

/** Palabras del cuerpo (para distinguir nota breve de nota completa). */
function wordCount(text: string): number {
  return text.split(/\s+/).filter(Boolean).length;
}

/**
 * Limpia y repara un borrador de la IA. La validación posterior debe usar
 * SIEMPRE el resultado de esta función, nunca la respuesta original.
 */
export function normalizeGeneratedDraft(draft: Partial<RawDraft> | null | undefined): NormalizedDraft {
  const title = tidy(String(draft?.title ?? ""));
  const paras = paragraphsOf(String(draft?.content ?? ""));
  const content = paras.join("\n\n");
  const words = wordCount(content);

  const fixed = repairExcerpt(tidy(String(draft?.excerpt ?? "")), content);
  const excerpt = tidy(fixed.excerpt);
  const inRange =
    excerpt.length >= EXCERPT_ALLOWED_RANGE.min && excerpt.length <= EXCERPT_ALLOWED_RANGE.max;

  // Tres párrafos informativos = nota breve; no es motivo de bloqueo.
  const format: "full" | "brief" = paras.length >= 4 ? "full" : "brief";

  return {
    title,
    excerpt,
    content,
    format,
    paragraphs: paras.length,
    words,
    excerptMethod: fixed.method,
    repaired: fixed.repaired === true,
    ok: fixed.ok && inRange,
    reason: fixed.ok && inRange ? undefined : (fixed.reason ?? "entradilla fuera del rango permitido"),
  };
}

/**
 * ¿La forma del borrador es publicable? Una nota breve válida son tres
 * párrafos y 180 palabras o más; una completa, cuatro párrafos o más.
 */
export function draftShapeReason(n: NormalizedDraft): string | null {
  if (n.paragraphs >= 4) return null;
  if (n.paragraphs === 3 && n.words >= 180) return null;
  return "El cuerpo no alcanza tres párrafos informativos (mínimo de nota breve).";
}
