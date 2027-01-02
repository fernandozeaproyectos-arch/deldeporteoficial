import { NFL_RX, isWomenFootball, nflPhase } from "./editorial-policy";
// Selección automática para Instagram: qué noticias salen primero y por qué.
// Puro (sin red): se usa en el proceso programado y en la vista previa del panel.

export const IG_WINDOW_HOURS = 12;

/** Quita acentos y pasa a minúsculas para comparar nombres. */
export function plain(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

type Group = { label: string; points: number; names: RegExp[] };
const w = (...names: string[]) => names.map((n) => new RegExp(`\\b${n}\\b`));

// Prioridad pedida por la dirección: Real Madrid, Barcelona, Chivas y América arriba del todo.
export const POPULARITY: Group[] = [
  {
    label: "Equipo prioritario",
    points: 10,
    names: [
      ...w("real madrid", "madridist[ae]s?", "merengues?", "bernabeu", "valdebebas"),
      ...w("barcelona", "barca", "fc barcelona", "azulgranas?", "blaugranas?", "culers?"),
      ...w("chivas", "guadalajara", "rebanos? sagrados?"),
      /(?<!copa |sud|centro|norte|latino)\bamerica\b(?! latina)/,
      ...w("aguilas del america", "americanistas?"),
    ],
  },
  {
    // Balón de Oro 2026, top 20 (gala del 26 de octubre de 2026).
    label: "Top 20 Balón de Oro",
    points: 7,
    names: w(
      "kane",
      "mbappe",
      "lamine yamal",
      "yamal",
      "rodri",
      "messi",
      "kvaratskhelia",
      "kvara",
      "dembele",
      "haaland",
      "olise",
      "fabian ruiz",
      "bellingham",
      "cubarsi",
      "hakimi",
      "vitinha",
      "declan rice",
      "ferran torres",
      "vinicius",
      "vini jr",
      "cucurella",
      "joao neves",
      "pacho",
      "gabriel magalhaes",
    ),
  },
  {
    label: "Figura mundial",
    points: 6,
    names: w(
      "cristiano ronaldo",
      "cristiano",
      "cr7",
      "neymar",
      "raphinha",
      "pedri",
      "salah",
      "lewandowski",
      "lautaro",
      "mourinho",
      "ancelotti",
      "xabi alonso",
      "flick",
      "guardiola",
      "endrick",
      "arda guler",
      "valverde",
      "courtois",
      "de jong",
      "gavi",
    ),
  },
  {
    label: "México",
    points: 6,
    names: w(
      "seleccion mexicana",
      "el tri",
      "tri",
      "liga mx",
      "cruz azul",
      "pumas",
      "tigres",
      "rayados",
      "monterrey",
      "clasico nacional",
      "clasico joven",
      "toluca",
      "leon",
      "pachuca",
      "santos laguna",
      "atlas",
      "tijuana",
      "xolos",
      "necaxa",
      "puebla",
      "mazatlan",
      "juarez",
      "queretaro",
      "san luis",
      "santiago gimenez",
      "raul jimenez",
      "edson alvarez",
      "memo ochoa",
      "chucky lozano",
    ),
  },
  {
    // Top 20 del coeficiente de clubes de la UEFA (aproximado: las fuentes difieren en el orden).
    label: "Top 20 clubes de Europa",
    points: 4,
    names: w(
      "bayern",
      "manchester city",
      "man city",
      "liverpool",
      "psg",
      "paris saint germain",
      "inter de milan",
      "inter milan",
      "arsenal",
      "chelsea",
      "borussia dortmund",
      "dortmund",
      "atletico de madrid",
      "atletico",
      "leverkusen",
      "bayer leverkusen",
      "manchester united",
      "benfica",
      "roma",
      "atalanta",
      "porto",
      "milan",
      "juventus",
      "sporting",
      "villarreal",
      "napoli",
      "aston villa",
      "tottenham",
    ),
  },
  {
    // Las cinco grandes ligas de Europa: cualquier club de LaLiga, Premier, Serie A, Bundesliga o Ligue 1.
    label: "Cinco grandes ligas",
    points: 5,
    names: w(
      "laliga",
      "la liga",
      "liga espanola",
      "premier league",
      "serie a",
      "calcio",
      "bundesliga",
      "ligue 1",
      "sevilla",
      "betis",
      "real sociedad",
      "athletic",
      "athletic club",
      "valencia",
      "girona",
      "osasuna",
      "celta",
      "mallorca",
      "rayo vallecano",
      "getafe",
      "espanyol",
      "alaves",
      "newcastle",
      "west ham",
      "brighton",
      "everton",
      "nottingham forest",
      "fulham",
      "brentford",
      "crystal palace",
      "wolves",
      "bournemouth",
      "lazio",
      "fiorentina",
      "bologna",
      "torino",
      "genoa",
      "leipzig",
      "stuttgart",
      "eintracht",
      "frankfurt",
      "wolfsburg",
      "gladbach",
      "monaco",
      "marsella",
      "marseille",
      "lyon",
      "lille",
      "niza",
      "lens",
    ),
  },
  {
    label: "Gran competición",
    points: 4,
    names: w(
      "champions",
      "champions league",
      "clasico",
      "mundial",
      "copa del mundo",
      "balon de oro",
      "la final",
      "gran final",
      "semifinal",
      "semifinales",
      "supercopa",
      "liguilla",
      "concachampions",
    ),
  },
];

export const RUMOR_RX =
  /\b(rumor(?:es)?|se rumorea|suena para|estar[ií]a interesado|podr[ií]a fichar|podr[ií]a llegar|no confirmad[oa]|sin confirmar|presuntamente|al parecer|trascendi[oó]|especulaci[oó]n)\b/i;

export type IgCandidate = {
  id: string;
  slug: string;
  title: string;
  excerpt?: string | null;
  article_type?: string | null;
  source?: string | null;
  is_original?: boolean | null;
  content_origin?: string | null;
  published_at: string;
};

export type IgScore = {
  score: number;
  reasons: string[];
  rumor: boolean;
  /** Motivo por el que no puede salir, o null si es elegible. */
  blocked: string | null;
};

/** Medio original de una nota importada ("Marca · verificado" → "Marca"). */
export function sourceName(source: string | null | undefined) {
  return String(source ?? "")
    .split("·")[0]!
    .trim()
    .slice(0, 40);
}

/** Otros deportes que comparten nombre con los clubes de fútbol (Barça o Madrid de baloncesto). */
export const OTHER_SPORT_RX =
  /\b(nba|baloncesto|basquet|basket|euroliga|euroleague|acb|liga endesa|balonmano|handball|futsal|futbol sala|hockey|voleibol)\b/;

/**
 * Texto para buscar prioridades: quita los usos de «Barcelona» como ciudad
 * (el Espanyol es «de Barcelona») para que no cuenten como el Barça.
 */
export function priorityText(text: string) {
  return plain(text)
    .replace(/\b(rcd )?espanyol de barcelona\b/g, "espanyol")
    .replace(/\b(en|desde|hacia|ciudad de|area de|puerto de) barcelona\b/g, " ");
}

/** La nota es de alguna prioridad: fútbol de los grupos marcados, o la NFL en su recta final. */
export function isPriority(text: string, now = Date.now()) {
  const p = priorityText(text);
  if (nflPhase(now).phase !== "fuera" && NFL_RX.test(p)) return true;
  if (OTHER_SPORT_RX.test(p)) return false;
  return POPULARITY.some((g) => g.names.some((rx) => rx.test(p)));
}

/**
 * Notas de servicio para la web (horarios, dónde ver, alineaciones, previas, minuto a minuto…):
 * sirven al lector de la web pero no son para redes. En redes ya salen las piezas de Analytics.
 */
export const SERVICE_RX =
  /\b(donde ver|a que hora|horario|horarios|como ver|por donde ver|que canal|canal de tv|tv y streaming|en vivo|en directo|minuto a minuto|alineacion(es)? (probable|probables|confirmada|confirmadas)|once (probable|inicial)|previa|convocatoria|convocados|lista de convocados|resumen y goles|goles y resumen|video del gol|tabla de posiciones|como queda la tabla|calendario|quiniela|pronostico|pronosticos|cuotas|historial|curiosidades|lo que (debes|tienes que|hay que) saber|quien es|cuanto gana|cuantos titulos|datos y estadisticas|estadisticas del partido|fecha y hora)\b/;

/** Palabras de noticia grande (última hora de verdad). */
export const BREAKING_RX =
  /\b(ultima hora|urgente|oficial|muere|murio|fallece|fallecio|luto|se retira|anuncia su retiro|destituido|destitucion|despedido|cesado|dimite|dimision|nuevo entrenador|nuevo tecnico|hospitalizado|detenido|escandalo|sancionado|suspendido|bombazo|rompe el record|record historico|campeon|campeones)\b/;

/**
 * Última hora fuera de las prioridades: palabras de noticia grande (o nota marcada como «breaking»)
 * y al menos 3 medios distintos contándola a la vez. Así solo pasan las noticias que de verdad explotan.
 */
export function isBigBreaking(row: Pick<IgCandidate, "title" | "excerpt" | "article_type">, coverage: number) {
  const p = plain(`${row.title ?? ""} ${row.excerpt ?? ""}`);
  return coverage >= 3 && (String(row.article_type ?? "") === "breaking" || BREAKING_RX.test(p));
}

export function scoreForInstagram(row: IgCandidate, now = Date.now(), coverage = 1): IgScore {
  const text = `${row.title ?? ""} ${row.excerpt ?? ""}`;
  const p = priorityText(text);
  const otherSport = OTHER_SPORT_RX.test(p);
  const type = String(row.article_type ?? "");
  const reasons: string[] = [];
  let score = 0;

  for (const g of otherSport ? [] : POPULARITY) {
    if (g.names.some((rx) => rx.test(p))) {
      score += g.points;
      reasons.push(`${g.label} +${g.points}`);
    }
  }
  // Recta final de la NFL (diciembre–Super Bowl): prioridad #2. Suma menos que cualquier grupo de fútbol
  // (el menor da +4) y más que F1, NBA, tenis y demás deportes (0): nunca por encima del fútbol.
  if (nflPhase(now).phase !== "fuera" && NFL_RX.test(p)) ((score += 3), reasons.push("NFL recta final +3"));
  // El femenil es complemento, no prioridad: no compite con los temas principales.
  if (isWomenFootball(text)) ((score -= 12), reasons.push("Fútbol femenil −12"));
  if (/\b\d{1,2}\s*[-–]\s*\d{1,2}\b/.test(p)) ((score += 4), reasons.push("Marcador +4"));
  if (/(gano|vencio|derroto|campeon|clasifico|record|goleada|remontada)/.test(p))
    ((score += 3), reasons.push("Victoria o título +3"));
  if (/(fichaje|firmo|renovo|traspaso|es nuevo jugador|oficial|se va|despedida|lesion)/.test(p))
    ((score += 3), reasons.push("Fichaje, lesión u oficial +3"));
  if (type === "breaking" || type === "resultado") ((score += 3), reasons.push("Última hora +3"));
  if (row.content_origin === "correspondent")
    ((score += 4), reasons.push("Exclusiva de corresponsal +4"));
  if (type === "opinion" || type === "columna") ((score -= 6), reasons.push("Opinión −6"));

  const hours = (now - Date.parse(row.published_at)) / 3600_000;
  const age = Math.floor(Math.max(0, hours) / 2);
  if (age) ((score -= age), reasons.push(`Antigüedad −${age}`));

  const rumor = RUMOR_RX.test(text);
  const original = !!row.is_original;
  const verified = /(^|·\s*)(verificado|fuente unica)\b/i.test(String(row.source ?? ""));
  const priority = isPriority(text, now);
  const breaking = isBigBreaking(row, coverage);
  if (breaking && !priority) ((score += 6), reasons.push(`Última hora en ${coverage} medios +6`));
  const titleP = plain(String(row.title ?? ""));
  let blocked: string | null = null;
  if (!priority && !breaking && row.content_origin !== "correspondent")
    blocked = "Fuera de las prioridades (ni equipo, figura, liga top, México ni NFL) y no es última hora grande";
  else if (SERVICE_RX.test(titleP) && !breaking && row.content_origin !== "correspondent")
    blocked = "Información de servicio para la web (horarios, dónde ver, previas…): no va a redes";
  else if (hours > IG_WINDOW_HOURS) blocked = `Publicada hace más de ${IG_WINDOW_HOURS} h`;
  else if (type === "opinion" || type === "columna") blocked = "Es opinión";
  else if (!original && !verified) blocked = "Importada sin verificar";
  else if (rumor && !sourceName(row.source)) blocked = "Rumor sin medio que lo firme";
  else if (rumor && score < 10) blocked = "Rumor de poco interés";
  return { score, reasons, rumor, blocked };
}

/**
 * Orden para Instagram. En la recta final de la NFL: primero el fútbol de los grupos prioritarios,
 * después la NFL y luego el resto; dentro de cada nivel manda la puntuación. Fuera de esas fechas, solo la puntuación.
 */
export function igTier(row: Pick<IgCandidate, "title" | "excerpt">, now = Date.now()): number {
  if (nflPhase(now).phase === "fuera") return 0;
  const p = priorityText(`${row.title ?? ""} ${row.excerpt ?? ""}`);
  if (OTHER_SPORT_RX.test(p) && !NFL_RX.test(p)) return 0;
  if (NFL_RX.test(p) && !POPULARITY.slice(0, 4).some((g) => g.names.some((rx) => rx.test(p)))) return 1;
  return POPULARITY.some((g) => g.names.some((rx) => rx.test(p))) ? 2 : 0;
}

/** Dos titulares hablan de lo mismo (para no publicar la misma noticia dos veces). */
export function sameStory(a: string, b: string) {
  const words = (t: string) =>
    new Set(
      plain(t)
        .replace(/[^a-z0-9 ]/g, " ")
        .split(/\s+/)
        .filter((x) => x.length > 3),
    );
  const x = words(a);
  const y = words(b);
  if (x.size < 3 || y.size < 3) return false;
  let hits = 0;
  for (const t of x) if (y.has(t)) hits += 1;
  return hits / Math.min(x.size, y.size) >= 0.6;
}

/** Etiqueta para rumores: se publica atribuido, nunca como hecho. */
export function rumorLabel(caption: string, source: string | null | undefined) {
  const name = sourceName(source);
  return name ? `🗣️ Según ${name}:\n${caption}` : caption;
}
