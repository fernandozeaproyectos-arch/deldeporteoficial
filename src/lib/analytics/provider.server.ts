import { ANALYTICS_LEAGUES, PROVIDER_LEAGUES, type Match } from "./football";
import { archiveSnapshot, displayName, hash } from "./football.server";
import { latestResults } from "./public-view";

/**
 * Current season of the leagues without a recent open archive, read from the matches the portal
 * already stores. It never calls API-Sports: visitors cost no requests.
 */
const TTL = 5 * 60_000;
/** Below this there is not enough season to describe: the dated archive is shown instead. */
const MIN_MATCHES = 30;

/** Portal name → archive name, so crests and shared comparator links keep working. */
const SAME_CLUB: Record<number, Record<string, string>> = {
  262: {
    "Guadalajara Chivas": "Deportivo Guadalajara", Monterrey: "CF Monterrey", Toluca: "Deportivo Toluca",
    "Club America": "CF América", Atlas: "Atlas Guadalajara", "Club Queretaro": "Gallos Blancos", Necaxa: "Club Necaxa",
    "Tigres UANL": "UANL Tigres", "U.N.A.M. - Pumas": "Pumas UNAM", Leon: "Club León", "FC Juarez": "FC Juárez",
    Puebla: "Puebla FC", "Atletico San Luis": "Atlético San Luis", "Atlante FC": "Atlante",
  },
  253: {
    Charlotte: "Charlotte FC", "St. Louis City": "St. Louis City SC", "Inter Miami": "Inter Miami CF",
    "Orlando City SC": "Orlando City", Austin: "Austin FC", "San Diego": "San Diego FC", "CF Montreal": "CF Montréal",
    "New York Red Bulls": "New York RB", "DC United": "D.C. United",
  },
  128: {
    "Gimnasia L.P.": "Gimnasia de La Plata", "Instituto Cordoba": "Instituto de Córdoba", "Velez Sarsfield": "Vélez Sarsfield",
    "Independ. Rivadavia": "Independiente Rivadavia", "Newells Old Boys": "Newell's Old Boys", Huracan: "Huracán", Lanus: "Lanús",
    "Gimnasia M.": "Gimnasia de Mendoza", "Argentinos JRS": "Argentinos Juniors", "Defensa Y Justicia": "Defensa y Justicia",
    "Belgrano Cordoba": "Belgrano de Córdoba", "Central Cordoba de Santiago": "Central Córdoba SdE",
    "Estudiantes de Rio Cuarto": "Estudiantes de Río Cuarto", "Talleres Cordoba": "Talleres de Córdoba",
    "Estudiantes L.P.": "Estudiantes", "Sarmiento Junin": "Sarmiento de Junín", "Atletico Tucuman": "Atlético Tucumán",
    "Union Santa Fe": "Unión de Santa Fe",
  },
  239: {
    Bucaramanga: "Atlético Bucaramanga", "Independiente Medellin": "Independiente Medellín", "Atletico Nacional": "Atlético Nacional",
    "America de Cali": "América de Cali", "Alianza Valledupar": "Alianza FC", Cucuta: "Cúcuta Deportivo", Jaguares: "Jaguares de Córdoba",
    "Internacional de Bogota": "Internacional de Bogotá", Llaneros: "Llaneros FC", Chico: "Boyacá Chicó", Junior: "Atlético Junior",
  },
};
/** Provider name → names used by the open archives; the first one present in the competition wins. */
const ARCHIVE_NAMES: Record<string, string[]> = {
  "AEK Athens FC": ["AEK Athens"], "Atletico Madrid": ["Club Atlético de Madrid"], Barcelona: ["FC Barcelona"],
  "Bayern München": ["FC Bayern München"], "Bodo/Glimt": ["FK Bodø/Glimt", "Bodø/Glimt"], Fenerbahçe: ["Fenerbahce"],
  Feyenoord: ["Feyenoord Rotterdam"], Galatasaray: ["Galatasaray SK", "Galatasaray"], Inter: ["FC Internazionale Milano"],
  "Lask Linz": ["LASK Linz"], Lens: ["Racing Club de Lens"], Lille: ["Lille OSC"], Napoli: ["SSC Napoli"],
  "PSV Eindhoven": ["PSV"], "Paris Saint Germain": ["Paris Saint-Germain"], "Real Betis": ["Real Betis Balompié"],
  "Sabah FA": ["Sabah"], "Slavia Praha": ["SK Slavia Praha"], "Sporting CP": ["Sporting Clube de Portugal"],
  Bournemouth: ["AFC Bournemouth"], Brighton: ["Brighton & Hove Albion"], Coventry: ["Coventry City"], Ipswich: ["Ipswich Town"],
  Leeds: ["Leeds United"], Newcastle: ["Newcastle United"], Tottenham: ["Tottenham Hotspur"],
  Angers: ["Angers SCO"], Auxerre: ["AJ Auxerre"], "Estac Troyes": ["ES Troyes AC"], "Le Havre": ["Le Havre AC"], Lorient: ["FC Lorient"],
  Lyon: ["Olympique Lyonnais"], Marseille: ["Olympique de Marseille"], Monaco: ["AS Monaco"], Nice: ["OGC Nice"],
  Rennes: ["Stade Rennais FC 1901"], Strasbourg: ["RC Strasbourg Alsace"],
  "1899 Hoffenheim": ["TSG 1899 Hoffenheim"], "Bayer Leverkusen": ["Bayer 04 Leverkusen"], "FSV Mainz 05": ["1. FSV Mainz 05"],
  "SV Elversberg": ["SV 07 Elversberg"], "Union Berlin": ["1. FC Union Berlin"], "Werder Bremen": ["SV Werder Bremen"],
  Bologna: ["Bologna FC 1909"], Cagliari: ["Cagliari Calcio"], Como: ["Como 1907"], Fiorentina: ["ACF Fiorentina"],
  Frosinone: ["Frosinone Calcio"], Lazio: ["SS Lazio"], Lecce: ["US Lecce"], Monza: ["AC Monza"], Parma: ["Parma Calcio 1913"],
  Sassuolo: ["US Sassuolo Calcio"], Udinese: ["Udinese Calcio"],
  Alaves: ["Deportivo Alavés"], "Celta Vigo": ["RC Celta de Vigo"], "Deportivo La Coruna": ["RC Deportivo La Coruña"],
  Espanyol: ["RCD Espanyol de Barcelona"], Levante: ["Levante UD"], Malaga: ["Málaga"], Osasuna: ["CA Osasuna"],
  "Racing Santander": ["Real Racing Club de Santander"], "Rayo Vallecano": ["Rayo Vallecano de Madrid"],
  "Real Sociedad": ["Real Sociedad de Fútbol"],
};
/** The page's own name and id for a provider club. Null when an archive league does not know it: never guessed. */
type Identity = (name: string) => { id: number; name: string } | null;
const identities = new Map<number, Identity>();
export function clubIdentity(league: number): Identity {
  const known = identities.get(league) ?? buildIdentity(league);
  identities.set(league, known);
  return known;
}
function buildIdentity(league: number): Identity {
  // Archive names carry the ids that visitors may already have shared.
  const archived = new Map(archiveSnapshot(league).rows.flatMap((r) => [[r.home_team_name, r.home_team_id!], [r.away_team_name, r.away_team_id!]] as [string, number][]));
  if (PROVIDER_LEAGUES.has(league))
    return (raw) => {
      const name = displayName(league, SAME_CLUB[league]?.[raw] ?? raw);
      return { name, id: archived.get(name) ?? hash(`${league}:${name}`) };
    };
  return (raw) => {
    const name = [raw, displayName(league, raw), ...(ARCHIVE_NAMES[raw] ?? [])].find((n) => archived.has(n));
    return name === undefined ? null : { name, id: archived.get(name)! };
  };
}
const FIELDS =
  "fixture_id, league_id, season, kickoff_at, status_short, status_long, home_team_id, away_team_id, home_team_name, away_team_name, home_score, away_score, updated_at";
export type StoredFixture = Match & { status_long: string | null };

/** Pure part: newest season only, provider ids replaced by the page's own. */
export function currentSeasonRows(league: number, stored: StoredFixture[]) {
  // Scores confirmed only by the backup source are not covered by the API-Sports permission.
  const own = stored.filter((r) => r.season !== null && !r.status_long?.startsWith("ESPN:"));
  const season = Math.max(...own.map((r) => r.season!));
  const club = clubIdentity(league);
  const rows: Match[] = own
    .filter((r) => r.season === season)
    .map(({ status_long: _, ...r }) => ({
      ...r,
      // Matches to come keep their number: it is the address of their page.
      fixture_id: r.status_short === "NS" ? r.fixture_id : hash(`partido:${r.fixture_id}`),
      home_team_id: r.home_team_id === null ? null : club(r.home_team_name)!.id,
      away_team_id: r.away_team_id === null ? null : club(r.away_team_name)!.id,
      home_team_name: club(r.home_team_name)!.name,
      away_team_name: club(r.away_team_name)!.name,
    }));
  if (rows.filter((r) => r.status_short === "FT").length < MIN_MATCHES) return null;
  return { rows, latest: latestResults(rows) };
}

type Current = ReturnType<typeof currentSeasonRows>;
const cache = new Map<number, { at: number; value: Promise<Current> }>();
async function load(league: number): Promise<Current> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("football_fixtures")
    .select(FIELDS)
    .eq("league_id", league)
    .in("status_short", ["FT", "NS"])
    .order("kickoff_at", { ascending: false })
    .limit(1000);
  if (error) throw new Error(error.message);
  return currentSeasonRows(league, (data ?? []) as unknown as StoredFixture[]);
}
/** Null when it cannot be read: the caller falls back to the dated archive. */
export async function currentSeason(league: number): Promise<Current> {
  const hit = cache.get(league);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const value = load(league).catch((error) => {
    console.error("[analytics] temporada actual", league, error);
    cache.delete(league);
    return null;
  });
  cache.set(league, { at: Date.now(), value });
  return value;
}

let next: { at: number; value: Promise<Match[]> } | null = null;
/** Pure part: matches to come of the archive leagues, with the archive's own clubs. */
export function upcomingRows(stored: StoredFixture[]): Match[] {
  return stored.flatMap(({ status_long, ...r }) => {
    const club = clubIdentity(r.league_id);
    const home = club(r.home_team_name),
      away = club(r.away_team_name);
    if (!home || !away || status_long?.startsWith("ESPN:")) return [];
    return [{ ...r, home_team_id: home.id, away_team_id: away.id, home_team_name: home.name, away_team_name: away.name }];
  });
}
/** Empty when it cannot be read: the archive analysis never depends on it. */
export async function upcomingMatches(league: number): Promise<Match[]> {
  if (!next || Date.now() - next.at >= TTL) {
    const value = (async () => {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data, error } = await supabaseAdmin
        .from("football_fixtures")
        .select(FIELDS)
        .in("league_id", ANALYTICS_LEAGUES.map((l) => l.id).filter((id) => !PROVIDER_LEAGUES.has(id)))
        .eq("status_short", "NS")
        .gt("kickoff_at", new Date().toISOString())
        .order("kickoff_at", { ascending: true })
        .limit(200);
      if (error) throw new Error(error.message);
      return upcomingRows((data ?? []) as unknown as StoredFixture[]);
    })().catch((error) => {
      console.error("[analytics] próximos partidos", error);
      return [];
    });
    next = { at: Date.now(), value };
  }
  return (await next.value).filter((r) => r.league_id === league);
}
