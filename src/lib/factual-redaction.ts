/** Redacción por relaciones explícitas. Las reglas no deducen resultados ni completan datos. */
export function redactFactualSentence(sentence: string): string | null {
  const text = sentence.replace(/\s+/g, " ").trim();
  // No alterar declaraciones, atribuciones, negaciones ni hipótesis.
  const normalized = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  if (
    /["“”«»]/.test(text) ||
    /\b(no|nunca|sin|segun|afirmo|dijo|podria|habria)\b/i.test(normalized)
  )
    return null;
  const end = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);
  const rules: Array<[RegExp, (m: RegExpMatchArray) => string]> = [
    [
      /^(.{3,65}?) (?:anotó|marcó) (\d+|dos|tres|cuatro) (?:goles|tantos)([^.!?]*)[.]?$/u,
      (m) => `La aportación goleadora de ${m[1]} fue de ${m[2]} tantos${m[3]}`,
    ],
    [
      /^(.{3,65}?) (?:registró|consiguió|sumó) (\d+) (asistencias|rebotes|puntos|victorias|intervenciones|saques directos)([^.!?]*)[.]?$/u,
      (m) => `El registro de ${m[1]} quedó en ${m[2]} ${m[3]}${m[4]}`,
    ],
    [
      /^(.{3,65}?) (?:llegó|alcanzó) a (\d+) puntos([^.!?]*)[.]?$/u,
      (m) => `Con ${m[2]} puntos${m[3]}, ${m[1]} actualizó su balance en la competición`,
    ],
    [
      /^(.{3,65}?) (?:completó|disputó) (\d+) (partidos|minutos|vueltas|encuentros)([^.!?]*)[.]?$/u,
      (m) => `La participación de ${m[1]} abarcó ${m[2]} ${m[3]}${m[4]}`,
    ],
    [
      /^(.{3,65}?) (?:ocupó|ocupaba) (?:la|el) (primera|segunda|tercera|cuarta|quinta|sexta|séptima|octava|novena|décima) (posición|lugar)([^.!?]*)[.]?$/u,
      (m) => `${m[2].charAt(0).toUpperCase()}${m[2].slice(1)} ${m[3]} para ${m[1]}${m[4]}`,
    ],
    [
      /^(.{3,65}?) (?:venció|derrotó) (\d+[-–]\d+) (?:al|a) (.{3,65}?)( en [^.!?]+)?[.]?$/u,
      (m) => `El triunfo correspondió a ${m[1]}: ${m[2]} frente a ${m[3]}${m[4] ?? ""}`,
    ],
    [
      /^(.{3,65}?) (?:renovó|extendió) su contrato hasta (\d{4})([^.!?]*)[.]?$/u,
      (m) => `El vínculo contractual de ${m[1]} tendrá vigencia hasta ${m[2]}${m[3]}`,
    ],
  ];
  for (const [pattern, render] of rules) {
    const match = text.match(pattern);
    if (match) {
      const rendered = render(match)
        .replace(/\bde El (?!Salvador\b|Paso\b)/g, "del ")
        .replace(/\ba El (?!Salvador\b|Paso\b)/g, "al ");
      return end(rendered);
    }
  }
  return null;
}
