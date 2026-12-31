export const LEAGUE_ORDER = [262, 140, 39, 2, 3, 135, 78, 61, 253, 128, 71, 242];
export const LEAGUE_NAMES: Record<number, string> = { 262: "Liga MX", 140: "LaLiga", 39: "Premier League", 2: "Champions League", 3: "Europa League", 135: "Serie A", 78: "Bundesliga", 61: "Ligue 1", 253: "MLS", 128: "Liga Profesional Argentina", 71: "Brasileirão", 242: "Primera A (Colombia)" };
const ESPN_LOGO: Record<number, number> = { 262: 22, 140: 15, 39: 23, 2: 2, 3: 2310, 135: 12, 78: 10, 61: 9, 253: 19, 128: 1, 71: 85, 242: 1543, 13: 58, 11: 1208, 848: 20296, 307: 2488 };
export const leagueLogo = (id: number) => `https://a.espncdn.com/i/leaguelogos/soccer/500/${ESPN_LOGO[id]}.png`;

/** Colombia's standings are stored as 242 and its matches as 239, the provider's id. */
export const fixtureLeague = (id: number) => (id === 242 ? 239 : id);

export function filterByLeague<T extends { league_id: number }>(fixtures: T[], leagueId: number | null): T[] {
  return leagueId === null ? fixtures : fixtures.filter((fixture) => fixture.league_id === fixtureLeague(leagueId));
}
/** League carried in the address (?liga=140) so Resultados, Posiciones and Calendario keep the reader's choice. */
export function leagueSearch(search: Record<string, unknown>): { liga?: number } {
  const n = Number(search.liga);
  return Number.isInteger(n) && LEAGUE_ORDER.includes(n) ? { liga: n } : {};
}
