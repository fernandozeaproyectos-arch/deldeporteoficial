// Cliente de la API pública de DelDeporte (solo lectura). La app nunca llama a
// proveedores deportivos ni usa claves privadas: todo pasa por el portal.
const BASE = (process.env.EXPO_PUBLIC_API_URL || 'https://deldeporte.com').replace(/\/$/, '');
export const SITE = BASE;

export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
    public offline = false,
  ) {
    super(message);
  }
}

async function get<T>(path: string, params: Record<string, string | number | undefined> = {}) {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') qs.set(k, String(v));
  const url = `${BASE}${path}${qs.size ? `?${qs}` : ''}`;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 15000);
  let res: Response;
  try {
    res = await fetch(url, { headers: { Accept: 'application/json' }, signal: ctrl.signal });
  } catch {
    throw new ApiError('No hay conexión con DelDeporte.', 0, true);
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) {
    let msg = `El servidor respondió ${res.status}.`;
    try {
      const j = await res.json();
      if (typeof j?.error?.message === 'string') msg = j.error.message;
    } catch {
      // cuerpo sin JSON: se usa el mensaje genérico
    }
    throw new ApiError(msg, res.status);
  }
  return (await res.json()) as T;
}

// ── Tipos (forma real de la API del portal) ─────────────────────────────────
export type Article = {
  id: string;
  slug: string;
  title: string;
  excerpt?: string;
  content?: string;
  category: string;
  image_url: string | null;
  author?: string;
  published_at: string;
  article_type?: string;
  video_url?: string | null;
  video_provider?: string | null;
  is_live?: boolean;
  url: string;
  image_credit?: string | null;
  reading_time?: number | null;
};
export type Fixture = {
  fixture_id: number;
  league_id: number;
  league_name: string;
  league_logo: string | null;
  country: string | null;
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
};
export type StandingRow = {
  group: string | null;
  rank: number;
  team: string;
  logo: string | null;
  played: number;
  win: number;
  draw: number;
  lose: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
};
export type Standings = {
  league_id: number;
  league_name: string;
  league_logo: string | null;
  season: number | null;
  rows: StandingRow[];
  updated_at: string;
};
export type Person = {
  slug: string;
  name: string;
  city?: string;
  country?: string;
  bio?: string;
  portrait?: string;
  instagram?: string;
  tiktok?: string;
  youtube?: string;
};
export type Story = {
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  image_url: string | null;
  video_url: string | null;
  published_at: string;
  bureau: string;
  kind: string;
  signature: string;
  stream?: string;
  live_source?: string;
  ends_at?: string;
};
export type Game = {
  id: number;
  date: string;
  opponent: string;
  venue: 'home' | 'away';
  gf: number;
  ga: number;
  result: 'G' | 'E' | 'P';
};
export type Summary = {
  sample: number;
  wins: number;
  draws: number;
  losses: number;
  gf: number;
  ga: number;
  gfAvg: number | null;
  gaAvg: number | null;
  pointsAvg: number | null;
  winRate: number | null;
  cleanSheetRate: number | null;
  bothScoredRate: number | null;
  over25Rate: number | null;
  unbeatenStreak: number;
  games: Game[];
};
export type Analysis = {
  league: { id: number; name: string; region: string };
  teams: { id: number; name: string; games: number }[];
  a: { team: { id: number; name: string }; summary: Summary } | null;
  b: { team: { id: number; name: string }; summary: Summary } | null;
  h2hRecord: { sample: number; wins: number; draws: number; losses: number; gf: number; ga: number };
  ranking: {
    team: { id: number; name: string };
    sample: number;
    pointsAvg: number | null;
    gfAvg: number | null;
    gaAvg: number | null;
  }[];
  upcoming: {
    fixture_id: number;
    kickoff_at: string;
    home_team_id: number;
    away_team_id: number;
    home_team_name: string;
    away_team_name: string;
  }[];
  coverage: { matches: number; teams: number; first: string | null; last: string | null; updatedAt: string | null };
  source: string;
  methodology: string;
  visibleResults: number | null;
};

export const ANALYTICS_LEAGUES = [
  { id: 2, name: 'Champions League' },
  { id: 262, name: 'Liga MX' },
  { id: 140, name: 'LaLiga' },
  { id: 39, name: 'Premier League' },
  { id: 135, name: 'Serie A' },
  { id: 78, name: 'Bundesliga' },
  { id: 61, name: 'Ligue 1' },
  { id: 253, name: 'MLS' },
  { id: 128, name: 'Liga Argentina' },
  { id: 239, name: 'Liga Colombia' },
] as const;

// ── Llamadas ────────────────────────────────────────────────────────────────
export const api = {
  articles: (p: { category?: string; q?: string; page?: number; limit?: number; type?: string } = {}) =>
    get<{ articles: Article[]; pagination: { page: number; hasMore: boolean }; updatedAt: string }>(
      '/api/public/articles',
      p,
    ),
  article: (slug: string) => get<{ article: Article }>(`/api/public/articles/${encodeURIComponent(slug)}`),
  fixtures: (p: { view: 'calendar' | 'results' | 'live'; date?: string; league?: number; limit?: number }) =>
    get<{ fixtures: Fixture[]; updatedAt: string }>('/api/public/football/fixtures', {
      ...p,
      tz: p.date ? new Date().getTimezoneOffset() : undefined,
    }),
  standings: (league?: number) =>
    get<{ standings: Standings[]; updatedAt: string }>('/api/public/football/standings', { league }),
  correspondents: () => get<{ people: Person[]; stories: Story[]; updatedAt: string }>('/api/public/correspondents'),
  analytics: (p: { league: number; window?: number; teamA?: number; teamB?: number; fixture?: number }) =>
    get<Analysis>('/api/public/analytics/football', p),
};
