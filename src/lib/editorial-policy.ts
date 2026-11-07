/** Política editorial aprobada. El orden numérico es deliberado y estable. */
export const DAILY_TARGET_MIN = 80;
export const DAILY_TARGET_MAX = 80;
export const PUBLICATION_INTERVAL_MINUTES = 30;
export const MAX_PER_PUBLICATION = 2;
export const EDITORIAL_TIME_ZONE = "America/Mexico_City";
export interface EditorialPriority {
  rank: number;
  subject: string;
  pattern: RegExp;
}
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
  { rank: 19, subject: "NFL", pattern: /\b(nfl|super bowl|touchdown|quarterback)\b/ },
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
    pattern: /\b(femenil|femenino|femenina|women|womens|liga f|nwsl|wsl|uwcl)\b/,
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
export function rankEditorialTopic(text: string): {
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
  const rank = hit?.rank ?? 33;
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
    ({ 17: "formula-1", 18: "nba", 19: "nfl", 26: "tenis" } as Record<number, string>)[rank] ??
    fallback
  );
}
/** Distribución orientativa de 80; los cupos sin material se redistribuyen. */
export const DAILY_DISTRIBUTION = [
  { id: "champions", target: 16, ranks: [1] },
  { id: "america", target: 8, ranks: [2] },
  { id: "chivas", target: 8, ranks: [3] },
  { id: "madrid", target: 8, ranks: [4] },
  { id: "barcelona", target: 8, ranks: [5] },
  { id: "mexico", target: 8, ranks: [7, 11] },
  { id: "figuras", target: 8, ranks: [8, 9, 10, 15, 16] },
  { id: "otras-ligas", target: 6, ranks: [6, 12, 13, 14, 21, 22, 23, 24, 29, 30] },
  { id: "otros-deportes", target: 10, ranks: [17, 18, 19, 20, 25, 26, 27, 28, 31, 32, 33] },
];
export function distributionBucket(text: string): string {
  const rank = rankEditorialTopic(text).rank;
  return DAILY_DISTRIBUTION.find((b) => b.ranks.includes(rank))?.id ?? "otros-deportes";
}
/** 48 turnos: patrón 1, 2, 2 (80 notas), con recuperación de cupos hasta dos por turno. */
export function publicationRoom(
  publishedToday: number,
  publishedThisSlot = 0,
  now = Date.now(),
): number {
  const mx = new Date(now - 6 * 3_600_000);
  const slot = mx.getUTCHours() * 2 + Math.floor(mx.getUTCMinutes() / 30);
  const planned = Math.floor(((slot + 1) * 5) / 3);
  return Math.max(
    0,
    Math.min(
      MAX_PER_PUBLICATION - publishedThisSlot,
      planned - publishedToday,
      DAILY_TARGET_MAX - publishedToday,
    ),
  );
}
