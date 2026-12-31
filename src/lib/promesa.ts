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

/** Meses que se pueden apostar: del actual a 12 meses vista. */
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
  const m = /^(\d+)'(?:\+(\d+)')?/.exec(display ?? "");
  return m ? Number(m[1]) + Number(m[2] ?? 0) : null;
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
