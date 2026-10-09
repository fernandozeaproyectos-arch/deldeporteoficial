// ─────────────────────────────────────────────────────────────────────────────
// CONTEXTO DEPORTIVO DETERMINISTA (sin IA).
// Una sola fuente de verdad para: temas excluidos, deporte real del texto,
// categoría no soportada y prioridad editorial con contexto. Se usa antes de
// puntuar, formar lotes o reservar una llamada de IA.
// ─────────────────────────────────────────────────────────────────────────────

function norm(text: string): string {
  return ` ${String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()} `;
}

const WOMEN_RX =
  /\b(femenil|femenino|femenina|femeninas|femeninos|women|womens|woman|liga f|ligaf|wsl|nwsl|uwcl|fem)\b/;
const EXPANSION_RX = /\b(liga de expansion|expansion mx)\b/;
const YOUTH_RX =
  /\b(sub ?(15|16|17|18|19|20|21|23)|u ?(17|19|21|23)|fuerzas basicas|juvenil|juveniles|cantera|youth league|academia|primavera)\b/;
const RESERVE_RX =
  /\b(castilla|barca atletic|barcelona atletic|atletic club b|filial|filiales|equipo b|segundo equipo|reservas|b team|athletic b|sevilla atletico|villarreal b|real sociedad b|betis deportivo|tapatio)\b/;
const FRIENDLY_RX = /\b(amistoso|amistosos|partido de preparacion|pretemporada|trofeo joan gamper|gamper)\b/;
const NATIONAL_RX = /\b(seleccion|selecciones|fecha fifa|tri|albiceleste)\b/;

/** Motivo de exclusión temática, o null. Se evalúa ANTES que la prioridad. */
export function excludedTopicReason(text: string): string | null {
  const t = norm(text);
  if (WOMEN_RX.test(t)) return "tema excluido (fútbol femenil)";
  if (EXPANSION_RX.test(t)) return "tema excluido (Liga de Expansión MX)";
  if (YOUTH_RX.test(t)) return "tema excluido (juveniles)";
  if (RESERVE_RX.test(t)) return "tema excluido (filial o equipo B)";
  if (FRIENDLY_RX.test(t) && !NATIONAL_RX.test(t)) return "tema excluido (amistoso de clubes)";
  return null;
}

const BASKET_RX =
  /\b(euroliga|euroleague|eurocup|eurocopa de baloncesto|acb|liga endesa|baloncesto|basquet|basket|basketball|palau blaugrana|anadolu efes|dubai basketball|fenerbahce beko|olympiacos bc|panathinaikos bc|tavares|triple|triples|rebotes)\b/;
const NBA_RX = /\b(nba|lakers|warriors|celtics|knicks|bulls|heat|nuggets|mavericks|spurs|thunder|bucks|76ers|suns|clippers|rockets)\b/;
const FOOTBALL_RX =
  /\b(futbol|gol|goles|liga mx|laliga|champions|premier league|delantero|portero|mediocampista|defensa central|penal|fichaje|estadio|once titular|arquero)\b/;

export type SportContext = "futbol" | "nba" | "baloncesto-internacional" | "otro";

/** Deporte real del texto: un nombre de club nunca decide el deporte. */
export function sportContext(text: string): SportContext {
  const t = norm(text);
  if (NBA_RX.test(t)) return "nba";
  const basket = (t.match(new RegExp(BASKET_RX.source, "g")) ?? []).length;
  const foot = (t.match(new RegExp(FOOTBALL_RX.source, "g")) ?? []).length;
  if (basket > 0 && basket >= foot) return "baloncesto-internacional";
  if (foot > 0) return "futbol";
  return "otro";
}

/**
 * Categoría no soportada: baloncesto internacional (Euroliga, ACB) no es NBA
 * ni fútbol. Devuelve "unsupported_category" o null.
 */
export function unsupportedCategoryReason(text: string): string | null {
  return sportContext(text) === "baloncesto-internacional" ? "unsupported_category" : null;
}

const CLUB_RX =
  /\b(club america|america|americanistas?|aguilas del america|chivas|guadalajara|rebano sagrado|real madrid|madridistas?|merengues?|barcelona|barca|blaugranas?)\b/;
const PLAYER_RX =
  /\b(mbappe|messi|cristiano ronaldo|cristiano|cr7|lamine yamal|yamal|bellingham|haaland|vinicius|vini jr|harry kane|dembele|luis diaz|lucho diaz)\b/;
const CHAMPIONS_RX = /\b(champions league|champions|liga de campeones)\b/;
const CHAMPIONS_CLUBS_RX =
  /\b(real madrid|barcelona|barca|manchester city|bayern|psg|paris saint germain|liverpool|arsenal|inter|atletico de madrid|juventus|chelsea|dortmund|napoli|benfica|porto|milan)\b/;

/** Categorías del menú del sitio: todo candidato de estas secciones es prioritario. */
export const MENU_PRIORITY_CATEGORIES = new Set([
  "futbol",
  "formula-1",
  "nba",
  "tenis",
  "nfl",
  "motogp",
  "historias",
]);

export interface PriorityContextOpts {
  championsFixtures?: string[];
  now?: number;
  /** Categoría declarada del candidato (slug del menú). */
  category?: string;
}

/**
 * Prioridad CON CONTEXTO: cualquier candidato de una categoría del menú
 * (Fútbol, F1, NBA, Tenis, NFL, MotoGP, Historias); primer equipo varonil de
 * fútbol de América, Chivas, Real Madrid o Barcelona; jugadores configurados;
 * Premier League; o Champions League (prioridad MUY ALTA, siempre).
 * Excluidos, filiales, femenil y juveniles nunca son prioritarios.
 */
export function isPriorityContext(text: string, opts: PriorityContextOpts = {}): boolean {
  if (excludedTopicReason(text)) return false;
  const t = norm(text);
  if (opts.category && MENU_PRIORITY_CATEGORIES.has(opts.category)) return true;
  if (CHAMPIONS_RX.test(t)) return true; // Champions League: muy alta prioridad
  if (/\b(premier league|epl|formula 1|formula1|f1|gran premio|nba|tenis|atp|wta|nfl|super bowl|motogp|moto gp|historias del deporte)\b/.test(t))
    return true; // secciones del menú
  const sport = sportContext(text);
  if (sport === "nba" || sport === "baloncesto-internacional") return false;
  if (PLAYER_RX.test(t)) return true;
  if (CLUB_RX.test(t) && sport === "futbol") return true;
  if (CLUB_RX.test(t) && sport === "otro" && !/\b(nfl|f1|formula 1|motogp|tenis|beisbol|voleibol|balonmano|hockey)\b/.test(t))
    return true;
  return false;
}

/**
 * Lote para una llamada. Llamadas 1–6: cualquier candidato válido. Llamadas
 * 7 y 8: SOLO prioritarios; nunca se completa con notas normales.
 */
export function selectBatchForCall<T>(
  candidates: T[],
  opts: { usedToday: number; generalCalls: number; max: number; isPriority: (c: T) => boolean },
): T[] {
  const reserved = opts.usedToday >= opts.generalCalls;
  const pool = reserved ? candidates.filter(opts.isPriority) : candidates;
  return pool.slice(0, opts.max);
}
