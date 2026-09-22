// ─────────────────────────────────────────────────────────────────────────────
// REPARACIÓN DETERMINISTA DE LA ENTRADILLA (sin IA, sin cortes a ciegas).
//
// Causa del fallo anterior: la entradilla se recortaba con un corte fijo de
// caracteres (`slice`/`trimTo`), lo que terminaba la frase a mitad y disparaba
// después el control "entradilla cortada", dejando TODAS las notas en revisión.
//
// Aquí nunca se corta por caracteres: sólo se conservan oraciones completas.
// ─────────────────────────────────────────────────────────────────────────────

import { isBrokenExcerpt, endsAbruptly } from "./content-quality";

export const EXCERPT_MIN = 120;
export const EXCERPT_MAX = 220;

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
  if (!/[.!?]$/.test(sentence)) return false;
  return !isBrokenExcerpt(sentence);
}

function valid(text: string): boolean {
  const t = text.trim();
  if (t.length < EXCERPT_MIN || t.length > EXCERPT_MAX) return false;
  if (TRUNCATION_RX.test(t) || endsAbruptly(t)) return false;
  return !isBrokenExcerpt(t);
}

/** Une oraciones completas mientras quepan dentro del límite. */
function joinWhileFits(sentences: string[]): string {
  let out = "";
  for (const s of sentences) {
    if (!isComplete(s)) break;
    const next = out ? `${out} ${s}` : s;
    if (next.length > EXCERPT_MAX) break;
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
}

/**
 * Devuelve una entradilla válida (120–220, oración completa, con verbo) o
 * indica que la nota debe quedar en revisión. NUNCA hace una segunda llamada
 * de IA ni corta a mitad de palabra o de frase.
 */
export function repairExcerpt(rawExcerpt: string, body = ""): ExcerptRepair {
  const excerpt = String(rawExcerpt ?? "").replace(/\s+/g, " ").trim();

  if (valid(excerpt)) return { ok: true, excerpt, method: "original" };

  // Excede el límite: se conserva sólo hasta el último punto que cabe.
  if (excerpt.length > EXCERPT_MAX) {
    const trimmed = joinWhileFits(sentencesOf(excerpt));
    if (valid(trimmed)) return { ok: true, excerpt: trimmed, method: "recortada-por-oraciones" };
  }

  // Corta, sin verbo o truncada: se reconstruye con una o dos oraciones
  // completas del cuerpo ya generado (sin inventar texto nuevo).
  const bodySentences = sentencesOf(String(body ?? "").replace(/\n+/g, " "));
  for (let i = 0; i < Math.min(bodySentences.length, 6); i += 1) {
    const one = bodySentences[i]!;
    if (valid(one)) return { ok: true, excerpt: one, method: "reconstruida-del-cuerpo" };
    const two = joinWhileFits(bodySentences.slice(i, i + 2));
    if (valid(two)) return { ok: true, excerpt: two, method: "reconstruida-del-cuerpo" };
  }

  return {
    ok: false,
    excerpt,
    method: "sin-reparar",
    reason: "entradilla irreparable sin una nueva llamada de IA",
  };
}
