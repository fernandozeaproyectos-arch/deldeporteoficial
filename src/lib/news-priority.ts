// ─────────────────────────────────────────────────────────────────────────────
// Puntuación editorial DETERMINISTA (sin IA).
// Se usa en dos lugares:
//  1) en el ciclo automático, para decidir qué candidatos merecen la única
//     llamada de IA del ciclo;
//  2) en la portada, para ordenar hero, "Lo más importante" y secciones.
// No hace llamadas externas ni consulta la API deportiva.
// ─────────────────────────────────────────────────────────────────────────────

export interface PriorityHit {
  /** Club, torneo o jugador prioritario detectado. */
  subject: string | null;
  score: number;
}

function norm(text: string): string {
  return ` ${text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()} `;
}

/** Clubes y competiciones con su bonificación. */
const CLUBS: Array<{ subject: string; rx: RegExp; score: number }> = [
  { subject: "Club América", rx: /\b(club america|america|americanistas?|aguilas del america|las aguilas)\b/, score: 40 },
  { subject: "Chivas", rx: /\b(chivas|guadalajara|rebano sagrado|rebano)\b/, score: 40 },
  { subject: "Real Madrid", rx: /\b(real madrid|madridistas?|merengues?|casa blanca)\b/, score: 35 },
  { subject: "FC Barcelona", rx: /\b(barcelona|barca|blaugranas?|culés|cules)\b/, score: 35 },
  { subject: "Liga MX", rx: /\b(liga mx|futbol mexicano|apertura|clausura)\b/, score: 25 },
  { subject: "LaLiga", rx: /\b(laliga|la liga espanola|liga espanola)\b/, score: 20 },
];

/** Jugadores prioritarios con variantes habituales. */
const PLAYERS: Array<{ subject: string; rx: RegExp }> = [
  { subject: "Kylian Mbappé", rx: /\b(mbappe|kylian mbappe|kylian)\b/ },
  { subject: "Lionel Messi", rx: /\b(messi|lionel messi|leo messi|la pulga)\b/ },
  { subject: "Cristiano Ronaldo", rx: /\b(cristiano ronaldo|cristiano|ronaldo|cr7)\b/ },
  { subject: "Lamine Yamal", rx: /\b(lamine yamal|lamine|yamal)\b/ },
  { subject: "Jude Bellingham", rx: /\b(jude bellingham|bellingham)\b/ },
  { subject: "Erling Haaland", rx: /\b(erling haaland|haaland)\b/ },
  { subject: "Vinícius Júnior", rx: /\b(vinicius junior|vinicius jr|vinicius|vini jr|vini)\b/ },
  { subject: "Harry Kane", rx: /\b(harry kane|kane)\b/ },
  { subject: "Ousmane Dembélé", rx: /\b(ousmane dembele|dembele)\b/ },
  { subject: "Luis Díaz", rx: /\b(luis diaz|lucho diaz)\b/ },
];

const CHAMPIONS_RX = /\b(champions league|champions|uefa champions|liga de campeones)\b/;

/** Clubes grandes con presencia habitual en Champions. */
const CHAMPIONS_CLUBS_RX =
  /\b(real madrid|barcelona|barca|manchester city|man city|bayern|bayern munich|psg|paris saint germain|liverpool|arsenal|inter|internazionale|atletico de madrid|atletico madrid|juventus|chelsea|borussia dortmund|dortmund|napoli|benfica|porto|ajax|milan)\b/;

/** Orden general de competiciones (desempate). */
const COMPETITIONS: Array<{ rx: RegExp; score: number }> = [
  { rx: /\b(liga mx|apertura|clausura|futbol mexicano)\b/, score: 14 },
  { rx: CHAMPIONS_RX, score: 12 },
  { rx: /\b(laliga|liga espanola)\b/, score: 10 },
  { rx: /\b(bundesliga|serie a|ligue 1|liga profesional argentina|liga argentina|liga betplay|liga colombiana|mls)\b/, score: 6 },
  { rx: /\b(seleccion|selecciones|eliminatorias|copa america|eurocopa|mundial|nations league|copa oro)\b/, score: 5 },
];

/**
 * Secciones del menú con prioridad: Premier League y los demás deportes de
 * portada. Bonificación fuerte y flag de prioridad en editorialScore.
 */
const MENU_COMPETITIONS: Array<{ rx: RegExp; score: number }> = [
  { rx: /\b(premier league|epl)\b/, score: 30 },
  { rx: /\b(champions league|champions|uefa champions|liga de campeones)\b/, score: 40 },
  { rx: /\b(formula 1|formula1|f1|gran premio)\b/, score: 30 },
  { rx: /\b(nba|lakers|warriors|celtics|knicks|bulls|heat|nuggets|mavericks|thunder|bucks|76ers|suns|clippers|rockets)\b/, score: 30 },
  { rx: /\b(tenis|atp|wta|grand slam|wimbledon|roland garros|us open|australian open)\b/, score: 30 },
  { rx: /\b(nfl|super bowl|futbol americano)\b/, score: 30 },
  { rx: /\b(motogp|moto gp|motociclismo)\b/, score: 30 },
  { rx: /\b(historias del deporte)\b/, score: 30 },
];

const AGENCIES = /(reuters|apnews|ap\.org|afp|efe)\./i;
const MEXICAN_SOURCES =
  /(record\.com\.mx|mediotiempo|tudn|espndeportes|eluniversal\.com\.mx|milenio|excelsior|marca\.com\/mx|elfinanciero|as\.com\/mx|futboltotal|mexsport)/i;
const OFFICIAL =
  /(^|\.)(fifa\.com|uefa\.com|conmebol\.com|concacaf\.com|ligamx\.net|laliga\.com|premierleague\.com|bundesliga\.com|legaseriea\.it|ligue1\.com|formula1\.com|fia\.com|nba\.com|nfl\.com|atptour\.com|wtatennis\.com|motogp\.com|olympics\.com)$/i;

/** Puntos por frescura de la publicación original. */
export function freshnessScore(ageHours: number | null): number {
  if (ageHours === null) return -20;
  if (ageHours < 0) return 25;
  if (ageHours <= 1.5) return 40;
  if (ageHours <= 3) return 25;
  if (ageHours <= 6) return 10;
  if (ageHours <= 12) return 0;
  if (ageHours <= 24) return -10;
  return -40;
}

export function sourceScore(link: string): number {
  let host = "";
  try {
    host = new URL(link).hostname.replace(/^www\./, "");
  } catch {
    return 0;
  }
  if (OFFICIAL.test(host)) return 20;
  if (AGENCIES.test(`${host}.`)) return 15;
  if (MEXICAN_SOURCES.test(host)) return 10;
  return 0;
}

/**
 * Bonificación de Champions según la jornada. `fixtures` son las fechas ISO de
 * los partidos de Champions conocidos en el calendario local (sin API externa).
 */
export function championsBonus(fixtures: string[], now = Date.now()): number {
  if (fixtures.length === 0) return 0;
  const times = fixtures.map((f) => Date.parse(f)).filter((t) => Number.isFinite(t)).sort((a, b) => a - b);
  if (times.length === 0) return 0;
  const first = times[0]!;
  const last = times[times.length - 1]! + 2 * 3600_000; // fin aproximado del último partido
  const h = 3600_000;
  if (now >= first - 2 * h && now <= last) return 45;
  if (now > last && now <= last + 6 * h) return 40;
  if (now >= first - 24 * h && now < first - 2 * h) return 35;
  if (now > last + 6 * h && now <= last + 30 * h) return 25;
  return 0;
}

export interface EditorialScoreInput {
  title: string;
  description?: string;
  link?: string;
  ageHours?: number | null;
  /** Fechas ISO de partidos de Champions en el calendario local. */
  championsFixtures?: string[];
}

export interface EditorialScore {
  score: number;
  subject: string | null;
  /** true si el tema es prioritario (club, jugador o Champions en jornada). */
  priority: boolean;
}

export function editorialScore(input: EditorialScoreInput): EditorialScore {
  const text = norm(`${input.title} ${input.description ?? ""}`);
  let score = 0;
  let subject: string | null = null;
  let priority = false;

  for (const c of CLUBS) {
    if (c.rx.test(text)) {
      score += c.score;
      if (!subject && c.score >= 35) {
        subject = c.subject;
        priority = true;
      }
    }
  }

  for (const p of PLAYERS) {
    if (p.rx.test(text)) {
      score += 25;
      if (!subject) subject = p.subject;
      priority = true;
      break; // una sola bonificación por jugador principal
    }
  }

  if (CHAMPIONS_RX.test(text)) {
    // Champions League: prioridad MUY ALTA, con o sin jornada activa.
    score += 40 + championsBonus(input.championsFixtures ?? []);
    priority = true;
    if (!subject) subject = "Champions League";
    if (CHAMPIONS_CLUBS_RX.test(text)) score += 10;
  }

  for (const comp of COMPETITIONS) {
    if (comp.rx.test(text)) {
      score += comp.score;
      break;
    }
  }

  // Secciones del menú: Premier League, F1, NBA, Tenis, NFL, MotoGP,
  // Historias del deporte y Champions League (muy alta) son prioritarias.
  for (const comp of MENU_COMPETITIONS) {
    if (comp.rx.test(text)) {
      score += comp.score;
      priority = true;
      if (!subject) subject = "sección prioritaria";
      break;
    }
  }

  if (input.ageHours !== undefined) score += freshnessScore(input.ageHours ?? null);
  if (input.link) score += sourceScore(input.link);

  return { score, subject, priority };
}

// ── Ventana especial América – Chivas (Clásico Nacional) ────────────────────
// Excepción determinista: el Clásico mantiene prioridad editorial durante
// tres días, pero después de las primeras seis horas una nota sólo es válida
// si aporta un ángulo posterior (reacciones, consecuencias, ausencias…), no
// si se limita a repetir el marcador.

const AMERICA_RX = /\b(club america|america|americanistas?|aguilas del america|las aguilas|aguilas)\b/;
const CHIVAS_RX = /\b(chivas|guadalajara|rebano sagrado|rebano)\b/;
const CLASICO_RX = /\b(clasico nacional|clasico de mexico|clasico mexicano)\b/;

/** ¿El texto trata realmente de América, Chivas o el Clásico Nacional? */
export function isClasicoTopic(text: string): boolean {
  const t = norm(text);
  if (CLASICO_RX.test(t)) return true;
  return AMERICA_RX.test(t) && CHIVAS_RX.test(t);
}

/** ¿El texto habla de América o de Chivas (aunque sea por separado)? */
export function mentionsClasicoClub(text: string): boolean {
  const t = norm(text);
  return CLASICO_RX.test(t) || AMERICA_RX.test(t) || CHIVAS_RX.test(t);
}

const ANGLE_RX =
  /\b(reaccion|reacciones|declaracion|declaraciones|dijo|lesion|lesiones|baja|bajas|ausencia|ausencias|consecuencia|consecuencias|analisis|tabla|posicion|posiciones|clasificacion|proximo|proximos|compromiso|compromisos|actuacion|rendimiento|sancion|castigo|refuerzo|mercado|entrenador|tecnico)\b/;
const SCORE_RX =
  /\b(empat\w+|empate|gan\w+|venci\w+|derrot\w+|marcador|resultado|2\s*2|goles?)\b/;

/**
 * ¿La nota se limita a repetir el marcador? Determinista: menciona resultado
 * y no aporta ningún ángulo posterior comprobable.
 */
export function isScoreOnlyAngle(text: string): boolean {
  const t = norm(text);
  return SCORE_RX.test(t) && !ANGLE_RX.test(t);
}

export type ClasicoPhase = "previa" | "en-curso" | "resultado-inmediato" | "posterior" | "fuera";

export interface ClasicoWindow {
  /** true si el texto trata del Clásico o de uno de sus protagonistas. */
  topic: boolean;
  phase: ClasicoPhase;
  /** Bonificación editorial aplicable dentro de la ventana. */
  bonus: number;
  /** true si aún se admite una nota centrada sólo en el marcador. */
  allowScoreOnly: boolean;
  /** Horas transcurridas desde el partido (negativas antes del inicio). */
  hoursFromEvent: number | null;
}

export function clasicoWindow(
  text: string,
  opts: { eventAt?: string | null; now?: number } = {},
): ClasicoWindow {
  const topic = isClasicoTopic(text);
  const now = opts.now ?? Date.now();
  const ts = opts.eventAt ? Date.parse(opts.eventAt) : NaN;
  const hours = Number.isFinite(ts) ? (now - ts) / 3_600_000 : null;
  if (!topic || hours === null) {
    return { topic, phase: "fuera", bonus: 0, allowScoreOnly: false, hoursFromEvent: hours };
  }
  if (hours < -24) return { topic, phase: "fuera", bonus: 0, allowScoreOnly: false, hoursFromEvent: hours };
  if (hours < 0) return { topic, phase: "previa", bonus: 45, allowScoreOnly: false, hoursFromEvent: hours };
  if (hours <= 2.5) return { topic, phase: "en-curso", bonus: 60, allowScoreOnly: true, hoursFromEvent: hours };
  if (hours <= 6)
    return { topic, phase: "resultado-inmediato", bonus: 50, allowScoreOnly: true, hoursFromEvent: hours };
  if (hours <= 72)
    return { topic, phase: "posterior", bonus: 35, allowScoreOnly: false, hoursFromEvent: hours };
  return { topic, phase: "fuera", bonus: 0, allowScoreOnly: false, hoursFromEvent: hours };
}

/** "Última hora" sólo para material de la fuente con menos de 3 horas. */
export function isBreakingEligible(ageHours: number | null): boolean {
  return ageHours !== null && ageHours >= -2 && ageHours <= 3;
}

export function ageHoursOf(iso?: string | null): number | null {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return null;
  return (Date.now() - ts) / 3_600_000;
}
