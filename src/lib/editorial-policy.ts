/** Política editorial aprobada. El orden numérico es deliberado y estable. */
export const RSS_PUBLICATION_MODE = "continuous" as const;
export const PUBLICATION_INTERVAL_MINUTES = 30;
export const EDITORIAL_TIME_ZONE = "America/Mexico_City";
export interface EditorialPriority {
  rank: number;
  subject: string;
  pattern: RegExp;
}
/**
 * Fútbol femenil: por la palabra, por la competición, por expresiones en femenino
 * («la jugadora», «las culés») o por el nombre de las jugadoras más mediáticas,
 * porque muchas notas («Oficial: Esmee Brugts renueva hasta 2030») no lo dicen.
 */
export const WOMEN_FOOTBALL_RX = new RegExp(
  "\\b(" +
    [
      "femenil|femenino|femenina|femeni|femenines|women|womens|liga f|primera iberdrola|nwsl|wsl|uwcl|super league femenina",
      "jugadora|jugadoras|futbolistas? (?:espanola|mexicana|neerlandesa|inglesa|brasilena|francesa|alemana|polaca|suiza|noruega|sueca|estadounidense|colombiana|argentina|japonesa)",
      "la portera|las porteras|la capitana|las azulgranas|las cules|las blancas|las merengues|las rojiblancas|las tigresas|las rayadas|las leonas|las gunners|las lionesses",
      "aitana bonmati|aitana|alexia putellas|alexia|salma paralluelo|paralluelo|patri guijarro|esmee brugts|brugts|ewa pajor|pajor|schertenleib|graham hansen|mapi leon|irene paredes|rolfo|kika nazareth|claudia pina|vicky lopez|linda caicedo|olga carmona|athenea del castillo|misa rodriguez|alba redondo|jenni hermoso|mariona caldentey|keira walsh|lucy bronze|alessia russo|lauren james|leah williamson|beth mead|chloe kelly|mary earps|sam kerr|khadija shaw|bunny shaw|ada hegerberg|wendie renard|lena oberdorf|alexandra popp|giulia gwinn|pernille harder|barbra banda|kundananji|tabitha chawinga|melchie dumornay|sophia smith|trinity rodman|alex morgan|megan rapinoe|charlyn corral|lizbeth ovalle|jacqueline ovalle|kiana palacios|licha cervantes|alison gonzalez|scarlett camberos|katty martinez|mia fishel",
    ].join("|") +
    ")\\b",
);
export const isWomenFootball = (text: string) => WOMEN_FOOTBALL_RX.test(editorialText(text));

/** NFL: términos propios, playoffs, equipos de nombre inequívoco y figuras. */
export const NFL_RX =
  /\b(nfl|super bowl|touchdowns?|quarterbacks?|mariscal(?:es)? de campo|yardas|ronda de comodines|wild card|playoffs de la nfl|semana 1[5-8] de la nfl|patriots|chiefs|cowboys|steelers|packers|49ers|ravens|bengals|broncos|raiders|chargers|dolphins|buccaneers|seahawks|vikings|commanders|texans|jaguars|titans|colts|saints|falcons|browns|eagles de filadelfia|philadelphia eagles|detroit lions|mahomes|josh allen|lamar jackson|jalen hurts|joe burrow|aaron rodgers|travis kelce|c\.? ?j\.? stroud)\b/;

export const EDITORIAL_PRIORITIES: EditorialPriority[] = [
  {
    rank: 1,
    subject: "UEFA Champions League",
    pattern: /\b(champions league|uefa champions|liga de campeones|champions)\b/,
  },
  {
    rank: 2,
    subject: "Club América",
    pattern: /\b(club america|america|americanistas|aguilas del america)\b/,
  },
  { rank: 3, subject: "Chivas de Guadalajara", pattern: /\b(chivas|guadalajara|rebano sagrado)\b/ },
  { rank: 4, subject: "Real Madrid", pattern: /\b(real madrid|madridistas|merengues)\b/ },
  {
    rank: 5,
    subject: "FC Barcelona",
    pattern: /\b(fc barcelona|barcelona|barca|blaugranas|cules)\b/,
  },
  {
    rank: 6,
    subject: "Análisis postpartido de los clubes prioritarios",
    pattern:
      /\b(postpartido|analisis tactico|rendimiento colectivo)\b.*\b(america|chivas|real madrid|barcelona)\b/,
  },
  {
    rank: 7,
    subject: "Selección Mexicana",
    pattern: /\b(seleccion mexicana|seleccion de mexico|el tri|tricolor)\b/,
  },
  { rank: 8, subject: "Cristiano Ronaldo", pattern: /\b(cristiano ronaldo|cristiano|cr7)\b/ },
  { rank: 9, subject: "Lionel Messi", pattern: /\b(lionel messi|leo messi|messi)\b/ },
  {
    rank: 10,
    subject: "Figuras del fútbol mundial",
    pattern:
      /\b(mbappe|lamine yamal|haaland|bellingham|vinicius|vini jr|harry kane|diomande|olise|dembele|luis diaz)\b/,
  },
  { rank: 11, subject: "Liga MX", pattern: /\b(liga mx|liguilla|futbol mexicano)\b/ },
  {
    rank: 12,
    subject: "Grandes partidos internacionales",
    pattern: /\b(clasico|derbi|derby|final de futbol|final internacional|final de la copa)\b/,
  },
  { rank: 13, subject: "Premier League", pattern: /\b(premier league|epl)\b/ },
  { rank: 14, subject: "LaLiga", pattern: /\b(laliga|la liga espanola|liga espanola)\b/ },
  {
    rank: 15,
    subject: "Mercado internacional",
    pattern: /\b(fichaje|fichajes|traspaso|traspasos|mercado de transferencias)\b/,
  },
  {
    rank: 16,
    subject: "Premios individuales",
    pattern: /\b(balon de oro|the best|premio individual|premios individuales)\b/,
  },
  {
    rank: 17,
    subject: "Fórmula 1",
    pattern: /\b(formula 1|formula1|f1|escuderia|verstappen|ferrari|mclaren)\b/,
  },
  { rank: 18, subject: "NBA", pattern: /\b(nba|lakers|celtics|warriors|lebron|doncic)\b/ },
  { rank: 19, subject: "NFL", pattern: NFL_RX },
  {
    rank: 20,
    subject: "Boxeo",
    pattern: /\b(boxeo|canelo|saul alvarez|combate de boxeo|boxeador)\b/,
  },
  {
    rank: 21,
    subject: "Copa Libertadores y Sudamérica",
    pattern: /\b(libertadores|sudamericana|conmebol)\b/,
  },
  {
    rank: 22,
    subject: "Europa League y UEFA",
    pattern: /\b(europa league|conference league|uefa)\b/,
  },
  {
    rank: 23,
    subject: "Serie A, Bundesliga y Ligue 1",
    pattern: /\b(serie a|bundesliga|ligue 1)\b/,
  },
  {
    rank: 24,
    subject: "Fútbol femenil",
    pattern: WOMEN_FOOTBALL_RX,
  },
  {
    rank: 25,
    subject: "UFC y artes marciales mixtas",
    pattern: /\b(ufc|mma|artes marciales mixtas)\b/,
  },
  {
    rank: 26,
    subject: "Tenis",
    pattern: /\b(tenis|atp|wta|grand slam|wimbledon|roland garros|us open|australian open)\b/,
  },
  { rank: 27, subject: "MLB", pattern: /\b(mlb|grandes ligas|major league baseball)\b/ },
  {
    rank: 28,
    subject: "Béisbol mexicano y deportistas mexicanos",
    pattern:
      /\b(liga mexicana de beisbol|lmb|beisbol mexicano|deportista mexicano|deportistas mexicanos)\b/,
  },
  {
    rank: 29,
    subject: "Mundial de Clubes",
    pattern: /\b(mundial de clubes|copa mundial de clubes)\b/,
  },
  {
    rank: 30,
    subject: "Copa Mundial FIFA 2030",
    pattern: /\b(mundial 2030|mundial fifa 2030|copa mundial de 2030|eliminatorias mundialistas)\b/,
  },
  {
    rank: 31,
    subject: "Juegos Olímpicos",
    pattern: /\b(juegos olimpicos|olimpiadas|olimpico|olimpica)\b/,
  },
  {
    rank: 32,
    subject: "Otras disciplinas",
    pattern: /\b(atletismo|natacion|ciclismo|golf|motogp|motociclismo|voleibol|hockey)\b/,
  },
];
export function editorialText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
/**
 * Recta final de la NFL: de diciembre al Super Bowl (segundo domingo de febrero) es la prioridad #2,
 * justo detrás del fútbol (posiciones 1–16) y por delante de F1, NBA, tenis y demás deportes.
 * Nunca supera al fútbol. Fuera de esas fechas vuelve a su posición normal (19).
 */
export function nflPhase(now = Date.now()): { phase: "fuera" | "recta-final" | "playoffs" | "super-bowl"; rank: number } {
  const d = new Date(now);
  const y = d.getUTCMonth() >= 6 ? d.getUTCFullYear() + 1 : d.getUTCFullYear(); // año del Super Bowl
  const nthSunday = (year: number, month: number, n: number) => {
    const first = new Date(Date.UTC(year, month, 1));
    return Date.UTC(year, month, 1 + ((7 - first.getUTCDay()) % 7) + 7 * (n - 1));
  };
  const day = 86_400_000;
  const superBowl = nthSunday(y, 1, 2); // segundo domingo de febrero
  const playoffs = nthSunday(y, 0, 2) - day; // sábado antes del segundo domingo de enero (comodines)
  const stretch = Date.UTC(y - 1, 11, 1); // 1 de diciembre
  if (now >= superBowl - 6 * day && now <= superBowl + 2 * day) return { phase: "super-bowl", rank: 16.5 };
  if (now >= playoffs && now < superBowl - 6 * day) return { phase: "playoffs", rank: 16.5 };
  if (now >= stretch && now < playoffs) return { phase: "recta-final", rank: 16.5 };
  return { phase: "fuera", rank: 19 };
}

export function rankEditorialTopic(text: string, now = Date.now()): {
  rank: number;
  subject: string | null;
  tier: string;
} {
  const normalized = editorialText(text);
  // Women's competitions have their own explicit position, even with a priority club name.
  const women = EDITORIAL_PRIORITIES[23]!;
  const hit = women.pattern.test(normalized)
    ? women
    : EDITORIAL_PRIORITIES.find(
        (p) =>
          p.pattern.test(normalized) &&
          !(
            p.rank === 2 &&
            /\bcopa america\b/.test(normalized) &&
            !/\b(club america|aguilas del america)\b/.test(normalized)
          ),
      );
  // En la recta final de la NFL, sus notas suben de posición (ver nflPhase).
  const rank = hit?.rank === 19 ? nflPhase(now).rank : hit?.rank ?? 33;
  return {
    rank,
    subject: hit?.subject ?? null,
    tier: rank <= 12 ? "máxima" : rank <= 22 ? "alta" : "media-alta",
  };
}
export function editorialCategory(text: string, fallback = "futbol"): string {
  const t = editorialText(text);
  if (
    /\b(boxeo|canelo|ufc|mma|artes marciales|mlb|beisbol|atletismo|natacion|ciclismo|golf|juegos olimpicos|olimpiadas)\b/.test(
      t,
    )
  )
    return "otros-deportes";
  const rank = rankEditorialTopic(text).rank;
  return (
    (rankEditorialTopic(text).subject === "NFL" ? "nfl" : null) ??
    ({ 17: "formula-1", 18: "nba", 19: "nfl", 26: "tenis" } as Record<number, string>)[rank] ??
    fallback
  );
}
/** Pesos relativos para ordenar candidatos; no son cuotas ni límites. */
export const EDITORIAL_DISTRIBUTION = [
  { id: "champions", weight: 16, ranks: [1] },
  { id: "america", weight: 8, ranks: [2] },
  { id: "chivas", weight: 8, ranks: [3] },
  { id: "madrid", weight: 8, ranks: [4] },
  { id: "barcelona", weight: 8, ranks: [5] },
  { id: "mexico", weight: 8, ranks: [7, 11] },
  { id: "figuras", weight: 8, ranks: [8, 9, 10, 15, 16] },
  { id: "otras-ligas", weight: 6, ranks: [6, 12, 13, 14, 21, 22, 23, 24, 29, 30] },
  { id: "otros-deportes", weight: 10, ranks: [17, 18, 19, 20, 25, 26, 27, 28, 31, 32, 33] },
  // Solo se usa en la recta final de la NFL: cupo propio para que no compita con F1, NBA o tenis.
  { id: "nfl", weight: 8, ranks: [] as number[] },
];
export function distributionBucket(text: string): string {
  const hit = rankEditorialTopic(text);
  if (hit.subject === "NFL" && nflPhase().phase !== "fuera") return "nfl";
  const rank = hit.rank;
  return EDITORIAL_DISTRIBUTION.find((b) => b.ranks.includes(rank))?.id ?? "otros-deportes";
}
