// Two sources, never mixed in one season: checked-in open archives, and for PROVIDER_LEAGUES the
// portal's match database (API-Sports, see docs/api-sports-autorizacion.md) through publicAnalysis.
import { publicAnalysis, type PublicAnalysis } from "./public-view";
import { PROVIDER_LEAGUES, buildAnalysis, type AnalysisFilters, type ArchiveInfo, type Match, type Outlook } from "./football";
import outlooks from "./outlook.json";
import a11 from "./archives/11.json";
import a13 from "./archives/13.json";
import a71 from "./archives/71.json";
import a307 from "./archives/307.json";
import a3 from "./archives/3.json";
import a848 from "./archives/848.json";
import a2 from "./archives/2.json";
import a39 from "./archives/39.json";
import a61 from "./archives/61.json";
import a78 from "./archives/78.json";
import a128 from "./archives/128.json";
import a135 from "./archives/135.json";
import a140 from "./archives/140.json";
import a239 from "./archives/239.json";
import a253 from "./archives/253.json";
import a262 from "./archives/262.json";

const archives: Record<number, { license: string; retrieved: string; sources: Array<{ repo: string; path: string; blob: string; season: number; rows: number; totalEntries: number; excluded: number; license?: string }>; rows: Array<Array<string | number | null>> }> = { 2:a2,3:a3,848:a848,39:a39,61:a61,78:a78,128:a128,135:a135,140:a140,239:a239,253:a253,262:a262,71:a71,13:a13,11:a11,307:a307 };
const snapshots = new Map<number, { rows: Match[]; info: ArchiveInfo }>();
export function hash(value: string) {
  let h = 2166136261;
  for (const c of value) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return (h >>> 0) % 2147483646 + 1;
}
const EUROPE = new Set([2, 39, 61, 78, 135, 140]);
/** One display style per club: sources mix "Real Madrid CF (ESP)" and "Como". IDs keep the source name. */
export function displayName(league: number, name: string) {
  const base = name.replace(/ \([A-Z]{3}\)$/, "");
  // Outside Europe the suffix can be the only difference between clubs (Los Angeles FC).
  if (!EUROPE.has(league) || base === "Paris FC") return base;
  return base.replace(/ (?:A?FC|CFC|CF|BC|SK|FK|KV|SFP)$/, "");
}
export function archiveSnapshot(league: number) {
  const existing = snapshots.get(league);
  if (existing) return existing;
  const data = archives[league];
  if (!data || !["CC0-1.0", "CC0-1.0 + CC-BY-4.0", "CC-BY-SA-4.0"].includes(data.license)) throw Error("Archivo no disponible o sin licencia comprobada");
  const sources: ArchiveInfo["sources"] = data.sources.map((source) => {
    if (source.repo === "marksixdata/football-basketball-results" && source.license === "CC-BY-4.0" && source.path === "football-results.csv") return { ...source, license: "CC-BY-4.0" };
    if (/^(?:en|fr)\.wikipedia\.org$/.test(source.repo) && source.license === "CC-BY-SA-4.0" && data.license === "CC-BY-SA-4.0") return { ...source, license: "CC-BY-SA-4.0" };
    if (source.repo.startsWith("openfootball/") && !source.license) return { ...source, license: undefined };
    throw Error("Fuente de Analytics no autorizada");
  });
  const ids = new Map<number, string>();
  function id(name: string) {
    const result = hash(league + ":" + name);
    const old = ids.get(result);
    if (old && old !== name) throw Error("Colisión de equipo");
    ids.set(result, name);
    return result;
  }
  const rows: Match[] = data.rows.map((v, i) => {
    const [season,date,home,away,gf,ga,htHome,htAway,when] = v as [number,string,string,string,number,number,number|null,number|null,(number|string)?];
    return {
      fixture_id: league * 100000 + i + 1, league_id: league, season,
      // Noon UTC only represents the source's calendar date; no kickoff time is claimed.
      kickoff_at: date + "T12:00:00Z", status_short:"FT",
      home_team_id:id(home), away_team_id:id(away), home_team_name:displayName(league,home), away_team_name:displayName(league,away),
      home_score:gf, away_score:ga, half_home:htHome, half_away:htAway,
      // The date only keeps the order here; the page shows the round or the months instead.
      ...(when !== undefined && { when }),
      updated_at:data.retrieved + "T12:00:00Z",
    };
  });
  const info: ArchiveInfo = { license: data.license as ArchiveInfo["license"], retrieved:data.retrieved, sources };
  const snapshot = { rows, info };
  snapshots.set(league, snapshot);
  return snapshot;
}
/** Null when the archive does not cover the current season: no estimate is better than an invented one. */
export function seasonOutlook(league: number): Outlook | null {
  const found = (outlooks as Record<string, Omit<Outlook, "ids">>)[league];
  if (!found) return null;
  const rows = found.rows.map((r) => ({ ...r, name: displayName(league, r.name) }));
  return { ...found, rows, ids: Object.fromEntries(found.rows.map((r) => [displayName(league, r.name), hash(league + ":" + r.name)])) };
}
/** Archived seasons stay selectable; they are never mixed with the current one. */
export async function getFootballAnalytics(filters: AnalysisFilters): Promise<PublicAnalysis> {
  const snapshot = archiveSnapshot(filters.league);
  const old = [...new Set(snapshot.rows.map((r) => r.season!))];
  if (PROVIDER_LEAGUES.has(filters.league) && !old.includes(filters.season!)) {
    const { currentSeason } = await import("./provider.server");
    const current = await currentSeason(filters.league);
    if (current) {
      const analysis = buildAnalysis(current.rows, filters, Date.now());
      analysis.seasons = [...new Set([...analysis.seasons, ...old])].sort((a, b) => b - a);
      return publicAnalysis(analysis, "provider", current.latest);
    }
  }
  // Past seasons have no matches to come.
  const { upcomingMatches } = await import("./provider.server");
  const upcoming = PROVIDER_LEAGUES.has(filters.league) ? [] : await upcomingMatches(filters.league);
  const { plannedMatches } = await import("./planned.server");
  const latest = filters.season === undefined || filters.season === Math.max(...old);
  const result = publicAnalysis(
    buildAnalysis([...snapshot.rows, ...upcoming], filters, Date.now(), false, snapshot.info, seasonOutlook(filters.league)),
    "open",
  );
  return { ...result, planned: latest ? (await plannedMatches(filters.league)).slice(0, 6) : [] };
}
