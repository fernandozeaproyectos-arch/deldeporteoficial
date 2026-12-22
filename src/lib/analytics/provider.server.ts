import type { Match } from "./football";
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
const FIELDS =
  "fixture_id, league_id, season, kickoff_at, status_short, status_long, home_team_id, away_team_id, home_team_name, away_team_name, home_score, away_score, updated_at";
export type StoredFixture = Match & { status_long: string | null };

/** Pure part: newest season only, provider ids replaced by the page's own. */
export function currentSeasonRows(league: number, stored: StoredFixture[]) {
  // Scores confirmed only by the backup source are not covered by the API-Sports permission.
  const own = stored.filter((r) => r.season !== null && !r.status_long?.startsWith("ESPN:"));
  const season = Math.max(...own.map((r) => r.season!));
  // Archive names carry the ids that visitors may already have shared.
  const archived = new Map(archiveSnapshot(league).rows.map((r) => [r.home_team_name, r.home_team_id!]));
  const club = (name: string) => displayName(league, SAME_CLUB[league]?.[name] ?? name);
  const id = (name: string) => archived.get(club(name)) ?? hash(`${league}:${club(name)}`);
  const rows: Match[] = own
    .filter((r) => r.season === season)
    .map(({ status_long: _, ...r }) => ({
      ...r,
      fixture_id: hash(`partido:${r.fixture_id}`),
      home_team_id: r.home_team_id === null ? null : id(r.home_team_name),
      away_team_id: r.away_team_id === null ? null : id(r.away_team_name),
      home_team_name: club(r.home_team_name),
      away_team_name: club(r.away_team_name),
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
