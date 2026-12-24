// Fechas y estados de partido en la hora local del teléfono.
import type { Fixture } from './api';

const LIVE = new Set(['1H', '2H', 'HT', 'ET', 'BT', 'P', 'LIVE', 'INT']);
const DONE = new Set(['FT', 'AET', 'PEN']);
export type MatchState = 'live' | 'done' | 'pre' | 'off';

export function matchState(f: Pick<Fixture, 'status_short'>): MatchState {
  if (LIVE.has(f.status_short)) return 'live';
  if (DONE.has(f.status_short)) return 'done';
  if (['NS', 'TBD'].includes(f.status_short)) return 'pre';
  return 'off'; // aplazado, suspendido, cancelado…
}

const STATUS: Record<string, string> = {
  HT: 'Descanso',
  FT: 'Final',
  AET: 'Final (prórroga)',
  PEN: 'Final (penales)',
  PST: 'Aplazado',
  CANC: 'Cancelado',
  SUSP: 'Suspendido',
  ABD: 'Abandonado',
  TBD: 'Por confirmar',
  NS: '',
  INT: 'Interrumpido',
  BT: 'Pausa',
  P: 'Penales',
  ET: 'Prórroga',
};

export function statusLabel(f: Fixture) {
  const s = matchState(f);
  if (s === 'live') return f.status_short === 'HT' ? 'Descanso' : f.elapsed != null ? `${f.elapsed}'` : 'En vivo';
  if (s === 'pre') return time(f.kickoff_at);
  return STATUS[f.status_short] ?? f.status_long ?? f.status_short;
}

export const time = (iso: string) => new Date(iso).toLocaleTimeString('es', { hour: '2-digit', minute: '2-digit' });
export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export function dayLabel(d: Date, today = new Date()) {
  const diff = Math.round((new Date(dayKey(d)).getTime() - new Date(dayKey(today)).getTime()) / 86400000);
  if (diff === 0) return 'Hoy';
  if (diff === -1) return 'Ayer';
  if (diff === 1) return 'Mañana';
  return d.toLocaleDateString('es', { weekday: 'short', day: 'numeric' });
}
export function ago(iso: string, now = Date.now()) {
  const m = Math.max(0, Math.round((now - Date.parse(iso)) / 60000));
  if (m < 1) return 'ahora';
  if (m < 60) return `hace ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `hace ${h} h`;
  return new Date(iso).toLocaleDateString('es', { day: 'numeric', month: 'short' });
}
export const pct = (v: number | null | undefined) => (v == null ? '—' : `${Math.round(v)}%`); // la API ya da 0–100
export const num = (v: number | null | undefined, d = 2) => (v == null ? '—' : v.toFixed(d));

const CATEGORY: Record<string, string> = {
  futbol: 'Fútbol',
  f1: 'Fórmula 1',
  nba: 'NBA',
  tenis: 'Tenis',
  nfl: 'NFL',
  motogp: 'MotoGP',
  mlb: 'MLB',
  boxeo: 'Boxeo',
  'otros-deportes': 'Otros deportes',
  historias: 'Historias',
};
/** Nombre legible de una categoría del portal ("otros-deportes" → "Otros deportes"). */
export const categoryName = (slug: string) =>
  CATEGORY[slug] ?? slug.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
