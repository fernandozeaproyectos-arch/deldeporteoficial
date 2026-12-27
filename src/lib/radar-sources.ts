import type { ChannelKind, RadarSport } from "./radar";

/**
 * Suggested channels. Each one was linked from the organisation's own website on 27 December 2026.
 * They are only shortcuts for the panel: a person still opens the channel and confirms who it is.
 */
type Suggestion = { name: string; input: string; site: string; kind: ChannelKind; sport: RadarSport; lang: "es" | "en" };
const s = (name: string, input: string, site: string, kind: ChannelKind, sport: RadarSport, lang: "es" | "en" = "es"): Suggestion =>
  ({ name, input: "https://www.youtube.com/" + input, site: "https://" + site, kind, sport, lang });
export const RADAR_SUGGESTIONS: Suggestion[] = [
  s("Real Madrid", "realmadrid", "www.realmadrid.com", "club", "futbol"),
  s("FC Barcelona", "fcbarcelona", "www.fcbarcelona.es", "club", "futbol"),
  s("Club América", "@clubamerica", "www.clubamerica.com.mx", "club", "futbol"),
  s("Pumas", "@PumasMX", "www.pumas.mx", "club", "futbol"),
  s("Tigres", "@tigresoficial", "www.tigres.com.mx", "club", "futbol"),
  s("Rayados", "user/rayadosoficial", "www.rayados.com", "club", "futbol"),
  s("LaLiga", "user/laliga", "www.laliga.com", "competicion", "futbol"),
  s("Liga MX", "user/Sientetuliga", "ligamx.net", "competicion", "futbol"),
  s("UEFA", "user/UEFA", "www.uefa.com", "competicion", "futbol", "en"),
  s("Premier League", "premierleague", "www.premierleague.com", "competicion", "futbol", "en"),
  s("CONMEBOL", "c/conmebol", "www.conmebol.com", "competicion", "futbol"),
  s("Concacaf", "concacaf", "www.concacaf.com", "competicion", "futbol", "en"),
  s("MLS", "mls", "www.mlssoccer.com", "competicion", "futbol", "en"),
  s("NBA", "user/NBA", "www.nba.com", "competicion", "nba", "en"),
  s("NFL", "user/NFL", "www.nfl.com", "competicion", "nfl", "en"),
  s("Fórmula 1", "F1", "www.formula1.com", "competicion", "formula-1", "en"),
  s("MotoGP", "user/MotoGP", "www.motogp.com", "competicion", "motogp", "en"),
  s("ESPN México", "@ESPNMX", "www.espn.com.mx", "medio", "futbol"),
  s("Marca México", "@marcamx", "www.marca.com", "medio", "futbol"),
  s("Mundo Deportivo", "@mundodeportivo", "www.mundodeportivo.com", "medio", "futbol"),
  s("Récord", "@RecordMx", "www.record.com.mx", "medio", "futbol"),
  s("Olé", "channel/UCNbLgXUSeGj1NOygTmpuxOQ", "www.ole.com.ar", "medio", "futbol"),
  s("Fox Sports (EE. UU.)", "foxsports", "www.foxsports.com", "medio", "futbol", "en"),
  s("ESPN (EE. UU.)", "user/ESPN", "www.espn.com", "medio", "nfl", "en"),
];
/** Requested by the newsroom, but their websites did not show the channel to an automatic check. */
export const RADAR_UNCONFIRMED = ["AS", "TUDN", "DAZN en español", "TNT Sports", "Fox Sports México", "Chivas", "FIFA"];
