type LiveEventType = "goal" | "red_card" | "penalty" | "var" | "kickoff" | "fulltime";

interface SourceArticleInput {
  title: string;
  description?: string;
  extractedParagraphs?: string[];
}

interface LiveArticleInput {
  eventType: LiveEventType;
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  clock?: string;
  scorer?: string;
  extra?: string;
}

interface WrittenArticle {
  title: string;
  excerpt: string;
  content: string;
}

// Validación de forma: 5-6 párrafos, cada uno con 3-5 renglones (~200-450 chars).
export const PARAGRAPH_MIN_CHARS = 200;
export const PARAGRAPH_MAX_CHARS = 460;
export const ARTICLE_MIN_PARAGRAPHS = 5;
export const ARTICLE_MAX_PARAGRAPHS = 6;

const FILLER_PARAGRAPHS = [
  "El contexto mundialista obliga a mirar más allá del marcador: la preparación, las rotaciones y el calendario condicionan cada decisión de los cuerpos técnicos. En esa lectura aparecen detalles que terminan pesando cuando llegan las instancias decisivas del torneo.",
  "Para la afición, el seguimiento informativo permite ordenar datos, expectativas y reacciones en un mismo lugar. DelDeporte mantiene la cobertura con foco en hechos confirmados, evitando rumores y privilegiando la lectura deportiva que necesita el lector mundialista.",
  "El recorrido hacia la Copa del Mundo 2026 sigue acumulando capítulos relevantes que conviene registrar paso a paso. Cada novedad ayuda a anticipar escenarios, identificar protagonistas y entender la dinámica competitiva que se construye semana a semana.",
  "Lo siguiente será observar cómo se traduce esta noticia en cancha, en convocatorias y en decisiones tácticas. El movimiento del torneo es constante y exige actualización permanente para que la información llegue ordenada y con perspectiva.",
];

function ensureParagraphLength(text: string, fillerSeed: string): string {
  let clean = cleanText(text);
  if (clean.length >= PARAGRAPH_MIN_CHARS && clean.length <= PARAGRAPH_MAX_CHARS) return clean;
  if (clean.length > PARAGRAPH_MAX_CHARS) {
    const slice = clean.slice(0, PARAGRAPH_MAX_CHARS);
    const lastStop = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("? "), slice.lastIndexOf("! "));
    return (lastStop > PARAGRAPH_MIN_CHARS ? slice.slice(0, lastStop + 1) : slice.replace(/[,;:\s-]+$/, "") + ".").trim();
  }
  const pad = pickVariant(fillerSeed, [
    "Ese matiz suma contexto al panorama mundialista y permite leer la noticia con mayor precisión deportiva.",
    "El dato encaja en el seguimiento del torneo y abre nuevas preguntas para las próximas horas de cobertura.",
    "La lectura completa pasa por entender cómo este movimiento afecta el calendario y la planificación rumbo a la Copa del Mundo.",
  ]);
  clean = `${clean} ${pad}`.replace(/\s+/g, " ").trim();
  if (clean.length < PARAGRAPH_MIN_CHARS) {
    clean = `${clean} En DelDeporte mantenemos el seguimiento con datos verificados y contexto competitivo del Mundial 2026.`;
  }
  return clean.slice(0, PARAGRAPH_MAX_CHARS).trim();
}

export function enforceArticleShape(paragraphs: string[], seed = "seed"): string[] {
  const cleaned = paragraphs
    .map((p) => cleanText(p))
    .filter((p) => p.length > 0);

  const seen = new Set<string>();
  const unique: string[] = [];
  for (const p of cleaned) {
    const key = p.slice(0, 80).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(p);
  }

  let result = unique.map((p, i) => ensureParagraphLength(p, `${seed}-${i}`));

  // Pad hasta el mínimo con fillers no repetidos.
  let fillerIdx = 0;
  while (result.length < ARTICLE_MIN_PARAGRAPHS && fillerIdx < FILLER_PARAGRAPHS.length) {
    const candidate = FILLER_PARAGRAPHS[fillerIdx++]!;
    const key = candidate.slice(0, 80).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(ensureParagraphLength(candidate, `${seed}-fill-${fillerIdx}`));
  }

  return result.slice(0, ARTICLE_MAX_PARAGRAPHS);
}

export function validateArticleShape(content: string): { ok: boolean; reason?: string } {
  const paragraphs = content.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);
  if (paragraphs.length < ARTICLE_MIN_PARAGRAPHS) return { ok: false, reason: `solo ${paragraphs.length} párrafos` };
  if (paragraphs.length > ARTICLE_MAX_PARAGRAPHS) return { ok: false, reason: `demasiados párrafos (${paragraphs.length})` };
  for (const [i, p] of paragraphs.entries()) {
    if (p.length < PARAGRAPH_MIN_CHARS) return { ok: false, reason: `párrafo ${i + 1} corto (${p.length} chars)` };
    if (p.length > PARAGRAPH_MAX_CHARS + 20) return { ok: false, reason: `párrafo ${i + 1} largo (${p.length} chars)` };
  }
  return { ok: true };
}

const SOURCE_MENTION_RE = /\b(?:en|seg[uú]n|de acuerdo (?:a|con)|para|como reporta|informa|public[oó]|reporta|escribi[oó]|cit[oó])\s+(?:espn|reuters|ap|afp|bbc|sky\s*sports|marca|as\b|mundo\s*deportivo|sport\b|the\s+athletic|the\s+guardian|nyt|new\s+york\s+times|ole\b|tyc\s*sports|fox\s*sports|tudn|el\s+pa[ií]s|el\s+universal|record\b|mediotiempo|goal\.com|fifa\.com|uefa\.com)\b[,\.\s]*/gi;
const SOURCE_TAIL_RE = /\s*[|–—-]\s*(?:espn|reuters|ap|bbc|sky sports|marca|as|fifa|uefa)\b.*$/i;

function trimTo(text: string, max: number) {
  const clean = cleanText(text);
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max);
  const lastSpace = slice.lastIndexOf(" ");
  return `${(lastSpace > 40 ? slice.slice(0, lastSpace) : slice).replace(/[.,;:!?-]+$/, "")}…`;
}

function cleanText(text: string) {
  return text
    .replace(SOURCE_TAIL_RE, "")
    .replace(SOURCE_MENTION_RE, " ")
    .replace(/\((?:fuente|v[ií]a|cr[eé]dito|foto)\s*:?[^)]+\)/gi, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function lowerFirst(text: string) {
  return text ? text.charAt(0).toLowerCase() + text.slice(1) : text;
}

function sentence(text: string) {
  const clean = cleanText(text).replace(/[.!?…]+$/g, "").trim();
  return clean ? `${clean}.` : "";
}

function splitSentences(text: string): string[] {
  return cleanText(text)
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¡¿0-9])/)
    .map((s) => sentence(s))
    .filter((s) => s.length >= 45 && s.length <= 260);
}

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function factsFrom(input: SourceArticleInput) {
  const seen = new Set<string>();
  const facts: string[] = [];
  const blocks = [input.description ?? "", ...(input.extractedParagraphs ?? [])];
  for (const block of blocks) {
    for (const part of splitSentences(block)) {
      const clean = cleanText(part);
      const key = normalize(clean).slice(0, 130);
      if (!key || seen.has(key)) continue;
      if (key.includes("suscribete") || key.includes("publicidad") || key.includes("cookies")) continue;
      seen.add(key);
      facts.push(clean);
      if (facts.length >= 10) return facts;
    }
  }
  return facts;
}

function pickVariant(seed: string, variants: string[]) {
  const sum = [...seed].reduce((acc, char) => acc + char.charCodeAt(0), 0);
  return variants[sum % variants.length]!;
}

function polishParagraph(parts: string[]) {
  const joined = parts.map(sentence).filter(Boolean).join(" ");
  if (joined.length >= 220) return joined;
  return `${joined} ${sentence("La lectura completa queda en el seguimiento del torneo, donde cada dato pesa por el calendario, el estado anímico de los protagonistas y la respuesta que pueda aparecer en las próximas horas")}`;
}

export function writeSourceArticleWithoutAi(input: SourceArticleInput): WrittenArticle | null {
  const title = trimTo(input.title, 140);
  if (!title) return null;

  const facts = factsFrom(input);
  const primaryFact = facts[0] ?? input.description ?? title;
  const excerpt = trimTo(input.description || `La noticia mundialista se mueve alrededor de ${lowerFirst(title)}.`, 220);
  const angle = lowerFirst(title.replace(/[.!?…]+$/g, ""));

  const opener = pickVariant(title, [
    "La agenda del Mundial 2026 vuelve a tomar fuerza con una noticia que exige seguimiento inmediato",
    "El pulso mundialista suma un nuevo capítulo y obliga a mirar con detalle lo que ocurre alrededor del torneo",
    "La ruta hacia la Copa del Mundo 2026 agrega una historia relevante para entender el momento competitivo",
  ]);

  const paragraphs = [
    polishParagraph([
      `${opener}: ${angle}`,
      `El dato principal es que ${lowerFirst(primaryFact)}`,
    ]),
    polishParagraph([
      facts[1]
        ? `Entre los elementos más importantes aparece que ${lowerFirst(facts[1])}`
        : "El tema no queda solo en el titular, porque también toca la preparación, el calendario y el margen de reacción de los equipos involucrados",
      "Ese contexto ayuda a medir la dimensión deportiva de la noticia sin perder de vista el peso emocional que tiene para la afición",
    ]),
    polishParagraph([
      facts[2]
        ? `Otro punto que sostiene la historia es que ${lowerFirst(facts[2])}`
        : "La lectura competitiva pasa por entender cómo llega cada protagonista y qué señales deja este episodio de cara a los siguientes compromisos",
      "En una Copa del Mundo, cada detalle puede modificar expectativas, presión interna y lectura pública del rendimiento",
    ]),
    polishParagraph([
      facts[3]
        ? `La nota también deja como referencia que ${lowerFirst(facts[3])}`
        : "El impacto inmediato está en la conversación deportiva, pero también en las decisiones que pueden venir desde los cuerpos técnicos y las federaciones",
      "Por eso el seguimiento no se limita a lo ocurrido hoy: el valor está en conectar el dato con lo que puede cambiar en el corto plazo",
    ]),
    polishParagraph([
      facts[4]
        ? `De cara a lo que sigue, cobra importancia que ${lowerFirst(facts[4])}`
        : "Lo siguiente será observar si la situación se confirma en cancha, en la convocatoria o en el calendario competitivo de las selecciones",
      "DelDeporte mantendrá la cobertura centrada en los hechos, con actualizaciones pensadas para explicar el panorama mundialista sin depender de rumores",
    ]),
  ];

  if (facts[5]) {
    paragraphs.push(
      polishParagraph([
        `Un último detalle para completar el cuadro es que ${lowerFirst(facts[5])}`,
        "Ese cierre permite ordenar la noticia con una visión más amplia: presente del partido, consecuencias deportivas y expectativa para la próxima actualización",
      ]),
    );
  }

  const shaped = enforceArticleShape(paragraphs, title);
  return { title, excerpt, content: shaped.join("\n\n") };
}

export function writeLiveMatchArticleWithoutAi(input: LiveArticleInput): WrittenArticle {
  const score = `${input.homeName} ${input.homeScore}-${input.awayScore} ${input.awayName}`;
  const minute = input.clock ? `al ${input.clock}` : "durante el partido";
  const detail = cleanText(input.extra ?? "");

  const titles: Record<LiveEventType, string> = {
    goal: `${input.scorer ? `Gol de ${input.scorer}` : "Gol"}: ${score}`,
    red_card: `Tarjeta roja en ${input.homeName} vs ${input.awayName}`,
    penalty: `Penal señalado en ${input.homeName} vs ${input.awayName}`,
    var: `El VAR interviene en ${input.homeName} vs ${input.awayName}`,
    kickoff: `${input.homeName} vs ${input.awayName}: arranca el partido`,
    fulltime: `Final: ${score}`,
  };

  const eventLead: Record<LiveEventType, string> = {
    goal: `${input.scorer ? input.scorer : "El ataque"} cambió el pulso del partido ${minute} y dejó el marcador ${score}`,
    red_card: `El partido entre ${input.homeName} y ${input.awayName} quedó condicionado por una expulsión ${minute}, con el marcador ${score}`,
    penalty: `La tensión subió ${minute} por un penal que puede marcar el desarrollo del duelo entre ${input.homeName} y ${input.awayName}`,
    var: `La revisión del VAR detuvo la historia ${minute} y puso bajo análisis una jugada clave del ${input.homeName} vs ${input.awayName}`,
    kickoff: `${input.homeName} y ${input.awayName} ya juegan un duelo mundialista que arranca con marcador ${score}`,
    fulltime: `El partido terminó con marcador ${score}, un resultado que deja lectura inmediata para el camino mundialista`,
  };

  const title = trimTo(titles[input.eventType], 140);
  const excerpt = trimTo(`${eventLead[input.eventType]}.`, 220);
  const paragraphs = [
    polishParagraph([
      eventLead[input.eventType],
      "La actualización entra directo en la cobertura de DelDeporte porque modifica el ritmo del encuentro y la conversación alrededor de la Copa del Mundo 2026",
    ]),
    polishParagraph([
      `El dato central es el marcador: ${score}${input.clock ? `, con reloj en ${input.clock}` : ""}`,
      detail || "A partir de ese momento, el partido queda abierto a nuevas lecturas por la presión, los espacios y la respuesta emocional de cada selección",
    ]),
    polishParagraph([
      "En términos de trámite, este tipo de jugadas obliga a revisar no solo el resultado parcial, sino también la manera en que cada equipo administra los siguientes minutos",
      "La posesión, las transiciones y las decisiones desde la banca empiezan a pesar más cuando el margen se reduce",
    ]),
    polishParagraph([
      "Para la afición, la noticia tiene impacto inmediato porque concentra marcador, momento y expectativa en una sola secuencia",
      "Ese es el tipo de episodio que cambia el tono de un partido mundialista y empuja nuevas reacciones dentro y fuera de la cancha",
    ]),
    polishParagraph([
      input.eventType === "fulltime"
        ? "Con el silbatazo final, la lectura pasa a la tabla, al estado físico y a las conclusiones que deja el rendimiento de ambos equipos"
        : "Lo siguiente será seguir el reloj, las posibles modificaciones tácticas y cualquier nueva acción que pueda mover otra vez el marcador",
      "DelDeporte mantendrá la actualización del encuentro con foco en hechos confirmados y en el contexto que necesita la audiencia para entender lo que viene",
    ]),
  ];

  const shaped = enforceArticleShape(paragraphs, title);
  return { title, excerpt, content: shaped.join("\n\n") };
}