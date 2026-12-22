/**
 * Última comprobación antes de guardar una nota como fútbol. Varias fuentes
 * generales (Olé, Mundo Deportivo, El País, Récord) declaran fútbol por defecto,
 * y «selección», «mundial» o «Barcelona» también valen para otros deportes. Sin
 * una prueba clara de fútbol, la nota va a Más deportes.
 */
const strip = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const PATHS: [RegExp, string][] = [
  [/\/(?:nba|baloncesto\/nba)(?:\/|$)/, "nba"],
  [/\/nfl(?:\/|$)/, "nfl"],
  [/\/(?:tenis|tennis)(?:\/|$)/, "tenis"],
  [/\/(?:formula-?1|f1)(?:\/|$)/, "formula-1"],
  [/\/(?:motogp|motociclismo)(?:\/|$)/, "motogp"],
  [
    /\/(?:basquet(?:bol)?|baloncesto|balonmano|voley|voleibol|rugby|hockey[\w-]*|futbol-sala|futsal|padel|golf|boxeo|ufc|mma|beisbol|mlb|ciclismo|atletismo|natacion|automovilismo|motor|turf|polo|running|juegos-olimpicos|deportes-amateurs|handball|esports|lucha-libre|wwe)(?:\/|$)/,
    "otros-deportes",
  ],
];

/** Sections that only publish football. */
const FOOTBALL_PATH =
  /\/(?:futbol(?:-[\w-]+)?|football|soccer|champions(?:-league)?|libertadores|sudamericana|liga-mx|laliga|mls|seleccion(?:-(?:espanola|mexicana|argentina))?|copa-(?:argentina|del-rey))(?:\/|$)|^ole\.com\.ar\/(?:tactica|river-plate|boca-juniors|racing|independiente(?:-rivadavia)?|san-lorenzo|rosario-central|newells[\w-]*|estudiantes[\w-]*|gimnasia[\w-]*|velez[\w-]*|huracan|lanus|banfield|talleres[\w-]*|belgrano|instituto|godoy-cruz|atletico-tucuman|sarmiento[\w-]*|central-cordoba[\w-]*|union|colon|argentinos[\w-]*|platense|tigre|defensa[\w-]*|aldosivi|barracas[\w-]*|san-martin[\w-]*|deportivo-riestra)\/|^(?:clubamerica|chivasdecorazon)\.com\.mx\/|^ligamx\.net\//;

const SPORTS: [RegExp, string][] = [
  [/\b(?:nba|lakers|celtics|knicks|golden state warriors|lebron james|stephen curry|wembanyama)\b/, "nba"],
  [/\b(?:nfl|super bowl|quarterback|touchdown|mahomes)\b/, "nfl"],
  [/\b(?:tenis|tenista\w*|atp|wta|wimbledon|roland garros|copa davis|alcaraz|sinner|djokovic|zverev)\b/, "tenis"],
  [/\b(?:formula 1|f1|verstappen|checo perez|colapinto|lando norris|piastri|leclerc)\b/, "formula-1"],
  [/\b(?:motogp|moto ?gp|bagnaia)\b/, "motogp"],
  [
    /\b(?:balonmano|handball|waterpolo|rugby|pumas 7s|regatas?|natacion|nadador\w*|voleibol|voley|aclav|basquet\w*|baloncesto|euroliga|acb|mlb|beisbol|padel|squash|(?:mundial|torneo|campeonato) de dardos|judo|judoca|taekwondo|karate|boxeo|boxeador\w*|ufc|mma|ciclis\w+|atletismo|media maraton|esgrima|gimnasta\w*|wwe|nxt|survivor series|hockey|golf|golfista\w*|triatlon|automovilismo|turismo carretera|rally|dakar|raid|ajedrez|esports|futbol sala|futsal|las guerreras|snowboard|esqui|patinaje|halterofilia|remo|piraguismo|surf|juegos olimpicos|grandes ligas(?! (?:de europa|europeas))|lanzador|jonron\w*|lucha libre|nhl|darts|regata|corvette|imsa)\b/,
    "otros-deportes",
  ],
];

const FOOTBALL =
  /\b(?:futbol\w*|laliga|liga mx|premier league|bundesliga|calcio|ligue 1|mls|libertadores|sudamericana|eurocopa|ballon d'?or|balon de oro|fifa|uefa|conmebol|concacaf|delantero\w*|centrodelantero|mediocampista\w*|centrocampista\w*|volante|lateral (?:derecho|izquierdo)|arquero|guardameta|penalti|penales|fuera de juego|offside|gol|goles|goleada\w*|golear|exfutbolista\w*|liga femenil|director tecnico|banquillo|apertura 20\d\d|clausura 20\d\d|liguilla|chivas|cruz azul|tigres|rayados|pachuca|toluca|club america|champions league|serie a|sevilla|hat-?trick|golazo|goleador\w*|messi|cristiano ronaldo|mbappe|vinicius|lamine yamal|haaland|bellingham|mourinho|guardiola|ancelotti|simeone|scaloni|gallardo|riquelme|florentino perez|laporta)\b/g;

const FOOTBALL_HEAD = new RegExp(FOOTBALL.source);

export interface SportStory {
  title?: string | null;
  excerpt?: string | null;
  content?: string | null;
  source_url?: string | null;
}

/** Category of a story that was about to be filed as football. */
export function confirmFootball(story: SportStory): string {
  let path = "";
  try {
    const url = new URL(story.source_url ?? "");
    path = url.hostname.replace(/^www\./, "") + url.pathname.toLowerCase();
  } catch {
    // No usable source URL.
  }
  // Stories written or uploaded by the newsroom keep the section a person chose.
  if (!path) return "futbol";
  const title = strip(story.title ?? "");
  const excerpt = strip(story.excerpt ?? "");
  const body = strip((story.content ?? "").slice(0, 1600));

  for (const [pattern, category] of PATHS) if (pattern.test(path)) return category;
  for (const [pattern, category] of SPORTS) if (pattern.test(title) && !/\bfutbol(?! sala)\b/.test(title)) return category;
  if (FOOTBALL_PATH.test(path)) return "futbol";
  // «Más deporte» sections only count as football when the headline says so.
  if (/\/(?:masdeporte|polideportivo|poli|otros-deportes|paralimpicos)(?:\/|$)/.test(path) && !/\bfutbol\b/.test(title)) return "otros-deportes";

  const football = new Set(`${title} ${excerpt} ${body}`.match(FOOTBALL) ?? []).size;
  const rival = SPORTS.map(([pattern, category]) => ({
    category,
    hits: `${excerpt} ${body}`.match(new RegExp(pattern.source, "g"))?.length ?? 0,
  })).sort((a, b) => b.hits - a.hits)[0]!;
  if (rival.hits > football) return rival.category;
  if (football >= 2 || FOOTBALL_HEAD.test(`${title} ${excerpt}`)) return "futbol";
  return "otros-deportes";
}
