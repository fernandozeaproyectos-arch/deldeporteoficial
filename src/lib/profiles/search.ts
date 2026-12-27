/** Forgiving matching for names: no accents, any word order, and one or two typing mistakes. */
export const plain = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/ø/g, "o").replace(/ł/g, "l").replace(/ı/g, "i").replace(/đ/g, "d").replace(/ß/g, "ss").replace(/[^a-z0-9]+/g, " ").trim();

/** Edits needed to turn `a` into the beginning of `b`, giving up above `max`. */
export function typos(a: string, b: string, max: number): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++)
      next[j] = Math.min(row[j]! + 1, next[j - 1]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (Math.min(...next) > max) return max + 1;
    row = next;
  }
  // Only the full word or something still being typed.
  return Math.min(row[b.length]!, ...row.slice(a.length, b.length + 1).map((v) => v + 0.5));
}
/** 0 = no match; higher is better. Every word typed has to be found. */
export function score(query: string, names: string[]): number {
  const q = plain(query);
  if (q.length < 2) return 0;
  let best = 0;
  for (const name of names.map(plain)) {
    if (name === q) return 100;
    if (name.startsWith(q)) { best = Math.max(best, 80); continue; }
    const words = name.split(" ");
    let total = 0;
    for (const w of q.split(" ")) {
      let word = 0;
      for (const n of words) {
        if (n === w) word = Math.max(word, 60);
        else if (n.startsWith(w) && w.length > 1) word = Math.max(word, 50);
        else if (w.length >= 4) {
          const max = w.length >= 7 ? 2 : 1, d = typos(w, n, max);
          if (d <= max) word = Math.max(word, 30 - d * 5);
        }
      }
      if (!word) { total = 0; break; }
      total += word;
    }
    best = Math.max(best, total / q.split(" ").length);
  }
  return best;
}
