import { newsImpact } from "./news-impact";
import { rankEditorialTopic } from "./editorial-policy";
// ─────────────────────────────────────────────────────────────────────────────
// Puntuación editorial DETERMINISTA (sin IA).
// Se usa en dos lugares:
//  1) en el ciclo automático, para ordenar los candidatos por
//     prioridad de publicación del ciclo;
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
  const hit = rankEditorialTopic(`${input.title} ${input.description ?? ""}`);
  // El ranking solicitado prima sobre frescura y fuente dentro de las últimas 24 h.
  const base = hit.rank <= 32 ? (34 - hit.rank) * 1000 : 0;
  const eventBonus = hit.rank === 1 ? championsBonus(input.championsFixtures ?? []) : 0;
  return {
    score: (newsImpact(`${input.title} ${input.description ?? ""}`) ? 100_000 : 0) + base + eventBonus + (input.ageHours !== undefined ? freshnessScore(input.ageHours ?? null) : 0) + (input.link ? sourceScore(input.link) : 0),
    subject: hit.subject,
    priority: hit.rank <= 22,
  };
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

const URGENT =
  / (ultima hora|ultimo momento|urgente|bombazo|oficial|oficializo|oficializa|confirmado|confirma|confirmo|anuncia|anuncio|renuncia|renuncio|dimite|dimitio|destituye|destituyo|destituido|despide|despidio|despedido|cesado|muere|murio|fallece|fallecio|lesion|lesiona|lesiono|lesionado|operado|suspendido|suspenden|sancionado|sancionan|detenido|detienen|asaltaron) /;
const TIMELESS =
  /^ (los|las) (\w+ )?(mejores|peores|partidos|fichajes|datos|claves|jugadores|equipos) | (uno por uno|mapa de|todos los|todas las|estos son|estos han sido|en la era de|historia de|en la historia|donde ver|que es|quien es|asi fue|asi es|informe|ranking|estadisticas) /;

/** Un titular urgente cuenta un hecho nuevo; preguntas, listas y repasos nunca lo son. */
export function isUrgentHeadline(title: string): boolean {
  if (/[¿?]/.test(title)) return false;
  const text = norm(title);
  return URGENT.test(text) && !TIMELESS.test(text);
}

/**
 * ¿La nota debe mostrar "Última hora" ahora? Si la marcó una persona, durante
 * 24 horas; si la marcó el ciclo automático, sólo con un titular urgente y 6 horas.
 */
export function showsBreaking(article: { title: string; published_at: string; automated?: boolean }, nowMs = Date.now()): boolean {
  const age = (nowMs - Date.parse(article.published_at)) / 3_600_000;
  if (!Number.isFinite(age)) return false;
  return article.automated ? age <= 6 && isUrgentHeadline(article.title) : age <= 24;
}

export function ageHoursOf(iso?: string | null): number | null {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return null;
  return (Date.now() - ts) / 3_600_000;
}
