/** Sentence boundaries that preserve rivals (vs.), initials, times and literal quotes. */
export function splitArticleSentences(text: string): string[] {
  const value = text.replace(/\s+/g, " ").trim();
  const out: string[] = [];
  let start = 0;
  let quote = "";
  const abbreviations = /^(?:vs|v|sr|sra|srta|dr|dra|ud|uds|ej|aprox|núm|num|art|etc)$/iu;
  const boundary = (at: number) => {
    let end = at + 1;
    while (/[”»"')\]]/.test(value[end] ?? "") && end < value.length) end++;
    const rest = value.slice(end);
    if (rest && !/^\s+[A-ZÁÉÍÓÚÑ\d¡¿"“«]/u.test(rest)) return;
    if (value.slice(start, end).trim()) out.push(value.slice(start, end).trim());
    start = end;
  };
  for (let i = 0; i < value.length; i++) {
    const char = value[i]!;
    if (quote) {
      if (char === quote) {
        quote = "";
        if (/[.!?…]/.test(value[i - 1] ?? "")) boundary(i);
      }
      continue;
    }
    if (/["“«]/.test(char)) {
      quote = char === "“" ? "”" : char === "«" ? "»" : '"';
      continue;
    }
    if (!/[.!?…]/.test(char)) continue;
    if (char === ".") {
      if (/\d/.test(value[i - 1] ?? "") && /\d/.test(value[i + 1] ?? "")) continue;
      const word = value.slice(0, i).match(/([\p{L}]+)$/u)?.[1] ?? "";
      if (abbreviations.test(word) || /^[A-ZÁÉÍÓÚÑ]$/.test(word)) continue;
    }
    boundary(i);
  }
  if (value.slice(start).trim()) out.push(value.slice(start).trim());
  return out;
}
