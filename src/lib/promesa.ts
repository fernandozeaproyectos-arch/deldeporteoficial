// La promesa de Kelbys: no se corta el pelo hasta que Cristiano Ronaldo llegue a 1.000 goles.
// Lógica pura (sin red ni base de datos) compartida por la web, el admin y la sincronización.

export const CR7_PLAYER_ID = 874;
/** Equipos de Cristiano en API-Football v3: Al-Nassr y Portugal. */
export const CR7_TEAMS = [
  { id: 2939, name: "Al-Nassr" },
  { id: 27, name: "Portugal" },
] as const;
export const PROMESA_PATH = "/proyectos/la-promesa-de-kelbys";

export type PromesaFixture = {
  fixture_id: number;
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

type ApiEvent = {
  time?: { elapsed?: number | null; extra?: number | null };
  team?: { id?: number; name?: string };
  player?: { id?: number | null };
  type?: string;
  detail?: string;
  comments?: string | null;
};

/**
 * Goles de Cristiano en la lista de eventos de un partido. Cuentan los goles normales y de
 * penalti; quedan fuera autogoles, penaltis fallados, tandas de penaltis y goles anulados por el VAR.
 */
export function goalsFromEvents(fixtureId: number, events: ApiEvent[]) {
  const mine = events.filter((e) => e.player?.id === CR7_PLAYER_ID);
  const cancelled = new Set(
    mine
      .filter((e) => e.type === "Var" && /goal (cancelled|disallowed)/i.test(e.detail ?? ""))
      .map((e) => e.time?.elapsed ?? -1),
  );
  return mine
    .filter(
      (e) =>
        e.type === "Goal" &&
        (e.detail === "Normal Goal" || e.detail === "Penalty") &&
        !/shootout/i.test(e.comments ?? "") &&
        !cancelled.has(e.time?.elapsed ?? -1),
    )
    .map((e) => {
      const minute = (e.time?.elapsed ?? 0) + (e.time?.extra ?? 0);
      return {
        event_key: `${fixtureId}-${e.time?.elapsed ?? 0}-${e.time?.extra ?? 0}-${e.detail === "Penalty" ? "p" : "g"}`,
        minute,
        penalty: e.detail === "Penalty",
        teamId: e.team?.id ?? null,
      };
    });
}

/** Partido de la API → fila de la agenda de la promesa, desde el punto de vista de Cristiano. */
export function fixtureFor(teamId: number, raw: any): PromesaFixture | null {
  const f = raw?.fixture, t = raw?.teams, l = raw?.league;
  if (!f?.id || !f?.timestamp || !t?.home || !t?.away) return null;
  const home = t.home.id === teamId;
  const me = home ? t.home : t.away;
  const rival = home ? t.away : t.home;
  if (me?.id !== teamId) return null;
  return {
    fixture_id: Number(f.id),
    kickoff: new Date(f.timestamp * 1000).toISOString(),
    team: CR7_TEAMS.find((x) => x.id === teamId)?.name ?? String(me.name ?? ""),
    opponent: String(rival?.name ?? ""),
    opponent_logo: rival?.logo ?? null,
    competition: String(l?.name ?? ""),
    home,
  };
}
