import { isPriorityContext } from "./editorial-context";
// ─────────────────────────────────────────────────────────────────────────────
// PRESUPUESTO DIARIO DE LLAMADAS DE IA REPARTIDO POR FRANJAS HORARIAS
// (hora de Ciudad de México). Máximo 8 al día, una por ejecución del cron.
// Las llamadas no usadas se conservan para las franjas siguientes del día.
// Las llamadas 7 y 8 quedan reservadas a temas prioritarios.
// ─────────────────────────────────────────────────────────────────────────────

export const AI_CALLS_PER_DAY = 8;
export const AI_CALLS_GENERAL = 6;

/** Tope ACUMULADO permitido según la hora de Ciudad de México. */
export function cumulativeBudget(hourMx: number): number {
  if (hourMx >= 18) return 8;
  if (hourMx >= 14) return 6;
  if (hourMx >= 10) return 4;
  if (hourMx >= 6) return 2;
  // Madrugada (00:00–05:59): sólo el presupuesto inicial del nuevo día.
  return 2;
}

/** Hora actual (0–23) en Ciudad de México. */
export function mexicoHour(now: Date = new Date()): number {
  return Number(
    new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Mexico_City",
      hour: "2-digit",
      hour12: false,
    }).format(now),
  ) % 24;
}

export type BudgetBlock =
  | "allowed"
  | "skipped_daily_cap"
  | "skipped_hour_budget"
  | "skipped_reserved_call";

export interface BudgetDecision {
  allowed: boolean;
  reason?: Exclude<BudgetBlock, "allowed">;
  /** Tope acumulado de la franja horaria. */
  budget: number;
}

/**
 * ¿Puede este ciclo gastar la siguiente llamada del día?
 * `priority` sólo debe ser true para América, Chivas, Real Madrid, Barcelona,
 * Champions en jornada activa o los jugadores prioritarios configurados.
 */
export function canSpendAiCall(
  usedToday: number,
  priority: boolean,
  opts: { hourMx?: number } = {},
): BudgetDecision {
  const hour = opts.hourMx ?? mexicoHour();
  const budget = cumulativeBudget(hour);
  if (usedToday >= AI_CALLS_PER_DAY) return { allowed: false, reason: "skipped_daily_cap", budget };
  if (usedToday >= AI_CALLS_GENERAL && !priority) {
    return { allowed: false, reason: "skipped_reserved_call", budget };
  }
  if (usedToday >= budget) return { allowed: false, reason: "skipped_hour_budget", budget };
  return { allowed: true, budget };
}

// ── Temas admitidos en las llamadas reservadas (7 y 8) ──────────────────────

function norm(text: string): string {
  return ` ${String(text ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()} `;
}

const RESERVED_CLUBS =
  /\b(club america|america|americanistas?|aguilas del america|chivas|guadalajara|rebano sagrado|real madrid|madridistas?|merengues?|barcelona|barca|blaugranas?)\b/;
const RESERVED_PLAYERS =
  /\b(mbappe|messi|cristiano ronaldo|cristiano|cr7|lamine yamal|yamal|bellingham|haaland|vinicius|vini jr|harry kane|dembele|luis diaz|lucho diaz)\b/;
const CHAMPIONS = /\b(champions league|champions|liga de campeones)\b/;

/**
 * ¿El candidato puede usar la llamada 7 u 8? Una nota normal de F1, MotoGP,
 * NFL u otra categoría NO puede.
 */
export function isReservedPriority(
  text: string,
  opts: { championsFixtures?: string[]; now?: number } = {},
): boolean {
  // Contexto obligatorio: femenil, filiales, juveniles o baloncesto nunca.
  if (!isPriorityContext(text, opts)) return false;
  const t = norm(text);
  if (RESERVED_CLUBS.test(t) || RESERVED_PLAYERS.test(t)) return true;
  if (CHAMPIONS.test(t)) {
    const now = opts.now ?? Date.now();
    const times = (opts.championsFixtures ?? [])
      .map((f) => Date.parse(f))
      .filter((n) => Number.isFinite(n));
    // Jornada activa: algún partido en una ventana de ±36 horas.
    return times.some((ts) => Math.abs(now - ts) <= 36 * 3_600_000);
  }
  return false;
}
