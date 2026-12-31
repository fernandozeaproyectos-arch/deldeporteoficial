// Datos propios que acompañan a una nota de fútbol: forma, goles, Power DelDeporte y próximo partido.
// Sólo cifras calculadas por DelDeporte Analytics; si falta un dato no se inventa.
import { ZONES } from "./ig-cards";

export type Result = "G" | "E" | "P";
export type NextMatch = { opponent: string; home: boolean; kickoff: string };
export type ClubFacts = {
  id: number;
  name: string;
  sample: number;
  form: Result[];
  winStreak: number;
  unbeatenStreak: number;
  gfAvg: number | null;
  gaAvg: number | null;
  power: { rank: number; total: number } | null;
  next: NextMatch | null;
};
export type StoryFacts = { league: number; leagueName: string; clubs: ClubFacts[] };

/** Menos partidos que esto no dicen nada de la forma de un equipo. */
export const MIN_SAMPLE = 3;

type SummaryLike = {
  sample: number;
  winStreak: number;
  unbeatenStreak: number;
  gfAvg: number | null;
  gaAvg: number | null;
  games: { result: Result }[];
};
type UpcomingLike = {
  kickoff_at: string;
  home_team_id: number | null;
  away_team_id: number | null;
  home_team_name: string;
  away_team_name: string;
};

export function clubFacts(
  club: { id: number; name: string },
  summary: SummaryLike | null | undefined,
  power: ReadonlyArray<{ id: number }>,
  upcoming: ReadonlyArray<UpcomingLike>,
  now = Date.now(),
): ClubFacts | null {
  if (!summary || summary.sample < MIN_SAMPLE) return null;
  const at = power.findIndex((p) => p.id === club.id);
  const game = upcoming
    .filter((m) => Date.parse(m.kickoff_at) > now && (m.home_team_id === club.id || m.away_team_id === club.id))
    .sort((a, b) => Date.parse(a.kickoff_at) - Date.parse(b.kickoff_at))[0];
  return {
    id: club.id,
    name: club.name,
    sample: summary.sample,
    // Los partidos llegan del más reciente al más antiguo; se muestran en orden de juego.
    form: summary.games.slice(0, 5).map((g) => g.result).reverse(),
    winStreak: summary.winStreak,
    unbeatenStreak: summary.unbeatenStreak,
    gfAvg: summary.gfAvg,
    gaAvg: summary.gaAvg,
    power: at < 0 ? null : { rank: at + 1, total: power.length },
    next: game
      ? {
          opponent: game.home_team_id === club.id ? game.away_team_name : game.home_team_name,
          home: game.home_team_id === club.id,
          kickoff: game.kickoff_at,
        }
      : null,
  };
}

/** Hora del partido en los cinco husos de siempre; (+1)/(-1) si allí ya es otro día que en Ciudad de México. */
export function zoneTimes(iso: string) {
  const d = new Date(iso);
  const ymd = (tz: string) =>
    new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
  const base = ymd(BASE_TZ);
  return ZONES.map((z) => {
    const time = new Intl.DateTimeFormat("en-GB", { timeZone: z.tz, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
    const day = ymd(z.tz);
    return { label: z.label, city: z.city, time: time + (day === base ? "" : day < base ? " (-1)" : " (+1)") };
  });
}

/** La mayoría de los lectores está en México: el día del partido se cuenta con su hora. */
export const BASE_TZ = "America/Mexico_City";

export const decimal = (n: number, lang = "es") =>
  new Intl.NumberFormat(lang, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(n);
