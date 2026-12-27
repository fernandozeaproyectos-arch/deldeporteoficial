/**
 * Fútbol (API-Football v3) — capa compartida.
 *
 * El frontend NUNCA llama a API-Football: solo lee la tabla
 * `football_fixtures` de Supabase, que alimenta el hook servidor
 * `/api/public/hooks/sync-live-football`.
 */
import { locale, tr } from "@/lib/i18n/core";
import { useEffect, useState } from "react";
import { LIVE_DATA_EXPIRY_MS, isAwaitingKickoffConfirmation } from "./football-refresh-policy";

/** Ligas autorizadas (league_id de API-Football v3). */
export const ALLOWED_LEAGUES: Record<number, string> = {
  // Clubes
  262: "Liga MX",
  253: "MLS",
  2: "UEFA Champions League",
  3: "UEFA Europa League",
  140: "LaLiga",
  39: "Premier League",
  78: "Bundesliga",
  61: "Ligue 1",
  135: "Serie A",
  128: "Liga Profesional Argentina",
  239: "Primera A Colombia",
  // Selecciones
  1: "Copa Mundial de la FIFA",
  4: "Eurocopa",
  9: "Copa América",
  22: "Copa Oro Concacaf",
  5: "UEFA Nations League",
  536: "Concacaf Nations League",
  29: "Eliminatorias CAF",
  30: "Eliminatorias AFC",
  31: "Eliminatorias Concacaf",
  32: "Eliminatorias UEFA",
  34: "Eliminatorias Conmebol",
  37: "Repesca intercontinental",
};

export const ALLOWED_LEAGUE_IDS = Object.keys(ALLOWED_LEAGUES).map(Number);

export interface Fixture {
  fixture_id: number;
  league_id: number;
  league_name: string;
  league_logo: string | null;
  country: string | null;
  season: number | null;
  round: string | null;
  kickoff_at: string;
  status_short: string;
  status_long: string | null;
  elapsed: number | null;
  home_team_name: string;
  home_team_logo: string | null;
  away_team_name: string;
  away_team_logo: string | null;
  home_score: number | null;
  away_score: number | null;
  venue: string | null;
  updated_at: string;
  finished_at?: string | null;
}

export const LIVE_STATUSES = ["1H", "HT", "2H", "ET", "BT", "P", "LIVE"];
export const FINISHED_STATUSES = ["FT", "AET", "PEN"];
export const CANCELLED_STATUSES = ["PST", "CANC", "ABD", "SUSP", "INT", "TBD"];

export const STATUS_LABEL: Record<string, string> = {
  NS: "Próximamente",
  TBD: "Horario por confirmar",
  "1H": "Primer tiempo",
  HT: "Medio tiempo",
  "2H": "Segundo tiempo",
  ET: "Tiempo extra",
  BT: "Descanso T. extra",
  P: "Penales",
  INT: "Interrumpido",
  SUSP: "Suspendido",
  FT: "Finalizado",
  AET: "Finalizado (T. extra)",
  PEN: "Finalizado (penales)",
  PST: "Pospuesto",
  CANC: "Cancelado",
  ABD: "Abandonado",
};

export const isLive = (f: Fixture) => LIVE_STATUSES.includes(f.status_short);
export const isFinished = (f: Fixture) => FINISHED_STATUSES.includes(f.status_short);
export const isUpcoming = (f: Fixture) =>
  f.status_short === "NS" || f.status_short === "TBD";

/** Texto corto para la píldora de estado. */
export function statusText(f: Fixture): string {
  if (isLive(f)) {
    if (f.status_short === "HT") return tr("MEDIO TIEMPO");
    if (f.status_short === "P") return tr("PENALES");
    return f.elapsed != null ? tr("EN VIVO · {0}'", [f.elapsed]) : tr("EN VIVO");
  }
  return tr(STATUS_LABEL[f.status_short] ?? f.status_long ?? f.status_short);
}

/* ───────────── Tablero compartido (ticker, /en-vivo, /resultados, coberturas) ───────────── */

export type BoardState = "prox" | "live" | "fin";

/** PROX desde 10 min antes del inicio. */
export const PROX_LEAD_MS = 10 * 60_000;
/** Si sigue NS, PROX se mantiene hasta 30 min después de la hora programada. */
export const PROX_GRACE_MS = 30 * 60_000;
/** FIN permanece 10 min en el tablero. */
export const FIN_WINDOW_MS = 10 * 60_000;

/** Instante real de finalización (se guarda una sola vez). */
export function finishedAt(f: Fixture): number | null {
  const iso = f.finished_at ?? f.updated_at;
  const t = iso ? new Date(iso).getTime() : NaN;
  return Number.isFinite(t) ? t : null;
}

/** Estado visible en el tablero, o null si el partido no debe mostrarse. */
export function boardState(f: Fixture, now: number = Date.now()): BoardState | null {
  // Un partido "en vivo" congelado más de 20 min deja de mostrarse como tal.
  if (isLive(f)) return isUnconfirmed(f, now) ? null : "live";
  if (isFinished(f)) {
    const end = finishedAt(f);
    if (end == null) return null;
    return now - end <= FIN_WINDOW_MS ? "fin" : null;
  }
  if (f.status_short === "NS") {
    if (isAwaitingKickoffConfirmation(f, now, PROX_GRACE_MS)) return null;
    const ko = new Date(f.kickoff_at).getTime();
    if (!Number.isFinite(ko)) return null;
    if (now >= ko - PROX_LEAD_MS && now <= ko + PROX_GRACE_MS) return "prox";
  }
  return null;
}

/** Texto corto del tablero para cada estado. */
export function boardLabel(f: Fixture, state: BoardState, stale = false): string {
  if (state === "prox") return tr("PROX");
  if (state === "fin") return tr("FIN");
  if (f.status_short === "HT" || f.status_short === "BT") return tr("DESCANSO");
  if (f.status_short === "P") return tr("PENALES");
  // Si el dato está demorado no presentamos el minuto como información reciente.
  if (stale) return tr("EN VIVO");
  return f.elapsed != null ? tr("EN VIVO · {0}'", [f.elapsed]) : tr("EN VIVO");
}

/** Prioridad de competiciones: Liga MX, Champions, LaLiga, Premier League. */
export const LEAGUE_PRIORITY = [262, 2, 140, 39];

/** Ligas prioritarias: marcan el ritmo de actualización (5 min). */
export const TOP_LEAGUE_IDS = LEAGUE_PRIORITY;

const STATE_ORDER: Record<BoardState, number> = { live: 0, prox: 1, fin: 2 };

export function leaguePriority(leagueId: number): number {
  const i = LEAGUE_PRIORITY.indexOf(leagueId);
  return i === -1 ? LEAGUE_PRIORITY.length : i;
}

/** Primero los partidos en vivo; por estado, prioridad de liga y hora. */
export function compareBoard(a: Fixture, b: Fixture, now: number = Date.now()): number {
  const sa = STATE_ORDER[boardState(a, now) ?? "fin"];
  const sb = STATE_ORDER[boardState(b, now) ?? "fin"];
  if (sa !== sb) return sa - sb;
  const pa = leaguePriority(a.league_id);
  const pb = leaguePriority(b.league_id);
  if (pa !== pb) return pa - pb;
  return a.kickoff_at.localeCompare(b.kickoff_at);
}

/** Partidos del tablero (PROX + en vivo + FIN reciente), ya ordenados. */
export function boardFixtures(list: Fixture[], now: number = Date.now()): Fixture[] {
  return list.filter((f) => boardState(f, now) !== null).sort((a, b) => compareBoard(a, b, now));
}

/** Un partido activo se considera demorado tras 12 min sin actualizarse. */
export const STALE_MS = 12 * 60_000;

/**
 * Más de 20 min sin actualizar: el dato ya no se presenta como "en vivo".
 * El partido sale del tablero y aparece en Resultados como pendiente de
 * confirmación. Nunca se infiere un resultado final.
 */
export const UNCONFIRMED_MS = LIVE_DATA_EXPIRY_MS;

export function isUnconfirmed(f: Fixture, now: number = Date.now()): boolean {
  if (!isLive(f)) return false;
  const t = f.updated_at ? new Date(f.updated_at).getTime() : NaN;
  if (!Number.isFinite(t)) return true;
  return now - t > UNCONFIRMED_MS;
}

/** Partidos activos con datos congelados: "Datos pendientes de confirmación". */
export function unconfirmedFixtures(list: Fixture[], now: number = Date.now()): Fixture[] {
  return list.filter((f) => isUnconfirmed(f, now));
}

/** No inventar el inicio, el minuto ni el resultado cuando la fuente se congela. */
export function pendingBoardFixtures(list: Fixture[], now: number = Date.now()): Fixture[] {
  return list.filter((f) => isUnconfirmed(f, now) || isAwaitingKickoffConfirmation(f, now, PROX_GRACE_MS));
}

/**
 * Retraso POR PARTIDO: usa el `updated_at` individual, de modo que la
 * actualización de otro encuentro nunca oculta que éste lleva congelado.
 */
export function isStale(f: Fixture, now: number = Date.now()): boolean {
  if (!isLive(f)) return false;
  const t = f.updated_at ? new Date(f.updated_at).getTime() : NaN;
  if (!Number.isFinite(t)) return true;
  return now - t > STALE_MS;
}

export type HeaderState = "live" | "prox" | "fin" | null;

/** Estado del indicador dinámico del encabezado/ticker. */
export function headerState(list: Fixture[], now: number = Date.now()): HeaderState {
  const board = list.filter((f) => boardState(f, now) !== null);
  if (board.some(isLive)) return "live";
  if (board.some((f) => boardState(f, now) === "prox")) return "prox";
  if (board.some((f) => boardState(f, now) === "fin")) return "fin";
  return null;
}

export const HEADER_LABEL: Record<"live" | "prox" | "fin", string> = {
  live: "En vivo",
  prox: "Próximamente",
  fin: "Final",
};

/** Zona horaria del lector (fallback CDMX). Solo en el cliente. */
export function useUserTimeZone(): string | null {
  const [tz, setTz] = useState<string | null>(null);
  useEffect(() => {
    setTz(Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Mexico_City");
  }, []);
  return tz;
}

export function formatKickoff(iso: string, timeZone: string, withDate = true): string {
  return new Intl.DateTimeFormat(locale(), {
    ...(withDate ? { weekday: "short", day: "numeric", month: "short" } : {}),
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone,
  }).format(new Date(iso));
}
