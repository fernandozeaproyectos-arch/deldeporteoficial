// =====================================================================
// MOTOR DE EMULACIÓN DE REDACCIÓN HUMANA (SIN IA) — Mundial 2026
//
// Sistema multicapa:
//   1) Capa SEMÁNTICA  → extrae IDEAS desde el material real.
//   2) Capa NARRATIVA  → decide ORDEN, énfasis y estructura (no plantilla fija).
//   3) Capa LINGÜÍSTICA → expresa con bancos masivos de aperturas, conectores,
//      transiciones, frases de análisis y cierres reflexivos.
//
// Memoria editorial activa: bloquea reutilización cercana de frases, aperturas
// y cierres. Cada noticia varía estructura, ritmo y tono.
// =====================================================================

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

// Forma del artículo: 4-6 párrafos, cada uno con 4+ renglones reales (~280-560 chars).
export const PARAGRAPH_MIN_CHARS = 280;
export const PARAGRAPH_MAX_CHARS = 560;
export const ARTICLE_MIN_PARAGRAPHS = 4;
export const ARTICLE_MAX_PARAGRAPHS = 6;

// ---------------------------------------------------------------------
// MEMORIA EDITORIAL ACTIVA (in-process)
// ---------------------------------------------------------------------
const RECENT_OPENERS = new Set<string>();
const RECENT_CLOSERS = new Set<string>();
const RECENT_CONNECTORS = new Set<string>();
const RECENT_STRUCTURES = new Set<string>();
const RECENT_FRAGMENTS = new Set<string>();
const MEMORY_LIMIT = 60;

function remember(set: Set<string>, key: string) {
  if (!key) return;
  set.add(key);
  if (set.size > MEMORY_LIMIT) {
    const first = set.values().next().value;
    if (first !== undefined) set.delete(first);
  }
}

function pickFresh(seed: string, pool: string[], memory: Set<string>): string {
  if (pool.length === 0) return "";
  const base = hashSeed(seed);
  for (let i = 0; i < pool.length; i++) {
    const cand = pool[(base + i) % pool.length]!;
    const key = cand.slice(0, 40).toLowerCase();
    if (!memory.has(key)) {
      remember(memory, key);
      return cand;
    }
  }
  // Memoria saturada: evictar SOLO la entrada más antigua de este pool y reintentar.
  // Así se preservan las últimas elecciones y se garantiza variación en ventanas cercanas.
  const poolKeys = pool.map((p) => p.slice(0, 40).toLowerCase());
  for (const k of memory) {
    if (poolKeys.includes(k)) {
      memory.delete(k);
      break;
    }
  }
  for (let i = 0; i < pool.length; i++) {
    const cand = pool[(base + i) % pool.length]!;
    const key = cand.slice(0, 40).toLowerCase();
    if (!memory.has(key)) {
      remember(memory, key);
      return cand;
    }
  }
  const fallback = pool[base % pool.length]!;
  remember(memory, fallback.slice(0, 40).toLowerCase());
  return fallback;
}

function hashSeed(seed: string): number {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return h + Date.now() % 9973;
}

// ---------------------------------------------------------------------
// BANCOS LINGÜÍSTICOS
// ---------------------------------------------------------------------

const OPENERS_PRE = [
  "La cuenta regresiva rumbo a la Copa del Mundo 2026 vuelve a marcar el pulso del calendario internacional",
  "En la antesala mundialista, el ruido competitivo se mezcla con la expectativa que rodea a cada selección protagonista",
  "El camino hacia el Mundial 2026 sigue acumulando capítulos que conviene seguir con la calma del análisis y el ritmo de la actualidad",
  "Pocos torneos generan un magnetismo comparable al de una Copa del Mundo, y la edición 2026 ya empieza a dejar señales claras",
  "Hay días en los que la conversación mundialista se siente más densa que cualquier otra agenda deportiva, y este es uno de ellos",
  "El termómetro mundialista vuelve a moverse y obliga a mirar con detenimiento lo que ocurre dentro y fuera de la cancha",
  "Cuando el Mundial se acerca, cada movimiento empieza a leerse con otra lupa, y este caso confirma esa lógica",
  "La narrativa del Mundial 2026 vuelve a ensancharse con un episodio que merece más que un titular de paso",
];

const OPENERS_EMOTIONAL = [
  "Hay noticias mundialistas que se sienten antes de leerse, y esta tiene precisamente ese tono",
  "El fútbol vuelve a recordar por qué los mundiales no se explican solo con datos",
  "Pocos contextos golpean tan fuerte como la previa de una Copa del Mundo y este capítulo lo confirma",
  "Una vez más, la conversación mundialista se llena de emociones que cuesta ordenar en pocas palabras",
];

const OPENERS_ANALYTIC = [
  "Si se observa con frialdad, lo ocurrido encaja en una tendencia más amplia dentro del rumbo mundialista",
  "Más allá del impacto inmediato, conviene leer este movimiento con la perspectiva que exige un torneo de esta dimensión",
  "El detalle puede pasar desapercibido, pero contiene pistas concretas sobre cómo se está moldeando el Mundial 2026",
  "Visto en conjunto, este episodio se conecta con varias señales previas del proceso rumbo a la Copa del Mundo",
];

const OPENERS_LIVE = [
  "El partido cambió de cara en cuestión de segundos y obligó a reescribir la lectura del trámite",
  "La cancha volvió a hablar con la fuerza que solo tienen los grandes escenarios del Mundial",
  "Hay momentos que detienen el reloj sin que el árbitro lo pida, y este fue uno de esos",
  "La tensión se sintió en cada esquina del estadio antes incluso de que el balón terminara su recorrido",
];

const CONNECTORS_INFO = [
  "Lo cierto es que",
  "El dato concreto indica que",
  "En términos prácticos",
  "Sobre el terreno deportivo",
  "Con la información disponible",
  "Si se ordenan los hechos",
  "Más allá de la conversación pública",
  "Llevado al plano competitivo",
  "Visto en perspectiva",
  "Con la cancha como referencia",
  "En clave mundialista",
  "Sin perder de vista lo deportivo",
  "Para entrar de lleno al asunto",
  "En la fotografía de hoy",
  "Bajo la lupa del calendario",
];

const CONNECTORS_TENSION = [
  "Aquí es donde la historia se complica",
  "El contraste no tarda en aparecer",
  "Y justo en ese punto se enciende el debate",
  "La lectura se vuelve más interesante cuando",
  "La presión sube de inmediato porque",
  "El matiz incómodo es que",
  "Lo que tensa el cuadro es que",
  "El punto que incomoda al cuerpo técnico es que",
  "Donde aparece la grieta es en que",
  "El nudo del asunto está en que",
];

const CONNECTORS_CONTEXT = [
  "Para entender la dimensión real",
  "Conviene poner contexto",
  "Si se mira el panorama completo",
  "El telón de fondo importa",
  "Hay que recordar el marco general",
  "Detrás del titular asoma un contexto que vale repasar",
  "Antes de avanzar, conviene fijar el escenario",
  "El paisaje competitivo aporta otra capa",
  "Para no perder el norte de la historia",
];

const CONNECTORS_PROJECTION = [
  "De cara a lo que viene",
  "Pensando en los próximos pasos",
  "En el horizonte mundialista",
  "Lo siguiente en la agenda apunta a",
  "El calendario inmediato deja claro que",
  "La proyección lógica indica que",
  "Mirando hacia adelante",
  "En la antesala de la próxima jornada",
  "Con la vista puesta en lo que sigue",
  "Si se ordenan los plazos",
];

const ANALYSIS_PHRASES = [
  "el equilibrio entre presión y oficio se vuelve determinante",
  "las decisiones desde el banco empiezan a pesar más que cualquier dato individual",
  "los detalles de gestión de plantel terminan inclinando la balanza",
  "la lectura de minutos y rotaciones se transforma en un partido aparte",
  "la cabeza de los protagonistas pesa tanto como las piernas",
  "el manejo del vestuario aparece como la variable silenciosa más relevante",
  "el desgaste físico y emocional se vuelve un actor invisible pero decisivo",
  "el peso histórico de la camiseta empuja en cada decisión",
];

const REACTION_PHRASES = [
  "la afición leyó la jugada como un mensaje claro hacia adentro",
  "el ambiente en redes se polarizó en cuestión de minutos",
  "el banco entendió de inmediato que tocaba ajustar el plan",
  "el rival no tardó en mover sus piezas para responder",
  "el cuerpo técnico salió a despejar dudas casi en caliente",
  "los hinchas en el estadio respondieron con un rugido difícil de medir en datos",
  "los analistas se dividieron a la hora de interpretar lo ocurrido",
];

const CLOSERS_REFLECTIVE = [
  "Al final, este tipo de capítulos son los que terminan moldeando la memoria de un Mundial mucho antes de que se levante el trofeo",
  "Habrá que ver cómo se acomoda esta historia dentro del relato global del torneo, porque pocas cosas se quedan quietas camino a una Copa del Mundo",
  "El Mundial 2026 sigue construyéndose con episodios como este, donde lo deportivo, lo emocional y lo estratégico se mezclan sin pedir permiso",
  "En DelDeporte seguiremos el hilo de esta historia con la calma que pide el análisis y la urgencia que reclama la actualidad mundialista",
  "Quedará para los próximos días observar si esta señal se consolida o termina diluyéndose en el ritmo frenético del calendario",
  "Lo que sí queda claro es que la película mundialista todavía tiene muchas escenas por delante, y esta no será la última que valga la pena mirar dos veces",
];

const CLOSERS_PROJECTIVE = [
  "La próxima ventana competitiva será la prueba real para confirmar si esta lectura se sostiene en la cancha",
  "El reloj rumbo al Mundial empieza a apurar definiciones y este episodio será uno de los referentes para medir el avance",
  "Habrá que esperar la respuesta dentro del campo, donde finalmente se firman o se desmienten los relatos que circulan en la previa",
  "Si la tendencia se mantiene, las próximas jornadas darán material suficiente para confirmar o ajustar este diagnóstico",
];

// Tails variables para evitar repetir el cierre estático de cada beat.
const TAILS_LEAD = [
  "El episodio entra a la conversación mundialista con peso propio y abre lecturas que conviene revisar con calma",
  "La historia se instala en la agenda con la fuerza de los temas que no se agotan en un titular",
  "El movimiento aterriza en un momento sensible del calendario y empuja a leerlo con doble atención",
  "El asunto llega con suficiente densidad como para ocupar varios capítulos en los próximos días",
  "La noticia se acomoda en el centro del tablero mundialista y obliga a reordenar prioridades informativas",
];

const TAILS_CONTEXT = [
  "El telón de fondo combina calendario apretado, ojos críticos y una afición que mide cada gesto a la luz del Mundial",
  "El paisaje incluye exigencias acumuladas, decisiones pendientes y una vitrina internacional que magnifica cada detalle",
  "Ese marco general convive con presiones internas, expectativas externas y el peso de un torneo que no admite ensayos",
  "El entorno suma ruido mediático, plazos cortos y una afición que se moviliza con cada novedad",
];

const TAILS_TENSION = [
  "Ese choque de fuerzas es el que termina dándole al capítulo su verdadero peso deportivo",
  "Ese cruce de pulsos es lo que convierte la noticia en algo más que un episodio aislado",
  "Allí se concentra el verdadero motor del relato y lo que justifica seguirlo de cerca",
  "Ese punto de fricción es el que marca la diferencia entre una historia menor y un capítulo decisivo",
];

const TAILS_ANALYSIS = [
  "Por eso conviene no quedarse en la primera impresión y revisar el episodio con el lente de un torneo largo y exigente",
  "Por eso vale la pena sostener la mirada analítica antes de emitir veredictos apresurados sobre lo ocurrido",
  "Ese ejercicio analítico es el que separa la noticia inmediata de la lectura competitiva más rigurosa",
  "La conclusión exige paciencia: el dato se entiende mejor cuando se cruza con el contexto del proceso",
];

const TAILS_REACTION = [
  "Ese pulso colectivo es parte esencial de cómo se construye la narrativa de una Copa del Mundo",
  "Ese eco social es el que termina dándole densidad emocional al capítulo deportivo",
  "Las reacciones suman una capa extra que no conviene despreciar al evaluar el impacto real",
  "Ese ruido en paralelo es parte del paisaje mundialista y condiciona la conversación de los próximos días",
];

const TAILS_PROJECTION = [
  "Por eso la próxima actualización será clave para confirmar si el rumbo se mantiene o se ajusta",
  "Los próximos días dirán si el movimiento se consolida o queda en una señal aislada del proceso",
  "Habrá que ver cómo responde el plantel cuando el calendario obligue a tomar decisiones definitivas",
  "La siguiente jornada deportiva funcionará como termómetro real de lo que hoy todavía es lectura abierta",
];

const TAILS_CLOSER = [
  "DelDeporte mantendrá la cobertura con la mirada puesta en hechos confirmados y en el contexto que el lector mundialista necesita",
  "DelDeporte seguirá actualizando la información con foco en lo deportivo y respeto por los datos verificados",
  "DelDeporte continuará el seguimiento con la misma vara: hechos, contexto y lectura competitiva sin atajos",
  "DelDeporte sostendrá el reporte con la calma del análisis y la urgencia que reclama una previa mundialista",
];

const CONTEXT_FALLBACKS = [
  "el escenario rumbo al Mundial 2026 ya carga con sus propias tensiones y este capítulo se inserta en ese marco",
  "el camino mundialista acumula presiones que vuelven más sensible cualquier movimiento de este tipo",
  "la previa al torneo viene cargada de expectativas y este episodio se acomoda en ese clima",
  "la antesala mundialista se mueve entre exigencias y promesas que este caso vuelve a poner sobre la mesa",
];

const TENSION_FALLBACKS = [
  "el detalle expone un punto débil que hasta ahora se había manejado en voz baja",
  "la situación deja al descubierto una grieta que el cuerpo técnico prefería no discutir en público",
  "el episodio empuja a la superficie un debate que venía postergándose desde hace semanas",
  "el cuadro deja en evidencia un frente abierto que reclama respuestas concretas",
];

const LAYER_PREFIXES = [
  "Al mismo tiempo",
  "En paralelo",
  "Sumado a eso",
  "A la par",
  "Mientras tanto",
  "Por otro carril",
];

const LAYER_FALLBACKS = [
  "la presión interna empuja a tomar decisiones rápidas en un escenario que no permite titubeos",
  "el entorno competitivo no da margen para ensayos y obliga a reaccionar con criterio claro",
  "el ritmo del calendario reduce los plazos para corregir y exige definiciones inmediatas",
  "la exigencia mundialista pone bajo lupa cada decisión que se toma en estos días",
];

const ANALYSIS_PREFIXES = [
  "Si se baja la mirada al detalle",
  "Cuando se afina la lectura",
  "Mirado con lupa",
  "Si se desarma el episodio capa por capa",
  "Visto en cámara lenta",
];

const ANALYSIS_FALLBACKS = [
  "el movimiento encaja con varias señales previas del proceso mundialista",
  "el episodio coincide con una serie de pistas que el cuerpo técnico venía dejando hace semanas",
  "la jugada se conecta con decisiones anteriores que ahora cobran un nuevo sentido",
  "el caso confirma una tendencia que la previa al Mundial ya venía marcando",
];

const ANALYSIS_BRIDGES = [
  "En ese cruce",
  "Justo allí",
  "Bajo esa lente",
  "Sobre ese eje",
  "A esa altura",
];

const REACTION_PREFIXES = [
  "Apenas se conoció el movimiento",
  "En cuanto trascendió la noticia",
  "A los pocos minutos de hacerse pública",
  "Tan pronto la información circuló",
  "Una vez confirmada la noticia",
];

const REACTION_SECOND_PREFIXES = [
  "A esa lectura se sumó otro dato relevante",
  "A la conversación se incorporó un matiz extra",
  "El comentario derivó en otra capa de análisis",
  "El debate sumó pronto un ingrediente adicional",
];

const REACTION_FALLBACKS = [
  "la sensación de que el episodio todavía tiene capítulos por escribirse en las próximas horas",
  "la idea de que la historia recién empieza a desarrollarse en su versión más interesante",
  "el rumor de que detrás del titular hay decisiones que todavía no se hicieron públicas",
  "la lectura de que el caso puede derivar en consecuencias más amplias en los próximos días",
];

const PROJECTION_BASES = [
  "el foco se traslada a la respuesta que pueda aparecer dentro del campo y en las decisiones del cuerpo técnico",
  "la atención apunta a lo que ocurra en los próximos entrenamientos y en la lista oficial de convocados",
  "la mirada se mueve hacia el desempeño en cancha y el discurso público que sostenga el equipo",
  "la lupa se posa sobre los próximos movimientos tácticos y las definiciones que faltan en la plantilla",
];

const PROJECTION_FALLBACKS = [
  "cada jornada mundialista acelera plazos y obliga a redefinir prioridades sobre la marcha",
  "el calendario aprieta de tal forma que cualquier demora puede pagarse caro",
  "el margen de maniobra se reduce con cada partido que pasa rumbo al torneo",
  "la sucesión de compromisos no perdona errores en la planificación general",
];

const FILLERS = [
  "El recorrido mundialista nunca es lineal, y este tipo de capítulos lo recuerda con claridad: cada movimiento se conecta con decisiones previas, con expectativas acumuladas y con lecturas que van más allá del resultado puntual. En esa lectura aparece la verdadera magnitud del torneo que se acerca",
  "Una Copa del Mundo no se entiende solo por sus partidos, sino también por estos episodios paralelos que terminan condicionando la percepción colectiva. Cuando se ordenan los datos con calma, la fotografía se vuelve más nítida y permite anticipar escenarios sin caer en la especulación gratuita",
  "El seguimiento informativo, cuando se sostiene con criterio, permite separar el ruido de la señal en una previa mundialista cargada de versiones. Por eso DelDeporte insiste en la mirada deportiva, evita los rumores y se queda con lo que aporta al lector que quiere entender el camino al Mundial 2026",
  "Detrás de cada noticia mundialista hay decisiones que tardaron semanas en tomarse, conversaciones reservadas y planes que recién ahora salen a la luz. Conectar esas capas es la única manera honesta de leer un torneo que mueve presupuestos, identidades y expectativas a escala global",
];

// ---------------------------------------------------------------------
// LIMPIEZA Y UTILIDADES
// ---------------------------------------------------------------------

const SOURCE_MENTION_RE = /\b(?:en|seg[uú]n|de acuerdo (?:a|con)|para|como reporta|informa|public[oó]|reporta|escribi[oó]|cit[oó])\s+(?:espn|reuters|ap|afp|bbc|sky\s*sports|marca|as\b|mundo\s*deportivo|sport\b|the\s+athletic|the\s+guardian|nyt|new\s+york\s+times|ole\b|tyc\s*sports|fox\s*sports|tudn|el\s+pa[ií]s|el\s+universal|record\b|mediotiempo|goal\.com|fifa\.com|uefa\.com)\b[,\.\s]*/gi;
const SOURCE_TAIL_RE = /\s*[|–—-]\s*(?:espn|reuters|ap|bbc|sky sports|marca|as|fifa|uefa)\b.*$/i;

function cleanText(text: string) {
  return text
    .replace(SOURCE_TAIL_RE, "")
    .replace(SOURCE_MENTION_RE, " ")
    .replace(/\((?:fuente|v[ií]a|cr[eé]dito|foto)\s*:?[^)]+\)/gi, " ")
    .replace(/\s+([.,;:])/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function trimTo(text: string, max: number) {
  const clean = cleanText(text);
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max);
  const lastSpace = slice.lastIndexOf(" ");
  return `${(lastSpace > 40 ? slice.slice(0, lastSpace) : slice).replace(/[.,;:!?-]+$/, "")}…`;
}

function lowerFirst(t: string) {
  return t ? t.charAt(0).toLowerCase() + t.slice(1) : t;
}

function sentence(t: string) {
  const c = cleanText(t).replace(/[.!?…]+$/g, "").trim();
  return c ? `${c}.` : "";
}

function splitSentences(text: string): string[] {
  return cleanText(text)
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¡¿0-9])/)
    .map((s) => sentence(s))
    .filter((s) => s.length >= 45 && s.length <= 280);
}

function normalize(t: string) {
  return t
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

// ---------------------------------------------------------------------
// CAPA SEMÁNTICA: extrae IDEAS (no frases) desde el material real.
// ---------------------------------------------------------------------
interface Idea {
  text: string;       // frase original limpia
  weight: number;     // densidad informativa
  kind: "fact" | "context" | "quote" | "stat";
}

function ideasFrom(input: SourceArticleInput): Idea[] {
  const ideas: Idea[] = [];
  const seen = new Set<string>();
  const blocks = [input.description ?? "", ...(input.extractedParagraphs ?? [])];
  for (const block of blocks) {
    for (const s of splitSentences(block)) {
      const clean = cleanText(s);
      const key = normalize(clean).slice(0, 110);
      if (!key || seen.has(key)) continue;
      if (/suscribete|publicidad|cookies|newsletter|copyright/.test(key)) continue;
      seen.add(key);
      const hasNum = /\d/.test(clean);
      const hasQuote = /["“”]/.test(clean);
      const kind: Idea["kind"] = hasQuote ? "quote" : hasNum ? "stat" : key.length > 80 ? "context" : "fact";
      const weight = clean.length + (hasNum ? 30 : 0) + (hasQuote ? 20 : 0);
      ideas.push({ text: clean, weight, kind });
      if (ideas.length >= 14) break;
    }
    if (ideas.length >= 14) break;
  }
  return ideas.sort((a, b) => b.weight - a.weight);
}

// ---------------------------------------------------------------------
// CAPA NARRATIVA: estructura variable elegida por seed.
// ---------------------------------------------------------------------
type Beat = "lead" | "context" | "tension" | "analysis" | "reaction" | "projection" | "closer";

const STRUCTURES: Beat[][] = [
  ["lead", "context", "analysis", "reaction", "projection"],
  ["lead", "tension", "context", "analysis", "closer"],
  ["lead", "analysis", "reaction", "context", "projection", "closer"],
  ["lead", "reaction", "tension", "analysis", "projection"],
  ["lead", "context", "tension", "reaction", "analysis", "closer"],
  ["lead", "tension", "analysis", "projection", "closer"],
  ["lead", "context", "reaction", "analysis", "projection", "closer"],
];

function pickStructure(seed: string): Beat[] {
  const base = hashSeed(seed);
  for (let i = 0; i < STRUCTURES.length; i++) {
    const cand = STRUCTURES[(base + i) % STRUCTURES.length]!;
    const key = cand.join(">");
    if (!RECENT_STRUCTURES.has(key)) {
      remember(RECENT_STRUCTURES, key);
      return cand;
    }
  }
  return STRUCTURES[base % STRUCTURES.length]!;
}

// ---------------------------------------------------------------------
// CAPA LINGÜÍSTICA: construye párrafo según beat, con ritmo variable.
// ---------------------------------------------------------------------
function buildBeat(
  beat: Beat,
  ctx: { title: string; angle: string; ideas: Idea[]; usedIdeas: Set<number>; seed: string; mode: "pre" | "live" },
): string {
  const { angle, ideas, usedIdeas, seed, mode } = ctx;
  const fact = pickIdea(ideas, usedIdeas);
  const secondary = pickIdea(ideas, usedIdeas);

  switch (beat) {
    case "lead": {
      // Unión de los tres pools pre + live para evitar agotar buckets pequeños.
      const openerPool = mode === "live" ? OPENERS_LIVE : [...OPENERS_PRE, ...OPENERS_EMOTIONAL, ...OPENERS_ANALYTIC];
      const opener = pickFresh(seed + "-op", openerPool, RECENT_OPENERS);
      const factText = fact
        ? `${pickFresh(seed + "-c1", CONNECTORS_INFO, RECENT_CONNECTORS)}, ${lowerFirst(fact.text)}`
        : `${pickFresh(seed + "-c1", CONNECTORS_INFO, RECENT_CONNECTORS)}, ${lowerFirst(angle)}`;
      return polish([opener, factText, pickFresh(seed + "-tl", TAILS_LEAD, RECENT_FRAGMENTS)]);
    }
    case "context": {
      const connector = pickFresh(seed + "-cc", CONNECTORS_CONTEXT, RECENT_CONNECTORS);
      const base = secondary
        ? `${connector}: ${lowerFirst(secondary.text)}`
        : `${connector}, ${pickFresh(seed + "-cf", CONTEXT_FALLBACKS, RECENT_FRAGMENTS)}`;
      return polish([base, pickFresh(seed + "-tc", TAILS_CONTEXT, RECENT_FRAGMENTS)]);
    }
    case "tension": {
      const connector = pickFresh(seed + "-ct", CONNECTORS_TENSION, RECENT_CONNECTORS);
      const base = fact
        ? `${connector} ${lowerFirst(fact.text)}`
        : `${connector} ${pickFresh(seed + "-tf", TENSION_FALLBACKS, RECENT_FRAGMENTS)}`;
      const layerPrefix = pickFresh(seed + "-lp", LAYER_PREFIXES, RECENT_FRAGMENTS);
      const layer = secondary
        ? `${layerPrefix}, no se puede ignorar que ${lowerFirst(secondary.text)}`
        : `${layerPrefix}, ${pickFresh(seed + "-lf", LAYER_FALLBACKS, RECENT_FRAGMENTS)}`;
      return polish([base, layer, pickFresh(seed + "-tt", TAILS_TENSION, RECENT_FRAGMENTS)]);
    }
    case "analysis": {
      const phrase = pickFresh(seed + "-an", ANALYSIS_PHRASES, RECENT_FRAGMENTS);
      const analysisPrefix = pickFresh(seed + "-ap", ANALYSIS_PREFIXES, RECENT_FRAGMENTS);
      const lead = fact
        ? `${analysisPrefix}, ${lowerFirst(fact.text)}`
        : `${analysisPrefix}, ${pickFresh(seed + "-af", ANALYSIS_FALLBACKS, RECENT_FRAGMENTS)}`;
      const bridge = pickFresh(seed + "-br", ANALYSIS_BRIDGES, RECENT_FRAGMENTS);
      return polish([lead, `${bridge}, ${phrase}`, pickFresh(seed + "-ta", TAILS_ANALYSIS, RECENT_FRAGMENTS)]);
    }
    case "reaction": {
      const reaction = pickFresh(seed + "-re", REACTION_PHRASES, RECENT_FRAGMENTS);
      const reactionPrefix = pickFresh(seed + "-rp", REACTION_PREFIXES, RECENT_FRAGMENTS);
      const base = `${reactionPrefix}, ${reaction}`;
      const secondPrefix = pickFresh(seed + "-sp", REACTION_SECOND_PREFIXES, RECENT_FRAGMENTS);
      const second = secondary
        ? `${secondPrefix}: ${lowerFirst(secondary.text)}`
        : `${secondPrefix} ${pickFresh(seed + "-rf", REACTION_FALLBACKS, RECENT_FRAGMENTS)}`;
      return polish([base, second, pickFresh(seed + "-tr", TAILS_REACTION, RECENT_FRAGMENTS)]);
    }
    case "projection": {
      const connector = pickFresh(seed + "-cp", CONNECTORS_PROJECTION, RECENT_CONNECTORS);
      const projBase = pickFresh(seed + "-pb", PROJECTION_BASES, RECENT_FRAGMENTS);
      const base = `${connector}, ${projBase}`;
      const second = fact
        ? `No conviene perder de vista que ${lowerFirst(fact.text)}, porque puede modificar el plan original`
        : `No conviene perder de vista que ${pickFresh(seed + "-pf", PROJECTION_FALLBACKS, RECENT_FRAGMENTS)}`;
      return polish([base, second, pickFresh(seed + "-tp", TAILS_PROJECTION, RECENT_FRAGMENTS)]);
    }
    case "closer": {
      const closer = pickFresh(
        seed + "-cl",
        [...CLOSERS_REFLECTIVE, ...CLOSERS_PROJECTIVE],
        RECENT_CLOSERS,
      );
      return polish([closer, pickFresh(seed + "-tcl", TAILS_CLOSER, RECENT_FRAGMENTS)]);
    }
  }
}

function pickIdea(ideas: Idea[], used: Set<number>): Idea | undefined {
  for (let i = 0; i < ideas.length; i++) {
    if (!used.has(i)) {
      used.add(i);
      return ideas[i];
    }
  }
  return undefined;
}

function polish(parts: string[]): string {
  const joined = parts.map(sentence).filter(Boolean).join(" ");
  return joined.replace(/\s+/g, " ").trim();
}

// ---------------------------------------------------------------------
// CONTROL DE FORMA: largo mínimo (4+ renglones) y máximo, dedupe, fillers
// ---------------------------------------------------------------------
function ensureParagraphLength(text: string, fillerSeed: string): string {
  let clean = cleanText(text);
  if (clean.length >= PARAGRAPH_MIN_CHARS && clean.length <= PARAGRAPH_MAX_CHARS) return clean;
  if (clean.length > PARAGRAPH_MAX_CHARS) {
    const slice = clean.slice(0, PARAGRAPH_MAX_CHARS);
    const lastStop = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("? "), slice.lastIndexOf("! "));
    return (lastStop > PARAGRAPH_MIN_CHARS ? slice.slice(0, lastStop + 1) : slice.replace(/[,;:\s-]+$/, "") + ".").trim();
  }
  // padding controlado con frases de análisis frescas
  while (clean.length < PARAGRAPH_MIN_CHARS) {
    const pad = pickFresh(`${fillerSeed}-${clean.length}`, ANALYSIS_PHRASES, RECENT_FRAGMENTS);
    clean = `${clean} En ese cruce, ${pad}.`;
    if (clean.length < PARAGRAPH_MIN_CHARS) {
      const extra = pickFresh(`${fillerSeed}-r-${clean.length}`, REACTION_PHRASES, RECENT_FRAGMENTS);
      clean = `${clean} A su vez, ${extra}.`;
    }
    if (clean.length > PARAGRAPH_MAX_CHARS) break;
  }
  clean = clean.replace(/\s+/g, " ").trim();
  return clean.length > PARAGRAPH_MAX_CHARS ? clean.slice(0, PARAGRAPH_MAX_CHARS).trim() : clean;
}

export function enforceArticleShape(paragraphs: string[], seed = "seed"): string[] {
  const cleaned = paragraphs.map((p) => cleanText(p)).filter(Boolean);
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const p of cleaned) {
    const key = normalize(p).slice(0, 80);
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(p);
  }
  const result = unique.map((p, i) => ensureParagraphLength(p, `${seed}-${i}`));
  let fillerIdx = 0;
  while (result.length < ARTICLE_MIN_PARAGRAPHS && fillerIdx < FILLERS.length) {
    const cand = FILLERS[fillerIdx++]!;
    const key = normalize(cand).slice(0, 80);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(ensureParagraphLength(cand, `${seed}-fill-${fillerIdx}`));
  }
  return result.slice(0, ARTICLE_MAX_PARAGRAPHS);
}

export function validateArticleShape(content: string): { ok: boolean; reason?: string } {
  const paragraphs = content.split(/\n\n+/).map((p) => p.trim()).filter(Boolean);
  if (paragraphs.length < ARTICLE_MIN_PARAGRAPHS) return { ok: false, reason: `solo ${paragraphs.length} párrafos` };
  if (paragraphs.length > ARTICLE_MAX_PARAGRAPHS) return { ok: false, reason: `demasiados párrafos (${paragraphs.length})` };
  for (const [i, p] of paragraphs.entries()) {
    if (p.length < PARAGRAPH_MIN_CHARS - 20) return { ok: false, reason: `párrafo ${i + 1} corto (${p.length} chars)` };
    if (p.length > PARAGRAPH_MAX_CHARS + 40) return { ok: false, reason: `párrafo ${i + 1} largo (${p.length} chars)` };
  }
  return { ok: true };
}

// ---------------------------------------------------------------------
// API PÚBLICA
// ---------------------------------------------------------------------
export function writeSourceArticleWithoutAi(input: SourceArticleInput): WrittenArticle | null {
  const title = trimTo(input.title, 140);
  if (!title) return null;

  const ideas = ideasFrom(input);
  const angle = lowerFirst(title.replace(/[.!?…]+$/g, ""));
  const seed = title + "|" + (input.description ?? "").slice(0, 40);
  const structure = pickStructure(seed);
  const usedIdeas = new Set<number>();

  const paragraphs: string[] = [];
  for (const beat of structure) {
    paragraphs.push(buildBeat(beat, { title, angle, ideas, usedIdeas, seed, mode: "pre" }));
  }

  const excerpt = trimTo(
    input.description?.trim() ||
      (ideas[0]?.text ?? `La agenda mundialista se mueve alrededor de ${angle}.`),
    220,
  );

  const shaped = enforceArticleShape(paragraphs, seed);
  return { title, excerpt, content: shaped.join("\n\n") };
}

export function writeLiveMatchArticleWithoutAi(input: LiveArticleInput): WrittenArticle {
  const score = `${input.homeName} ${input.homeScore}-${input.awayScore} ${input.awayName}`;
  const minute = input.clock ? `al ${input.clock}` : "durante el partido";

  const titles: Record<LiveEventType, string> = {
    goal: `${input.scorer ? `Gol de ${input.scorer}` : "Gol"}: ${score}`,
    red_card: `Tarjeta roja en ${input.homeName} vs ${input.awayName}`,
    penalty: `Penal señalado en ${input.homeName} vs ${input.awayName}`,
    var: `El VAR interviene en ${input.homeName} vs ${input.awayName}`,
    kickoff: `${input.homeName} vs ${input.awayName}: arranca el partido`,
    fulltime: `Final: ${score}`,
  };

  const leadFacts: Record<LiveEventType, string> = {
    goal: `${input.scorer ?? "El ataque"} sacudió el partido ${minute} y dejó el marcador ${score}`,
    red_card: `Una expulsión condicionó el cruce entre ${input.homeName} y ${input.awayName} ${minute}, con marcador ${score}`,
    penalty: `Un penal sacudió la temperatura del duelo entre ${input.homeName} y ${input.awayName} ${minute}`,
    var: `La intervención del VAR detuvo la historia ${minute} en ${input.homeName} vs ${input.awayName}`,
    kickoff: `${input.homeName} y ${input.awayName} ya pisan la cancha mundialista con marcador ${score}`,
    fulltime: `El partido terminó con marcador ${score}, dejando lecturas inmediatas para el camino mundialista`,
  };

  const title = trimTo(titles[input.eventType], 140);
  const excerpt = trimTo(`${leadFacts[input.eventType]}.`, 220);
  const seed = `${title}|${score}|${input.eventType}`;
  const ideas: Idea[] = [
    { text: leadFacts[input.eventType], weight: 200, kind: "fact" },
    ...(input.extra ? [{ text: cleanText(input.extra), weight: 120, kind: "context" as const }] : []),
    { text: `el marcador se ubica en ${score}${input.clock ? ` con reloj en ${input.clock}` : ""}`, weight: 100, kind: "stat" },
  ];

  const structure = pickStructure(seed);
  const usedIdeas = new Set<number>();
  const paragraphs = structure.map((b) =>
    buildBeat(b, { title, angle: lowerFirst(leadFacts[input.eventType]), ideas, usedIdeas, seed, mode: "live" }),
  );

  const shaped = enforceArticleShape(paragraphs, seed);
  return { title, excerpt, content: shaped.join("\n\n") };
}
