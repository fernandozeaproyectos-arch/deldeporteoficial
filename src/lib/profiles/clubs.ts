/**
 * Clubs with a page. `slug` is a published address: do not rename. `name` is the club's name in DelDeporte
 * Analytics, `article` its English Wikipedia article (only the build script uses it), `alias` how people search it.
 `fix` corrects open data known to be wrong or outdated; null hides it.
 */
export type ClubEntry = { slug: string; league: number; name: string; article: string; alias: string[]; fix?: { founded?: number; venue?: string | null; capacity?: number | null; city?: string } };
const club = (slug: string, league: number, name: string, article: string, alias: string[] = [], fix?: ClubEntry["fix"]): ClubEntry => ({ slug, league, name, article, alias, fix });
export const CLUBS = [
  club("real-madrid", 140, "Real Madrid", "Real Madrid CF", ["madrid", "merengues"]),
  club("barcelona", 140, "FC Barcelona", "FC Barcelona", ["barca", "blaugrana", "barsa"], { capacity: null }),
  club("atletico-de-madrid", 140, "Club Atlético de Madrid", "Atlético Madrid", ["atleti", "colchoneros", "atletico madrid"]),
  club("athletic-club", 140, "Athletic Club", "Athletic Bilbao", ["athletic bilbao"], { city: "Bilbao" }),
  club("real-betis", 140, "Real Betis Balompié", "Real Betis", ["betis"]),
  club("real-sociedad", 140, "Real Sociedad de Fútbol", "Real Sociedad", ["la real"]),
  club("sevilla", 140, "Sevilla", "Sevilla FC"),
  club("villarreal", 140, "Villarreal", "Villarreal CF", ["submarino amarillo"]),
  club("valencia", 140, "Valencia", "Valencia CF"),
  club("arsenal", 39, "Arsenal", "Arsenal F.C.", ["gunners"]),
  club("liverpool", 39, "Liverpool", "Liverpool F.C.", ["reds"]),
  club("manchester-city", 39, "Manchester City", "Manchester City F.C.", ["man city", "city"]),
  club("manchester-united", 39, "Manchester United", "Manchester United F.C.", ["man united", "man u"]),
  club("chelsea", 39, "Chelsea", "Chelsea F.C.", ["blues"]),
  club("tottenham", 39, "Tottenham Hotspur", "Tottenham Hotspur F.C.", ["spurs"], { city: "Londres" }),
  club("inter-de-milan", 135, "FC Internazionale Milano", "Inter Milan", ["inter", "internazionale"]),
  club("milan", 135, "AC Milan", "AC Milan", ["rossoneri"]),
  club("juventus", 135, "Juventus", "Juventus FC", ["juve"]),
  club("napoli", 135, "SSC Napoli", "SSC Napoli", ["napoles"], { founded: 1926 }),
  club("roma", 135, "AS Roma", "AS Roma"),
  club("bayern-munich", 78, "FC Bayern München", "FC Bayern Munich", ["bayern"]),
  club("borussia-dortmund", 78, "Borussia Dortmund", "Borussia Dortmund", ["bvb", "dortmund"]),
  club("bayer-leverkusen", 78, "Bayer 04 Leverkusen", "Bayer 04 Leverkusen", ["leverkusen"]),
  club("paris-saint-germain", 61, "Paris Saint-Germain", "Paris Saint-Germain FC", ["psg"]),
  club("olympique-de-marsella", 61, "Olympique de Marseille", "Olympique de Marseille", ["marsella", "om"], { city: "Marsella" }),
  club("america", 262, "CF América", "Club América", ["club america", "aguilas", "las aguilas"], { capacity: null }),
  club("chivas", 262, "Deportivo Guadalajara", "C.D. Guadalajara", ["guadalajara", "rebano sagrado"]),
  club("cruz-azul", 262, "Cruz Azul", "Cruz Azul", ["la maquina"], { capacity: null }),
  club("pumas", 262, "Pumas UNAM", "Club Universidad Nacional", ["pumas unam", "unam"]),
  club("tigres", 262, "UANL Tigres", "Tigres UANL", ["tigres uanl"]),
  club("monterrey", 262, "CF Monterrey", "C.F. Monterrey", ["rayados"]),
  club("toluca", 262, "Deportivo Toluca", "Deportivo Toluca F.C.", ["diablos rojos"]),
  club("inter-miami", 253, "Inter Miami CF", "Inter Miami CF", ["miami"], { venue: null, capacity: null }),
  club("la-galaxy", 253, "Los Angeles Galaxy", "LA Galaxy", ["galaxy"]),
  club("lafc", 253, "Los Angeles FC", "Los Angeles FC", ["los angeles fc"]),
  club("boca-juniors", 128, "Boca Juniors", "Boca Juniors", ["boca", "xeneizes"], { venue: "La Bombonera", capacity: null }),
  club("river-plate", 128, "River Plate", "Club Atlético River Plate", ["river", "millonario"]),
  club("atletico-nacional", 239, "Atlético Nacional", "Atlético Nacional", ["nacional", "verdolagas"]),
  club("millonarios", 239, "Millonarios", "Millonarios F.C.", ["embajadores"]),
];

const byName = new Map(CLUBS.map((c) => [c.name, c.slug]));
/** Address of a club by its Analytics name; null when it has no page yet. */
export const clubPath = (name: string) => (byName.has(name) ? `/clubes/${byName.get(name)}` : null);
export const LINES = [["GK", "Porteros"], ["DF", "Defensas"], ["MF", "Centrocampistas"], ["FW", "Delanteros"]] as const;
export type Line = (typeof LINES)[number][0];
export const LINE_NAME: Record<Line, string> = { GK: "Portero", DF: "Defensa", MF: "Centrocampista", FW: "Delantero" };

const RIVALS: Record<string, string[]> = {
  "real-madrid": ["barcelona", "atletico-de-madrid"], barcelona: ["real-madrid", "atletico-de-madrid"], "atletico-de-madrid": ["real-madrid", "barcelona"],
  "athletic-club": ["real-sociedad"], "real-sociedad": ["athletic-club"], "real-betis": ["sevilla"], sevilla: ["real-betis"], valencia: ["villarreal"], villarreal: ["valencia"],
  liverpool: ["manchester-united", "manchester-city"], "manchester-city": ["manchester-united", "liverpool"], "manchester-united": ["manchester-city", "liverpool"],
  arsenal: ["tottenham", "chelsea"], chelsea: ["arsenal", "tottenham"], tottenham: ["arsenal", "chelsea"],
  "inter-de-milan": ["milan", "juventus"], milan: ["inter-de-milan", "juventus"], juventus: ["inter-de-milan", "milan"], napoli: ["juventus", "roma"], roma: ["napoli", "juventus"],
  "bayern-munich": ["borussia-dortmund"], "borussia-dortmund": ["bayern-munich"], "bayer-leverkusen": ["bayern-munich"],
  "paris-saint-germain": ["olympique-de-marsella"], "olympique-de-marsella": ["paris-saint-germain"],
  america: ["chivas", "cruz-azul", "pumas"], chivas: ["america"], "cruz-azul": ["america", "pumas"], pumas: ["america", "cruz-azul"], tigres: ["monterrey"], monterrey: ["tigres"], toluca: ["america"],
  "inter-miami": ["la-galaxy", "lafc"], "la-galaxy": ["lafc"], lafc: ["la-galaxy"], "boca-juniors": ["river-plate"], "river-plate": ["boca-juniors"], millonarios: ["atletico-nacional"], "atletico-nacional": ["millonarios"],
};
/** Classic rivals first, then other clubs of the same competition. */
export function rivalsOf(slug: string): ClubEntry[] {
  const club = CLUBS.find((c) => c.slug === slug);
  if (!club) return [];
  const first = (RIVALS[slug] ?? []).map((r) => CLUBS.find((c) => c.slug === r)!);
  return [...first, ...CLUBS.filter((c) => c.league === club.league && c !== club && !first.includes(c))].slice(0, 4);
}

const FAN: Record<string, string> = {
  barcelona: "Barcelona", "atletico-de-madrid": "Atlético de Madrid", "real-betis": "Betis", "real-sociedad": "Real Sociedad", tottenham: "Tottenham",
  "inter-de-milan": "Inter", milan: "Milan", napoli: "Napoli", roma: "Roma", "bayern-munich": "Bayern Múnich", "bayer-leverkusen": "Leverkusen",
  "paris-saint-germain": "PSG", "olympique-de-marsella": "Marsella", america: "América", chivas: "Chivas", pumas: "Pumas", tigres: "Tigres", monterrey: "Monterrey",
  toluca: "Toluca", "inter-miami": "Inter Miami", "la-galaxy": "LA Galaxy", lafc: "LAFC",
};
/** The name supporters use, for cards and buttons; the profile keeps the full one. */
export const fanName = (name: string) => FAN[byName.get(name) ?? ""] ?? (byName.has(name) ? name : name.replace(/^(?:FC|CF|RC|SC) | (?:FC|CF|UD|SC)$/g, ""));
/** Matches between classic rivals; the page starts on a different one each day. */
export const DUELS = [
  ["america", "chivas"], ["real-madrid", "barcelona"], ["manchester-city", "liverpool"], ["tigres", "monterrey"], ["inter-de-milan", "milan"], ["cruz-azul", "pumas"],
  ["arsenal", "tottenham"], ["boca-juniors", "river-plate"], ["bayern-munich", "borussia-dortmund"], ["paris-saint-germain", "olympique-de-marsella"], ["real-madrid", "atletico-de-madrid"], ["inter-miami", "la-galaxy"],
] as const;
