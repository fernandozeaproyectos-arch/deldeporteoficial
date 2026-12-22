/**
 * Probability implied by a bookmaker price typed by the visitor: decimal (1.85)
 * or signed American (+150, -118). It includes the bookmaker margin and is never
 * derived from, or merged with, the historical frequencies.
 */
export function impliedProbability(input: string): number | null {
  const value = input.trim().replace(",", ".");
  if (!/^[+-]?\d{1,5}(\.\d{1,3})?$/.test(value)) return null;
  const n = Number(value);
  if (/^[+-]/.test(value)) {
    if (Math.abs(n) < 100) return null;
    return n > 0 ? 100 / (n + 100) : -n / (-n + 100);
  }
  // Unsigned three-digit prices are ambiguous: ask for the sign instead of guessing.
  return n > 1 && n < 100 ? 1 / n : null;
}
