// ─────────────────────────────────────────────────────────────────────────────
// REPARACIÓN DETERMINISTA DE LA ENTRADILLA (sin IA, sin cortes a ciegas).
//
// Rango ideal 120–220. Rango PERMITIDO 90–260 cuando la entradilla es una
// oración completa y comprensible: una extensión imperfecta nunca bloquea.
// Nunca se corta por caracteres: sólo se conservan oraciones completas.
// ─────────────────────────────────────────────────────────────────────────────

import {
  isBrokenExcerpt,
  endsAbruptly,
  EXCERPT_IDEAL_RANGE,
  EXCERPT_ALLOWED_RANGE,
} from "./content-quality";

// Configuración ÚNICA (definida en content-quality) reexportada aquí.
export const EXCERPT_IDEAL_MIN = EXCERPT_IDEAL_RANGE.min;
export const EXCERPT_IDEAL_MAX = EXCERPT_IDEAL_RANGE.max;
/** Límites permitidos (fuera del ideal, pero publicables). */
export const EXCERPT_MIN = EXCERPT_ALLOWED_RANGE.min;
export const EXCERPT_MAX = EXCERPT_ALLOWED_RANGE.max;

const TRUNCATION_RX = /(\.\.\.|…)\s*$/;

/** Divide en oraciones completas conservando su puntuación final. */
export function sentencesOf(text: string): string[] {
  return String(text ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function isComplete(sentence: string): boolean {
  if (!sentence) return false;
  if (TRUNCATION_RX.test(sentence)) return false;
  return /[.!?]$/.test(sentence);
}

function valid(text: string): boolean {
  const t = text.trim();
  if (t.length < EXCERPT_MIN || t.length > EXCERPT_MAX) return false;
  if (TRUNCATION_RX.test(t)) return false;
  // Una oración terminada en punto es válida aunque la heurística de verbo
  // dude: la detección mecánica de verbos no puede bloquear por sí sola.
  if (/[.!?]$/.test(t) && !endsAbruptly(t)) return true;
  return !isBrokenExcerpt(t) && !endsAbruptly(t);
}

/** Une oraciones completas mientras quepan dentro del límite. */
function joinWhileFits(sentences: string[], max: number = EXCERPT_IDEAL_MAX): string {
  let out = "";
  for (const s of sentences) {
    if (!isComplete(s)) break;
    const next = out ? `${out} ${s}` : s;
    if (next.length > max) break;
    out = next;
  }
  return out.trim();
}

export interface ExcerptRepair {
  ok: boolean;
  excerpt: string;
  /** "original" | "recortada-por-oraciones" | "reconstruida-del-cuerpo" */
  method: string;
  reason?: string;
  /** true cuando hubo que repararla automáticamente. */
  repaired?: boolean;
}

/**
 * Devuelve una entradilla publicable (90–260, oración completa) o indica que la
 * nota debe quedar en revisión. NUNCA hace una segunda llamada de IA ni corta a
 * mitad de palabra o de frase.
 */
export function repairExcerpt(rawExcerpt: string, body = ""): ExcerptRepair {
  const excerpt = String(rawExcerpt ?? "").replace(/\s+/g, " ").trim();

  if (valid(excerpt)) return { ok: true, excerpt, method: "original" };

  // Excede el límite: se conserva sólo hasta el último punto que cabe.
  if (excerpt.length > EXCERPT_MAX) {
    for (const max of [EXCERPT_IDEAL_MAX, EXCERPT_MAX]) {
      const trimmed = joinWhileFits(sentencesOf(excerpt), max);
      if (valid(trimmed)) {
        return { ok: true, excerpt: trimmed, method: "recortada-por-oraciones", repaired: true };
      }
    }
  }

  // Corta o demasiado breve: se completa con oraciones completas del cuerpo ya
  // generado (sin inventar texto nuevo y sin una segunda llamada de IA).
  const bodySentences = sentencesOf(String(body ?? "").replace(/\n+/g, " "));
  if (excerpt.length >= 40 && isComplete(excerpt)) {
    for (let i = 0; i < Math.min(bodySentences.length, 4); i += 1) {
      const merged = `${excerpt} ${bodySentences[i]}`.trim();
      if (valid(merged)) {
        return { ok: true, excerpt: merged, method: "completada-con-el-cuerpo", repaired: true };
      }
    }
  }
  for (let i = 0; i < Math.min(bodySentences.length, 6); i += 1) {
    const one = bodySentences[i]!;
    if (valid(one)) return { ok: true, excerpt: one, method: "reconstruida-del-cuerpo", repaired: true };
    const two = joinWhileFits(bodySentences.slice(i, i + 2), EXCERPT_MAX);
    if (valid(two)) return { ok: true, excerpt: two, method: "reconstruida-del-cuerpo", repaired: true };
  }

  return {
    ok: false,
    excerpt,
    method: "sin-reparar",
    reason: "entradilla irreparable sin una nueva llamada de IA",
  };
}
