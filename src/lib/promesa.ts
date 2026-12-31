// La promesa de Kelbys: no se corta el pelo hasta que Cristiano Ronaldo llegue a 1.000 goles.
// Lógica pura (sin red ni base de datos) compartida por la web, el admin y la sincronización.

/** Cristiano en ESPN (fuente gratuita y sin cuota diaria). */
export const CR7_ESPN_ID = "22774";
/** Equipos de Cristiano en ESPN: Al-Nassr y Portugal. */
export const CR7_TEAMS = [
  { id: "817", name: "Al-Nassr" },
  { id: "482", name: "Portugal" },
] as const;
export const PROMESA_PATH = "/proyectos/la-promesa-de-kelbys";

export type PromesaFixture = {
  fixture_id: number;
  /** Competición en ESPN (p. ej. ksa.1), necesaria para leer los goles del partido. */
  league_slug: string;
  kickoff: string;
  team: string;
  opponent: string;
  opponent_logo: string | null;
  competition: string;
  home: boolean;
};
export type PromesaGoalRow = {
  id: string;
  scored_at: string;
  fixture_id: number | null;
  minute: number | null;
  team: string;
  opponent: string | null;
  opponent_logo: string | null;
  competition: string | null;
  penalty: boolean;
  source: "auto" | "manual";
  hidden?: boolean;
};
export type PromesaGoal = PromesaGoalRow & { n: number };

/** Numera los goles visibles a partir de la base: el primero registrado es base + 1. */
export function numberGoals(base: number, rows: PromesaGoalRow[]): PromesaGoal[] {
  return rows
    .filter((r) => !r.hidden)
    .slice()
    .sort((a, b) => a.scored_at.localeCompare(b.scored_at) || (a.minute ?? 0) - (b.minute ?? 0))
    .map((r, i) => ({ ...r, n: base + i + 1 }));
}

/** Hitos que se destacan en la franja de goles. */
export const MILESTONES = [900, 925, 950, 975, 990, 999, 1000];

const DAY = 86_400_000;

/**
 * Fecha estimada del gol objetivo según el ritmo desde la promesa.
 * Sin al menos 3 goles desde entonces no hay ritmo fiable y devuelve null.
 */
export function estimate(
  goals: PromesaGoal[],
  goal: number,
  promiseDate: string,
  now = Date.now(),
): { perWeek: number; date: string } | null {
  const since = Date.parse(promiseDate + "T00:00:00Z");
  const recent = goals.filter((g) => Date.parse(g.scored_at) >= since);
  const count = goals.at(-1)?.n ?? 0;
  if (count >= goal || recent.length < 3) return null;
  const days = Math.max(7, (now - since) / DAY);
  const perDay = recent.length / days;
  const date = new Date(now + ((goal - count) / perDay) * DAY);
  return { perWeek: Math.round(perDay * 7 * 10) / 10, date: date.toISOString().slice(0, 10) };
}

/** Partido en juego (desde el inicio hasta 2 h 30 después) o de hoy en Madrid. */
export function matchStatus(fixtures: PromesaFixture[], now = Date.now()) {
  const sorted = fixtures.slice().sort((a, b) => a.kickoff.localeCompare(b.kickoff));
  const live = sorted.find((f) => {
    const k = Date.parse(f.kickoff);
    return k <= now && now <= k + 150 * 60_000;
  });
  if (live) return { state: "live" as const, fixture: live };
  const day = (t: number) => new Date(t).toLocaleDateString("en-CA", { timeZone: "Europe/Madrid" });
  const next = sorted.find((f) => Date.parse(f.kickoff) > now);
  if (next && day(Date.parse(next.kickoff)) === day(now)) return { state: "today" as const, fixture: next };
  return next ? { state: "next" as const, fixture: next } : { state: "none" as const, fixture: null };
}

/** Partidos que se pueden apostar: los próximos 10 aún sin empezar, más «más adelante». */
export function voteOptions(fixtures: PromesaFixture[], now = Date.now()) {
  const next = fixtures
    .filter((f) => Date.parse(f.kickoff) > now)
    .sort((a, b) => a.kickoff.localeCompare(b.kickoff))
    .slice(0, 10);
  return [
    ...next.map((f) => ({ pick: String(f.fixture_id), fixture: f as PromesaFixture | null })),
    { pick: "later", fixture: null as PromesaFixture | null },
  ];
}

/** Meses que se podían apostar (versión anterior de la apuesta). */
export function voteMonths(now = Date.now()): string[] {
  const d = new Date(now);
  return Array.from({ length: 12 }, (_, i) => {
    const m = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + i, 1));
    return m.toISOString().slice(0, 7);
  });
}

type EspnKeyEvent = {
  type?: { type?: string; text?: string };
  clock?: { value?: number; displayValue?: string };
  period?: { number?: number };
  scoringPlay?: boolean;
  shootout?: boolean;
  text?: string;
  participants?: { athlete?: { id?: string; displayName?: string } }[];
};

const minuteOf = (display: string | undefined) => {
  // «45'+2'» se guarda como 45: el añadido sigue perteneciendo a esa parte.
  const m = /^(\d+)'/.exec(display ?? "");
  return m ? Number(m[1]) : null;
};

/**
 * Goles de Cristiano en los eventos clave de un partido de ESPN. Cuentan goles (de cabeza, volea,
 * falta…) y penaltis marcados en juego; quedan fuera autogoles, penaltis fallados y tandas.
 * El goleador es el primer participante (el segundo es quien asiste).
 */
export function goalsFromEspn(eventId: string, events: EspnKeyEvent[]) {
  return events
    .filter((k) => {
      const t = k.type?.type ?? "";
      const scorer = k.participants?.[0]?.athlete;
      return (
        k.scoringPlay === true &&
        !k.shootout &&
        (k.period?.number ?? 1) <= 4 &&
        (t.startsWith("goal") || t === "penalty---scored") &&
        (scorer?.id === CR7_ESPN_ID || scorer?.displayName === "Cristiano Ronaldo")
      );
    })
    .map((k) => {
      const minute = minuteOf(k.clock?.displayValue);
      return {
        event_key: `espn-${eventId}-${k.clock?.displayValue ?? k.clock?.value ?? ""}`,
        minute,
        penalty: k.type?.type === "penalty---scored",
      };
    });
}

/** Partido de un calendario de ESPN → fila de la agenda, desde el punto de vista de Cristiano. */
export function fixtureFromEspn(teamId: string, e: any): PromesaFixture | null {
  const c = e?.competitions?.[0];
  const sides = c?.competitors ?? [];
  const me = sides.find((x: any) => x?.team?.id === teamId);
  const rival = sides.find((x: any) => x?.team?.id !== teamId);
  if (!e?.id || !e?.date || !me || !rival) return null;
  const slug = String(e.league?.slug ?? "");
  if (!slug || /friendly/.test(slug)) return null; // los amistosos no cuentan
  return {
    fixture_id: Number(e.id),
    league_slug: slug,
    kickoff: new Date(e.date).toISOString(),
    team: CR7_TEAMS.find((x) => x.id === teamId)?.name ?? String(me.team.displayName ?? ""),
    opponent: String(rival.team.displayName ?? ""),
    opponent_logo: rival.team.logos?.[0]?.href ?? rival.team.logo ?? null,
    competition: String(e.league?.name ?? e.league?.abbreviation ?? ""),
    home: me.homeAway === "home",
  };
}

/** ¿Ha terminado este partido según ESPN? */
export const espnCompleted = (e: any) => e?.competitions?.[0]?.status?.type?.completed === true;

const espnLogo = (id: number) => `https://a.espncdn.com/combiner/i?img=/i/teamlogos/soccer/500/${id}.png&w=96&h=96`;
/**
 * Goles de carrera por equipo a fecha de corte (fuentes públicas: ESPN, Wikipedia, olympics.com;
 * 992 en total). Los goles registrados después del corte se suman a su equipo automáticamente.
 */
export const CAREER_CUTOFF = "2026-12-31T23:59:59Z";
export const CAREER = [
  { team: "Real Madrid", goals: 450, logo: espnLogo(86), years: "2009–2018", note: "451 según el club" },
  { team: "Portugal", goals: 146, logo: "https://a.espncdn.com/combiner/i?img=/i/teamlogos/countries/500/por.png&w=96&h=96", years: "2003–", note: null },
  { team: "Manchester United", goals: 145, logo: espnLogo(360), years: "2003–2009 · 2021–2022", note: null },
  { team: "Al-Nassr", goals: 145, logo: espnLogo(817), years: "2023–", note: "144 en algunos conteos" },
  { team: "Juventus", goals: 101, logo: espnLogo(111), years: "2018–2021", note: null },
  { team: "Sporting CP", goals: 5, logo: espnLogo(2250), years: "2002–2003", note: null },
] as const;

/** Goles de carrera por competición a fecha de corte (Wikipedia, 992 goles). */
export const HIST_COMPETITIONS: [string, number][] = [
  ["LaLiga", 311], ["Champions League", 141], ["Saudi Pro League", 115], ["Premier League", 103], ["Serie A", 81],
  ["Eliminatorias (Mundial y Euro)", 82], ["Torneos de selecciones", 42], ["Copas y supercopas", 58],
  ["Champions asiática y árabe", 23], ["Amistosos de selección", 22], ["Otras", 14],
];
/** Rivales a los que más goles ha marcado (Wikipedia, 992 goles). */
export const HIST_OPPONENTS: [string, number][] = [
  ["Sevilla", 27], ["Atlético de Madrid", 25], ["Getafe", 23], ["Barcelona", 20], ["Celta de Vigo", 20],
  ["Athletic Club", 17], ["Málaga", 17], ["Espanyol", 15], ["Real Sociedad", 15], ["Valencia", 15],
];
/** Goles por año natural, 2002–2026 (Wikipedia, 992 goles). */
export const HIST_YEARS: [number, number][] = [
  [2002, 5], [2003, 1], [2004, 13], [2005, 15], [2006, 25], [2007, 34], [2008, 35], [2009, 30], [2010, 48],
  [2011, 60], [2012, 63], [2013, 69], [2014, 61], [2015, 57], [2016, 55], [2017, 53], [2018, 49], [2019, 39],
  [2020, 44], [2021, 47], [2022, 16], [2023, 54], [2024, 43], [2025, 41], [2026, 35],
];
/** Goles de carrera por tramo de minuto (theroadto1000goals.com; 986 goles con minuto registrado). */
export const HIST_MINUTES = [119, 144, 167, 150, 169, 229, 8];
const COMP_ALIASES: [RegExp, string][] = [
  [/saudi pro/i, "Saudi Pro League"], [/champions league elite|champions league two|arab club/i, "Champions asiática y árabe"],
  [/uefa champions/i, "Champions League"], [/qualif|eliminator/i, "Eliminatorias (Mundial y Euro)"],
  [/world cup|mundial|nations|euro/i, "Torneos de selecciones"], [/king|cup|copa|super/i, "Copas y supercopas"],
];
const compLabel = (c: string | null) => COMP_ALIASES.find(([re]) => re.test(c ?? ""))?.[1] ?? "Otras";

const MONTHS_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];

/** Cifras de Cristiano: carrera por equipo (corte + goles nuevos) y detalle de los goles registrados. */
export function cr7Stats(goals: PromesaGoal[], now = Date.now()) {
  const after = goals.filter((g) => g.scored_at > CAREER_CUTOFF);
  const career = CAREER.map((c) => ({
    ...c,
    goals: c.goals + after.filter((g) => (c.team === "Portugal" ? g.team === "Portugal" : g.team === c.team)).length,
  }));
  const total = career.reduce((a, c) => a + c.goals, 0);
  const portugal = career.find((c) => c.team === "Portugal")!.goals;
  const year = new Date(now).getUTCFullYear();
  const inYear = (y: number) => goals.filter((g) => new Date(g.scored_at).getUTCFullYear() === y);
  const season = inYear(year).length ? inYear(year) : inYear(year - 1);
  const seasonYear = inYear(year).length ? year : year - 1;
  const count = <K extends string>(keys: K[]) => {
    const m = new Map<K, number>();
    for (const k of keys) m.set(k, (m.get(k) ?? 0) + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  const byMatch = count(season.map((g) => String(g.fixture_id ?? g.scored_at.slice(0, 10))));
  const bands = [
    { label: "1'–15'", from: 0, to: 15 }, { label: "16'–30'", from: 16, to: 30 }, { label: "31'–45'+", from: 31, to: 45 },
    { label: "46'–60'", from: 46, to: 60 }, { label: "61'–75'", from: 61, to: 75 }, { label: "76'–90'+", from: 76, to: 90 },
    { label: "Prórroga", from: 91, to: 200 },
  ];
  const sumInto = (base: [string, number][], keys: string[]) => {
    const m = new Map(base);
    for (const k of keys) if (m.has(k)) m.set(k, m.get(k)! + 1);
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  };
  return {
    total,
    clubs: total - portugal,
    portugal,
    career,
    seasonYear,
    season: season.length,
    penalties: season.filter((g) => g.penalty).length,
    matches: byMatch.length,
    braces: byMatch.filter(([, n]) => n === 2).length,
    hatTricks: byMatch.filter(([, n]) => n >= 3).length,
    byCompetition: count(season.map((g) => g.competition || "Otras")),
    byMonth: MONTHS_SHORT.map((m, i) => ({
      month: m,
      goals: season.filter((g) => new Date(g.scored_at).getUTCMonth() === i).length,
    })),
    byMinute: bands.map((b) => ({
      label: b.label,
      goals: season.filter((g) => g.minute != null && g.minute >= b.from && g.minute <= b.to).length,
    })),
    victims: count(season.map((g) => g.opponent || "?")).slice(0, 5),
    allTime: {
      byMinute: bands.map((b, i) => ({
        label: b.label,
        goals: HIST_MINUTES[i] + after.filter((g) => g.minute != null && g.minute >= b.from && g.minute <= b.to).length,
      })),
      byCompetition: sumInto(HIST_COMPETITIONS, after.map((g) => compLabel(g.competition))),
      victims: sumInto(HIST_OPPONENTS, after.map((g) => g.opponent ?? "")),
      byYear: (() => {
        const m = new Map(HIST_YEARS);
        for (const g of after) {
          const y = new Date(g.scored_at).getUTCFullYear();
          m.set(y, (m.get(y) ?? 0) + 1);
        }
        return [...m.entries()].sort((a, b) => a[0] - b[0]);
      })(),
    },
  };
}

/** Id de un video de YouTube a partir de su enlace (watch, youtu.be, shorts, embed, live). */
export function youtubeId(url: string): string | null {
  return /(?:youtu\.be\/|[?&]v=|shorts\/|embed\/|live\/)([\w-]{11})/.exec(url)?.[1] ?? null;
}
