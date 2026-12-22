/**
 * API-Sports fixtures → rows the Analytics engine can trust. Pure: no network, no database.
 * Raw provider data stays on the server; see docs/api-sports-autorizacion.md.
 */
import { ANALYTICS_LEAGUES, type Match } from "./football";

export type FixtureState = "scheduled" | "live" | "final" | "extra" | "postponed" | "void";
const STATES: Record<string, FixtureState> = {
  TBD: "scheduled", NS: "scheduled",
  "1H": "live", HT: "live", "2H": "live", ET: "live", BT: "live", P: "live", LIVE: "live", INT: "live", SUSP: "live",
  FT: "final", AET: "extra", PEN: "extra",
  PST: "postponed",
  // Awarded and walkover scores were not played: they never count as performance.
  CANC: "void", ABD: "void", AWD: "void", WO: "void",
};
export const fixtureState = (status: string): FixtureState | null => STATES[status] ?? null;

export type Phase = "apertura" | "clausura" | "knockout" | "regular";
/** Calendar-year leagues play two tournaments inside one provider season. */
export function phaseOf(round: string | null | undefined): Phase {
  const r = (round ?? "").toLowerCase();
  if (/final|play-?off|knockout|round of|quarter|semi|reclasif|repechaje|play-?in/.test(r)) return "knockout";
  if (/apertura|1st phase/.test(r)) return "apertura";
  if (/clausura|2nd phase/.test(r)) return "clausura";
  return "regular";
}

export type ProviderRow = {
  fixture_id: number;
  league_id: number;
  season: number;
  round: string | null;
  phase: Phase;
  kickoff_at: string;
  status_short: string;
  state: FixtureState;
  home_team_id: number;
  away_team_id: number;
  home_team_name: string;
  away_team_name: string;
  /** Score after 90 minutes; null until it is known. Extra time and penalties are left out. */
  home_regulation: number | null;
  away_regulation: number | null;
  half_home: number | null;
  half_away: number | null;
};
export type Normalized = { ok: true; row: ProviderRow } | { ok: false; id: number | null; reason: string };

const goals = (v: unknown): number | null => (Number.isInteger(v) && (v as number) >= 0 ? (v as number) : null);
const positive = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) > 0;

/** Anything doubtful is rejected with its reason instead of being repaired by guesswork. */
export function normalizeFixture(raw: any): Normalized {
  const f = raw?.fixture, l = raw?.league, t = raw?.teams, s = raw?.score;
  const id = positive(f?.id) ? f.id : null;
  const no = (reason: string): Normalized => ({ ok: false, id, reason });
  if (id === null) return no("sin identificador");
  if (!ANALYTICS_LEAGUES.some((x) => x.id === l?.id)) return no("competición no admitida");
  if (!Number.isInteger(l.season)) return no("sin temporada");
  if (!positive(t?.home?.id) || !positive(t?.away?.id) || t.home.id === t.away.id) return no("equipos no válidos");
  if (!t.home.name || !t.away.name) return no("equipo sin nombre");
  if (!positive(f.timestamp)) return no("sin fecha");
  const status = String(f.status?.short ?? "");
  const state = fixtureState(status);
  if (!state) return no(`estado desconocido: ${status || "vacío"}`);

  let home: number | null = null, away: number | null = null, halfHome: number | null = null, halfAway: number | null = null;
  if (state === "final" || state === "extra") {
    home = goals(s?.fulltime?.home);
    away = goals(s?.fulltime?.away);
    if (home === null || away === null) return no("terminado sin marcador de los 90 minutos");
    if (state === "final" && (goals(raw?.goals?.home) !== home || goals(raw?.goals?.away) !== away)) return no("marcadores contradictorios");
    halfHome = goals(s?.halftime?.home);
    halfAway = goals(s?.halftime?.away);
    // A half-time score above the final one is a provider error: keep the match, drop the half.
    if (halfHome === null || halfAway === null || halfHome > home || halfAway > away) halfHome = halfAway = null;
  }
  return {
    ok: true,
    row: {
      fixture_id: id, league_id: l.id, season: l.season, round: l.round ?? null, phase: phaseOf(l.round),
      kickoff_at: new Date(f.timestamp * 1000).toISOString(), status_short: status, state,
      home_team_id: t.home.id, away_team_id: t.away.id, home_team_name: t.home.name, away_team_name: t.away.name,
      home_regulation: home, away_regulation: away, half_home: halfHome, half_away: halfAway,
    },
  };
}

export type UpdatePlan = {
  insert: ProviderRow[];
  update: ProviderRow[];
  /** Finished matches whose score changed afterwards. They are applied and must be logged. */
  corrected: Array<{ fixture_id: number; before: string; after: string }>;
  /** Contradictions a person should look at; nothing is written for them. */
  review: Array<{ fixture_id: number; reason: string }>;
  unchanged: number;
  /** Only these competitions need their indicators recalculated. */
  recalculate: number[];
};
const done = (r: ProviderRow) => r.state === "final" || r.state === "extra";
const score = (r: ProviderRow) => `${r.home_regulation}-${r.away_regulation}`;

/** Compares what arrived with what is stored. Running it twice with the same data changes nothing. */
export function planUpdate(stored: readonly ProviderRow[], incoming: readonly ProviderRow[]): UpdatePlan {
  const known = new Map(stored.map((r) => [r.fixture_id, r]));
  const plan: UpdatePlan = { insert: [], update: [], corrected: [], review: [], unchanged: 0, recalculate: [] };
  const touched = new Set<number>();
  for (const row of new Map(incoming.map((r) => [r.fixture_id, r])).values()) {
    const old = known.get(row.fixture_id);
    if (!old) {
      plan.insert.push(row);
      if (done(row)) touched.add(row.league_id);
      continue;
    }
    if (old.league_id !== row.league_id || old.home_team_id !== row.home_team_id || old.away_team_id !== row.away_team_id) {
      plan.review.push({ fixture_id: row.fixture_id, reason: "cambió de equipos o de competición" });
      continue;
    }
    if (done(old) && !done(row) && row.state !== "void") {
      plan.review.push({ fixture_id: row.fixture_id, reason: `terminado que vuelve a ${row.status_short}` });
      continue;
    }
    const keys = Object.keys(row) as Array<keyof ProviderRow>;
    if (keys.every((k) => (k === "kickoff_at" ? Date.parse(old[k]) === Date.parse(row[k]) : old[k] === row[k]))) {
      plan.unchanged++;
      continue;
    }
    if (done(old) && done(row) && score(old) !== score(row))
      plan.corrected.push({ fixture_id: row.fixture_id, before: score(old), after: score(row) });
    if (done(old) || done(row)) touched.add(row.league_id);
    plan.update.push(row);
  }
  plan.recalculate = [...touched].sort((a, b) => a - b);
  return plan;
}

/** The engine compares 90-minute results, so a match decided later counts with its regulation score. */
export function toMatch(row: ProviderRow, updatedAt: string): Match {
  return {
    fixture_id: row.fixture_id, league_id: row.league_id, season: row.season, kickoff_at: row.kickoff_at,
    status_short: done(row) ? "FT" : row.status_short,
    home_team_id: row.home_team_id, away_team_id: row.away_team_id,
    home_team_name: row.home_team_name, away_team_name: row.away_team_name,
    home_score: row.home_regulation, away_score: row.away_regulation,
    half_home: row.half_home, half_away: row.half_away, updated_at: updatedAt,
  };
}

/** Finished matches that should have a result by now and do not. */
export function overdue(rows: readonly ProviderRow[], now: number, graceHours = 6): ProviderRow[] {
  return rows.filter((r) => (r.state === "scheduled" || r.state === "live") && now - Date.parse(r.kickoff_at) > graceHours * 3_600_000);
}
