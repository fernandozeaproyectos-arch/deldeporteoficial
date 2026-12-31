import { confirmFootball } from "./sport-category";

/**
 * Country or competition label of a football story. Stories do not store it, so it is derived from
 * the headline, the summary and the section of the source URL. Football with no clear country or
 * competition in the list is «Internacional»; stories of other sports have no label.
 */
type Region = { slug: string; name: string; image: string | null; group: "competicion" | "pais" };
const flag = (code: string) => `https://a.espncdn.com/combiner/i?img=/i/teamlogos/countries/500/${code}.png&w=40&h=40`;
const comp = (id: number) => `https://a.espncdn.com/combiner/i?img=/i/leaguelogos/soccer/500/${id}.png&w=40&h=40`;

export const FOOTBALL_REGIONS = [
  { slug: "champions", name: "Champions", image: comp(2), group: "competicion" },
  { slug: "uefa", name: "UEFA", image: null, group: "competicion" },
  { slug: "libertadores", name: "Libertadores", image: comp(58), group: "competicion" },
  { slug: "sudamericana", name: "Sudamericana", image: comp(1208), group: "competicion" },
  { slug: "mundial", name: "Mundial", image: comp(4), group: "competicion" },
  { slug: "amistoso", name: "Amistoso", image: null, group: "competicion" },
  { slug: "mexico", name: "México", image: flag("mex"), group: "pais" },
  { slug: "espana", name: "España", image: flag("esp"), group: "pais" },
  { slug: "inglaterra", name: "Inglaterra", image: flag("eng"), group: "pais" },
  { slug: "italia", name: "Italia", image: flag("ita"), group: "pais" },
  { slug: "alemania", name: "Alemania", image: flag("ger"), group: "pais" },
  { slug: "francia", name: "Francia", image: flag("fra"), group: "pais" },
  { slug: "argentina", name: "Argentina", image: flag("arg"), group: "pais" },
  { slug: "brasil", name: "Brasil", image: flag("bra"), group: "pais" },
  { slug: "estados-unidos", name: "Estados Unidos", image: flag("usa"), group: "pais" },
  { slug: "arabia-saudita", name: "Arabia Saudita", image: flag("ksa"), group: "pais" },
  { slug: "internacional", name: "Internacional", image: null, group: "pais" },
] as const satisfies readonly Region[];
export type FootballRegion = (typeof FOOTBALL_REGIONS)[number]["slug"];
const BY_SLUG = new Map<string, Region>(FOOTBALL_REGIONS.map((r) => [r.slug, r]));
export const footballRegion = (slug: unknown): Region | null =>
  typeof slug === "string" ? (BY_SLUG.get(slug) ?? null) : null;

const strip = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[’‘`]/g, "'");
/** Names are matched with their capitals: «Boca» is a club, «boca» is not. */
const words = (list: string) => new RegExp(`(?<![\\p{L}\\d])(?:${list})(?![\\p{L}\\d])`, "gu");

/** Phrases that would otherwise be read as a club or a country. Consumed first, without scoring. */
const NOISE = words(
  "(?:AFC )?Champions League (?:de la )?(?:AFC|Asiatica|de Asia|de la Concacaf)|AFC Champions(?: League)?|(?:Champions League|Liga de Campeones) (?:de )?[Ee]lite|Marcos Rojo|Enner Valencia|America Latina|America del Sur|Sudamerica|Embajador(?:a)? de [A-Z]\\w+|Santiago de Compostela|Ciudad de Mexico|Trofeo de Campeones de Espana|Espana 2030|San Lorenzo de El Escorial|Boca Raton|Monterrey Bay|[Ee]x ?[Rr]iver|[Ee]x ?[Bb]oca|[Ee]x Racing",
);
const COMPETITIONS: [FootballRegion | "otro", RegExp][] = [
  ["otro", words("(?:Copa )?Intercontinental(?: de la FIFA)?|Copa America|Copa Oro|Concachampions|(?:Copa de Campeones|Nations League|Liga de Naciones)(?: de)?(?: la)? (?:Concacaf|CONCACAF)|(?:Concacaf|CONCACAF)(?: Nations League)?")],
  ["amistoso", /(?<!\p{L})(?:(?:[Pp]artidos?|[Dd]uelos?|[Ee]ncuentros?|[Jj]uegos?|[Cc]hoques?) (?:[\p{L}]+ )?)?[Aa]mistosos?(?!\p{L})/gu],
  ["champions", words("(?:Women's )?Champions(?: League)?|Liga de Campeones(?: de la UEFA)?|CHAMPIONS(?: LEAGUE)?")],
  ["uefa", words("Europa League|Conference League|Liga Europa|Eurocopa|EUROCOPA|Nations League|Liga de Naciones de la UEFA|Supercopa de Europa|Supercopa de la UEFA|Europeo (?:[Ss]ub|[Ff]emenino de futbol)|UEFA")],
  ["libertadores", words("(?:Copa |CONMEBOL )*Libertadores|LIBERTADORES")],
  ["sudamericana", words("(?:Copa )?Sudamericana")],
  ["mundial", words("Mundial(?:es)?(?: de [Cc]lubes| de [Ff]utbol|[- ]20\\d\\d| [Ss]ub ?-?\\d\\d)?|Copa del Mundo|Copa Mundial")],
];
const COUNTRIES: [FootballRegion, RegExp][] = [
  ["mexico", words("Liga ?MX(?: Femenil)?|LigaMX|LIGA MX|Liguilla|Liga (?:de )?Expansion|[Ff]utbol mexicano|FMF|Selecci[o]n [Mm]exicana|[Ee]l Tri(?: [Ff]emenil)?|Chivas|CHIVAS|Rebano Sagrado|Club America|Aguilas del America|Ame[Ii]rica [Ff]emenil|(?:el|al|del|El) America(?! (?:de Cali|Mineiro))|Cruz Azul|CRUZ AZUL|La Maquina|Pumas(?: UNAM)?|Tigres|TIGRES|Rayad[oa]s|Monterrey|Toluca|Pachuca|Tuzos|Santos Laguna|Atlas|Club Leon|Leon FC|Puebla|Necaxa|Queretaro|Gallos Blancos|Xolos|Tijuana|Mazatlan|Atletico (?:de )?San Luis|Bravos de Juarez|FC Juarez|Atlante|Guadalajara|Estadio Azteca|[Tt]orneo mexicano|Mexico")],
  ["argentina", words("Boca Juniors|Boca|Xeneize|River Plate|River|Millonario|Racing Club|Racing(?! (?:de )?(?:Santander|Ferrol))(?![\\s\\S]*(?:Sardinero|Santander|Cantabri))(?<!(?:Sardinero|Santander|Cantabri)[\\s\\S]*)|La Academia|Independiente(?: Rivadavia)?(?! (?:Santa Fe|Medellin|del Valle))|Rojo|San Lorenzo|Ciclon|Rosario Central|Newell'?s(?: Old Boys)?|Estudiantes(?: de La Plata)?|Pincha|Gimnasia(?: de La Plata)?|Velez(?: Sarsfield)?|Huracan|Lanus|Banfield|Talleres|Belgrano|Instituto|Godoy Cruz|Platense|Tigre|Defensa y Justicia|Argentinos Juniors|Barracas Central|Deportivo Riestra|Riestra|Sarmiento|Aldosivi|Atletico Tucuman|Central Cordoba|Union de Santa Fe|Colon|Chacarita|Ferro|Quilmes|Almirante Brown|San Martin de (?:San Juan|Tucuman)|Berazategui|Torneo (?:Clausura|Apertura) 20\\d\\d|Copa Argentina|Trofeo de Campeones|Liga Profesional|Primera Nacional|Reducido|AFA|Scaloneta|[Ss]eleccion [Aa]rgentina|[Ff]utbol argentino|Argentina")],
  ["espana", words("LaLiga|La Liga(?! MX| BetPlay| Profesional)|LALIGA|[Ss]uperliga [Ee]spanola|Florentino Perez|Valdebebas|(?:Raul )?Asencio|ASENCIO|Endrick|ENDRICK|Vinicius|VINICIUS|Mbappe|MBAPPE|Cubarsi|Lamine Yamal|Laporta|Copa del Rey|Supercopa de Espana|RFEF|Liga F|[Rr]eal Madrid(?: Castilla)?|REAL MADRID|el Madrid|El Madrid|del Madrid|al Madrid|Merengue|FC Barcelona|Barcelona|Barca|BARCA|Blaugrana|Camp Nou|Bernabeu|Atletico de Madrid|Atletico Madrid|El Atletico|el Atletico|Atleti|Colchonero|Athletic(?: Club| de Bilbao| Bilbao)?|San Mames|Real Sociedad|Sevilla|Real Betis|Betis|Valencia|Mestalla|Villarreal|Celta(?: de Vigo)?|Espanyol|Osasuna|Alaves|Getafe|Girona|Mallorca|Rayo Vallecano|Levante|Elche|Oviedo|Malaga|Racing de Santander|(?:El )?Sardinero|Racing(?=[\\s\\S]*(?:Sardinero|Santander|Cantabri))|(?<=(?:Sardinero|Santander|Cantabri)[\\s\\S]*)Racing|Deportivo de La Coruna|La Coruna|Depor|Riazor|Las Palmas|Granada|Cadiz|Zaragoza|Sporting de Gijon|Leganes|Pichichi|La Roja|[Ss]eleccion [Ee]spanola|[Ff]utbol espanol|Espana")],
  ["inglaterra", words("Premier League|Premier|FA Cup|Carabao(?: Cup)?|EFL|Championship|Manchester (?:City|United)|Man(?:chester)? City|Man United|(?<!Atlanta |Minnesota |D\\.C\\. )United|Old Trafford|Liverpool|Anfield|Arsenal(?! de Sarandi)|Chelsea|Tottenham(?: Hotspur)?|Spurs|Newcastle|Aston Villa|Everton|West Ham|Brighton|Crystal Palace|Fulham|Brentford|Bournemouth|Nottingham Forest|Leeds|Wolves|Wolverhampton|Leicester|Southampton|Sunderland|Burnley|Ipswich|Wembley|Inglaterra")],
  ["italia", words("Serie A|Calcio|Coppa Italia|Copa Italia|Juventus|Juve|Inter de Milan|Inter Milan|Inter(?! (?:de )?(?:Miami|Porto Alegre))|AC Milan|Milan|Napoli|Napoles|Roma|Lazio|Atalanta|Fiorentina|Bologna|Bolonia|Torino|Udinese|Genoa|Cagliari|Parma|Como 1907|el Como|Lecce|Verona|Azzurra|Italia")],
  ["alemania", words("Bundesliga|DFB(?:-Pokal)?|Copa de Alemania|Bayern(?: (?:de )?Mun(?:ich|chen))?|Munich|Borussia (?:Dortmund|Monchengladbach)|Dortmund|Bayer(?: 04)? Leverkusen|Leverkusen|RB Leipzig|Leipzig|Stuttgart|Eintracht(?: Frankfurt)?|Werder Bremen|Wolfsburg?o?|Schalke(?: 04)?|Hamburgo|Union Berlin|Hoffenheim|Friburgo|Alemania")],
  ["francia", words("Ligue 1|Copa de Francia|Paris Saint[- ]Germain|PSG|Olympique (?:de )?(?:Marsella|Marseille|Lyon|Lyonnais)|Marsella|Lyon|Monaco|Lille|Niza|Rennes|Lens|Estrasburgo|Nantes|Les Bleus|Francia")],
  ["brasil", words("Brasileirao|Brasileirao Serie A|Copa do Brasil|Copa de Brasil|Palmeiras|Flamengo|Corinthians|Sao Paulo|Fluminense|Botafogo|Vasco da Gama|Gremio|Inter de Porto Alegre|Internacional de Porto Alegre|Cruzeiro|Atletico Mineiro|Santos|el Bahia|el Fortaleza|Chapecoense|Neymar|Canarinha|Verdeamarela|Brasil")],
  ["estados-unidos", words("MLS(?: Cup)?|Major League Soccer|Inter (?:de )?Miami|Miami|LA Galaxy|LAFC|Los Angeles FC|Atlanta United|New York City FC|Red Bull New York|Seattle Sounders|Leagues Cup|NWSL|USMNT|Estados Unidos")],
  ["arabia-saudita", words("Saudi Pro League|Roshn Saudi League|Liga (?:de )?Arabia(?: Saudit?a| Saudi)?|Liga (?:[Ss]audi|[Aa]rabe)|[Ff]utbol (?:[Ss]audi|[Aa]rabe)|Arabia Saudi(?:ta)?|Al[- ]?(?:Nassr|Hilal|Ittihad|Ahli|Qadsiah|Qadisiyah|Qadsia|Shabab|Ettifaq|Taawoun|Fateh|Khaleej|Fayha)")],
];
/** Stars whose stories interest readers of a league. Weaker than any club or country, so «Selección Mexicana» still wins. */
const STARS: [FootballRegion, RegExp][] = [["arabia-saudita", words("Cristiano Ronaldo|CR7|(?:Julian )?(?<!Luis )Quinones")]];
/** Read one by one, so that two of them mentioned in passing do not outweigh the country of the story. */
const UNLABELLED: [string, RegExp][] = [
  ["otro-colombia", words("Liga BetPlay|BetPlay|Atletico Nacional|Millonarios|America de Cali|Deportivo Cali|Junior de Barranquilla|Independiente Santa Fe|Independiente Medellin|Once Caldas|Deportes Tolima|[Ss]eleccion Colombia|Colombia")],
  ["otro-uruguay", words("Penarol|Aurinegro|Nacional de (?:Montevideo|Uruguay)|Danubio|Defensor Sporting|[Ff]utbol uruguayo|[Ss]eleccion uruguaya|Uruguay")],
  ["otro-portugal", words("Primeira Liga|Liga (?:de )?Portugal|Benfica|FC Porto|el Porto|El Porto|Sporting (?:de )?(?:Lisboa|CP)|Braga|Portugal|Federacion [Pp]ortuguesa|[Ss]eleccion (?:lusa|portuguesa)|[Ss]eleccionado portugues")],
];
/** Countries without a label of their own: they can win, and then the story carries no label. */
const OTHER = words(
  "Peru|Alianza Lima|Universitario|Sporting Cristal|Chile|Colo[- ]Colo|Ecuador|Emelec|Barcelona (?:SC|de Guayaquil)|Liga de Quito|Paraguay|Olimpia|Cerro Porteno|Bolivia|The Strongest|Venezuela|Costa Rica|Alajuelense|Saprissa|Guatemala|Honduras|El Salvador|Panama|Turquia|Galatasaray|Fenerbahce|Besiktas|Qatar|Emiratos|Japon|China|Escocia|Celtic|Rangers|Holanda|Paises Bajos|Eredivisie|Ajax|PSV|Feyenoord|Belgica|Grecia|Olympiac?os|Senegal|Marruecos|Copa Africa|Rusia|Ucrania|Croacia|Serbia|Polonia|Suiza|Austria",
);

const AMERICAS = /Haiti|Mexico|Estados Unidos|Canada|Honduras|Panama|Jamaica|Costa Rica|Guatemala|El Salvador|Concacaf/i;
const MATCH = /\b(?:vs|venci\w*|gan[oa]\w*|derrot\w*|empat\w*|triunf\w*|victoria|gole\w*|cay[oe]\w*|perdi\w*|enfrent\w*|jugara\w*)\b/i;

const OTHER_SPORT =
  /\b(?:balonmano|handball|waterpolo|rugby|regatas?|vela|natacion|nadador\w*|plusmarquist\w*|braza|voleibol|voley|aclav|basquet\w*|baloncesto|euroliga|acb|nba|nfl|mlb|beisbol|tenis|padel|squash|dardos|judo|judoca|taekwondo|karate|boxeo|boxeador\w*|ufc|ciclis\w+|atletismo|maraton|esgrima|gimnasta\w*|wwe|nxt|survivor series|hockey|patinaje|golf|ajedrez|piragüismo|piraguismo|remo olimpico|triatlon|esqui|snowboard|formula 1|motogp|raid|flow fest|ocesa|guerreras|hispanos|pumas 7s)\b/i;
/** Mixed sections also carry some football; the rest never do. */
const MIXED_PATH = /\/(?:polideportivo|masdeporte)(?:\/|$)/;
const OTHER_SPORT_PATH = /\/(?:rugby|voley|basquet|baloncesto|balonmano|tenis|padel|hockey[\w-]*|boxeo|automovilismo|juegos-olimpicos|deportes-amateurs|running|golf|atletismo|ciclismo|motor|nba|nfl|handball)(?:\/|$)/;

/** Sections of the outlets the newsroom follows. Whole-site hosts weigh less than explicit sections. */
const SECTIONS: [RegExp, FootballRegion, number][] = [
  [/\/(?:champions(?:-league)?|liga-de-campeones)(?:\/|$)/, "champions", 5],
  [/\/(?:europa-league|conference-league|eurocopa|nations-league)(?:\/|$)/, "uefa", 5],
  [/\/(?:copa-)?libertadores(?:\/|$)/, "libertadores", 5],
  [/\/(?:copa-)?sudamericana(?:\/|$)/, "sudamericana", 5],
  [/\/(?:mundial(?:-\d+)?|mundial-de-clubes)(?:\/|$)/, "mundial", 5],
  [/\/(?:liga-mx|liga-mx-femenil|seleccion-mexicana)(?:\/|$)/, "mexico", 5],
  [/\/(?:premier-league|inglaterra)(?:\/|$)/, "inglaterra", 4],
  [/\/(?:serie-a|italia|calcio)(?:\/|$)/, "italia", 4],
  [/\/(?:bundesliga|liga-alemana-bundesliga|alemania)(?:\/|$)/, "alemania", 4],
  [/\/(?:ligue-1|francia)(?:\/|$)/, "francia", 4],
  [/\/(?:major-league-soccer|mls)(?:\/|$)/, "estados-unidos", 4],
  [/\/(?:brasileirao|brasil)(?:\/|$)/, "brasil", 4],
  [/\/(?:espana|laliga|la-liga|copa-del-rey|seleccion-espanola)(?:\/|$)/, "espana", 4],
  [/^mundodeportivo\.com\/futbol\/(?:fc-barcelona|real-madrid|atletico-madrid|rcd-espanyol|real-sociedad|betis|rayo-vallecano|athletic-bilbao|sevilla|valencia|villarreal|girona|celta|laliga-hypermotion|femenino)\//, "espana", 4],
  [/^(?:marca\.com|as\.com)\/futbol\/(?:primera|segunda|barcelona|real-madrid|atletico|athletic|betis|sevilla|valencia|villarreal|celta)/, "espana", 4],
  [/^fcbarcelona\.com\//, "espana", 4],
  [/^(?:clubamerica\.com\.mx|chivasdecorazon\.com\.mx)\//, "mexico", 5],
  [/^ole\.com\.ar\/(?:futbol-primera|futbol-ascenso|copa-argentina|seleccion|river-plate|boca-juniors|independiente|racing|san-lorenzo|rosario-central|newells-old-boys|estudiantes|gimnasia[\w-]*|velez|huracan|lanus|banfield|talleres|belgrano|instituto|godoy-cruz|platense|tigre|deportivo-riestra|atletico-tucuman|union|colon|argentinos[\w-]*|defensa-y-justicia|barracas-central|sarmiento|aldosivi)(?:\/|$)/, "argentina", 5],
  [/^(?:record|mediotiempo|posta|excelsior|eluniversal)\.com(?:\.mx)?\//, "mexico", 1.5],
];

type Story = { title?: string | null; excerpt?: string | null; source_url?: string | null };
/** Strongest country or competition of a story, including the countries without a label («otro…»). */
function strongest(article: Story): string | null {
  let path = "";
  try {
    const url = new URL(article.source_url ?? "");
    path = url.hostname.replace(/^www\./, "") + url.pathname.toLowerCase();
  } catch {
    // Stories written by the newsroom have no source URL.
  }
  const title = strip(article.title ?? "");
  const excerpt = strip(article.excerpt ?? "");
  if (OTHER_SPORT.test(title) || OTHER_SPORT_PATH.test(path) || (MIXED_PATH.test(path) && !/futbol(?![- ]sala)/i.test(title))) return null;
  // Daily listings gather matches of several countries.
  if (/^(?:Partidos de hoy|Agenda|Futbol (?:hoy|en vivo))/i.test(title)) return null;

  const score = new Map<string, number>();
  const first = new Map<string, number>();
  const add = (slug: string, points: number, at = 9999) => {
    score.set(slug, (score.get(slug) ?? 0) + points);
    first.set(slug, Math.min(first.get(slug) ?? 9999, at));
  };
  const read = (text: string, country: number, competition: number, offset: number) => {
    let rest = text.replace(NOISE, (m) => " ".repeat(m.length));
    const scan = (slug: string, pattern: RegExp, points: number) => {
      const names = new Set<string>();
      rest = rest.replace(pattern, (m, ...args) => {
        names.add(m);
        first.set(slug, Math.min(first.get(slug) ?? 9999, offset + (args.find((x) => typeof x === "number") as number)));
        return " ".repeat(m.length);
      });
      // A second name of the same country confirms it, but a list of clubs must not run away.
      if (names.size) add(slug, points + Math.min(names.size - 1, 2) * points * 0.25);
    };
    for (const [slug, pattern] of COMPETITIONS) {
      // «Nations League» with teams of the Americas is the Concacaf one.
      if (slug === "uefa" && AMERICAS.test(title) && !/UEFA|Europa/.test(text)) continue;
      // A friendly wins when the story is about the match, not when it is mentioned in passing.
      const friendly = slug === "amistoso" && (offset === 0 || MATCH.test(title));
      scan(slug, pattern, friendly ? 10 : competition);
    }
    scan("otro", OTHER, country);
    for (const [slug, pattern] of COUNTRIES) scan(slug, pattern, country);
    for (const [slug, pattern] of UNLABELLED) scan(slug, pattern, country);
    for (const [slug, pattern] of STARS) scan(slug, pattern, country / 2);
  };
  read(title, 4, 7, 0);
  read(excerpt, 1.5, 2, 5000);
  for (const [pattern, slug, points] of SECTIONS)
    if (pattern.test(path)) {
      add(slug, points);
      break;
    }
  const best = [...score].sort((a, b) => b[1] - a[1] || first.get(a[0])! - first.get(b[0])!)[0];
  return best && best[1] >= 2 ? best[0] : null;
}

export function classifyFootball(article: Story): FootballRegion | null {
  const best = strongest(article);
  return best && !best.startsWith("otro") ? (best as FootballRegion) : null;
}
/** Colombia has statistics in Analytics but no label in the menu. */
export const isColombian = (article: Story) => strongest(article) === "otro-colombia";

/** Label shown to readers: every story confirmed as football gets one. */
export function footballLabel(article: Parameters<typeof classifyFootball>[0]): FootballRegion | null {
  return confirmFootball(article) === "futbol" ? (classifyFootball(article) ?? "internacional") : null;
}
