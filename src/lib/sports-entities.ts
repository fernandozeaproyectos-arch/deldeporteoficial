// Require an explicit name. Avoid guessing from city names, nicknames or surnames.
const names: [string, string, RegExp][] = [
  ["SportsTeam", "Real Madrid", /\breal madrid\b/i],
  ["SportsTeam", "FC Barcelona", /\bf\.?\s?c\.? barcelona\b/i],
  ["SportsTeam", "Club América", /\bclub américa\b/i],
  ["SportsTeam", "Chivas de Guadalajara", /\bchivas (?:de |del )?guadalajara\b/i],
  ["SportsTeam", "Selección Mexicana de Fútbol", /\bselección mexicana de f[uú]tbol\b/i],
  ["SportsOrganization", "NBA", /\bNBA\b/],
  ["SportsOrganization", "NFL", /\bNFL\b/],
  ["SportsOrganization", "Major League Soccer", /\b(?:Major League Soccer|MLS)\b/],
  ["SportsOrganization", "Liga MX", /\bLiga MX\b/i],
  ["Thing", "LaLiga", /\bLaLiga\b/],
  ["Thing", "UEFA Champions League", /\bUEFA Champions League\b/i],
  ["Thing", "Fórmula 1", /\bF[oó]rmula 1\b/i],
];
export function sportsEntities(text: string) {
  const found = names
    .filter(([, , pattern]) => pattern.test(text))
    .map(([type, name]) => ({ "@type": type, name }));
  return found.length ? found : undefined;
}
