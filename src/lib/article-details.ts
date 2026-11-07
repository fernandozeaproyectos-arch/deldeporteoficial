const PROVIDER =
  /\b(?:ESPN(?:\s*\d)?|TUDN|Fox Sports(?:\s*\d)?|TV Azteca|Azteca(?:\s*(?:7|13))?|Televisa|Disney\s*\+?|Sky(?:\s*Sports)?|DAZN|ViX(?:\s*Premium)?|Caliente\s*TV|Movistar\s*\+?|DirecTV|DGO|DSports|beIN\s*Sports|TNT\s*Sports|Max(?!\s+Verstappen)|HBO\s*Max|Prime\s*Video|Amazon\s*Prime|Apple\s*TV|Netflix|YouTube|Canal\s*\d+)\b/gi;
const LABEL =
  /\b(?:fecha|hora(?:rio)?|canal(?:es)?|televisi[oó]n|TV|streaming|plataforma|transmisi[oó]n|pa[ií]s|sede|estadio|lugar|jugador|equipo|rival|baja|lesi[oó]n|duraci[oó]n|precio|entradas|alineaci[oó]n|resultado|marcador|ganador|clasificaci[oó]n)\s*:\s*\S/iu;
export function isArticleDetail(text: string): boolean {
  return LABEL.test(text) || /\b\d{1,2}:\d{2}\b/.test(text) || broadcastProviders(text).length > 0;
}
export function broadcastProviders(text: string): string[] {
  return [...new Set(text.match(PROVIDER)?.map((v) => v.toLowerCase().replace(/\s+/g, " ")) ?? [])];
}
export function hasBroadcastInformation(text: string): boolean {
  if (broadcastProviders(text).length) return true;
  const declarations = [
    ...text.matchAll(
      /\b(?:canal|TV|televisi[oó]n|streaming|transmisi[oó]n)\s*:\s*([^:;.\n]{3,})/gi,
    ),
  ];
  return declarations.some(
    (match) =>
      !/por (?:definir|confirmar)|no (?:disponible|confirmad)|consultar|pr[oó]ximamente/i.test(
        match[1]!,
      ),
  );
}
export function promisesViewingInformation(title: string): boolean {
  return /d[oó]nde (?:ver|mirar)|c[oó]mo ver|canales? de (?:TV|transmisi[oó]n)|(?:horario|transmisi[oó]n).*(?:vs\.?|contra|partido)|(?:vs\.?|partido).*horario/i.test(
    title,
  );
}
/** Only structural failures block a repaired article, never invent missing facts. */
export function articleDetailProblems(title: string, content: string, source = ""): string[] {
  const problems: string[] = [];
  const paragraphs = content
    .split(/\n\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  for (const paragraph of paragraphs) {
    if (
      /\b(?:vs|de|del|por|con|para|entre|desde|hasta|que|y|el|la|los|las|un|una)\s*[.…]?$/i.test(
        paragraph,
      )
    ) {
      problems.push("Hay una frase incompleta: necesita recuperarse desde la fuente.");
    }
    if (/(?:\.\.\.|…)\s*$/.test(paragraph))
      problems.push("El material termina con un recorte o puntos suspensivos.");
  }
  if (promisesViewingInformation(title)) {
    if (!hasBroadcastInformation(content))
      problems.push("Falta el canal o la plataforma que promete el titular.");
    if (!/\b\d{1,2}:\d{2}\b|\b\d{1,2}\s*(?:a\.?\s*m\.?|p\.?\s*m\.?|horas)\b/i.test(content))
      problems.push("Falta la hora del encuentro que promete el titular.");
    for (const provider of broadcastProviders(source)) {
      if (!broadcastProviders(content).includes(provider))
        problems.push(`Se perdió una opción de transmisión de la fuente: ${provider}.`);
    }
  }
  // Structured schedules, prices and statistics must survive all cleaning stages.
  if (source && isArticleDetail(source)) {
    for (const time of new Set(source.match(/\b\d{1,2}:\d{2}\b/g) ?? [])) {
      if (!content.includes(time))
        problems.push(`Se perdió una hora publicada en la fuente: ${time}.`);
    }
  }
  return [...new Set(problems)];
}

/** Give terse service labels a complete sentence without changing their value. */
export function expandArticleDetail(text: string): string {
  const rules: Array<[RegExp, string]> = [
    [/^(?:TV|canal(?:es)?|televisi[oó]n)\s*:\s*(.+)$/iu, "La transmisión se indica por TV: "],
    [/^(?:hora|horario)\s*:\s*(.+)$/iu, "El horario indicado para el encuentro es: "],
    [
      /^(?:streaming|plataforma)\s*:\s*(.+)$/iu,
      "La transmisión se indica en la plataforma de streaming: ",
    ],
    [/^(?:sede|estadio|lugar)\s*:\s*(.+)$/iu, "El lugar indicado para el encuentro es: "],
    [/^fecha\s*:\s*(.+)$/iu, "La fecha indicada para el encuentro es: "],
  ];
  for (const [pattern, prefix] of rules) {
    const match = text.match(pattern);
    if (match) return `${prefix}${match[1]!.replace(/[.]$/, "")}.`;
  }
  return text;
}
