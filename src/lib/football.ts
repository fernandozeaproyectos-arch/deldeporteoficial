/**
 * Fútbol (API-Football v3) — capa compartida.
 *
 * El frontend NUNCA llama a API-Football: solo lee la tabla
 * `football_fixtures` de Supabase, que alimenta el hook servidor
 * `/api/public/hooks/sync-live-football`.
 */
import { useEffect, useState } from "react";

/** Ligas autorizadas (league_id de API-Football v3). */
export const ALLOWED_LEAGUES: Record<number, string> = {
  // Clubes
  262: "Liga MX",
  253: "MLS",
  2: "UEFA Champions League",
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
    if (f.status_short === "HT") return "MEDIO TIEMPO";
    if (f.status_short === "P") return "PENALES";
    return f.elapsed != null ? `EN VIVO · ${f.elapsed}'` : "EN VIVO";
  }
  return STATUS_LABEL[f.status_short] ?? f.status_long ?? f.status_short;
}

/** Zona horaria del lector (fallback CDMX). Solo en el cliente. */
export function useUserTimeZone(): string | null {
  const [tz, setTz] = useState<string | null>(null);
  useEffect(() => {
    setTz(Intl.DateTimeFormat().resolvedOptions().timeZone || "America/Mexico_City");
  }, []);
  return tz;
}

export function formatKickoff(iso: string, timeZone: string, withDate = true): string {
  return new Intl.DateTimeFormat("es-MX", {
    ...(withDate ? { weekday: "short", day: "numeric", month: "short" } : {}),
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
    timeZone,
  }).format(new Date(iso));
}
