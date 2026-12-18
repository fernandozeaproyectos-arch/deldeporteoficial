import { social } from "./dispatch-media";

export type Metrics = {
  views: number | null;
  reach: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saved: number | null;
};
export type SocialStat = Metrics & {
  permalink: string | null;
  fetched_at: string;
  error: string | null;
};
export type StatItem = {
  id: string;
  slug: string;
  title: string;
  published_at: string;
  kind: string;
  video: { name: string; url: string } | null;
  web: { total: number; week: number; today: number };
  instagram: SocialStat | null;
};
export type StatsReport = {
  bureau: { slug: string; name: string; instagram: string; tiktok: string; youtube: string };
  at: string;
  totals: {
    stories: number;
    web: number;
    webWeek: number;
    webToday: number;
    igViews: number;
    igLikes: number;
    igComments: number;
    igPosts: number;
  };
  daily: { day: string; views: number }[];
  items: StatItem[];
  /** Solo para administradores: firmas disponibles para consultar. */
  options?: { slug: string; name: string }[];
};

export const STATS_TTL_MS = 10 * 60_000;
export const STATS_DAYS = 14;

/** Fecha local de Madrid (YYYY-MM-DD), igual que el contador de la base de datos. */
export function madridDay(time: number) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Madrid",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(time);
}

/** Últimos `days` días (el más antiguo primero), con cero en los días sin visitas. */
export function dailySeries(rows: { day: string; views: number }[], now: number, days = STATS_DAYS) {
  const byDay = new Map<string, number>();
  for (const r of rows) byDay.set(r.day, (byDay.get(r.day) ?? 0) + r.views);
  const out: { day: string; views: number }[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = madridDay(now - i * 86_400_000);
    out.push({ day, views: byDay.get(day) ?? 0 });
  }
  return out;
}

/** Vistas web por pieza: total, últimos 7 días y hoy. */
export function webViews(rows: { article: string; day: string; views: number }[], now: number) {
  const today = madridDay(now),
    weekStart = madridDay(now - 6 * 86_400_000);
  const out = new Map<string, { total: number; week: number; today: number }>();
  for (const r of rows) {
    const v = out.get(r.article) ?? { total: 0, week: 0, today: 0 };
    v.total += r.views;
    if (r.day >= weekStart) v.week += r.views;
    if (r.day === today) v.today += r.views;
    out.set(r.article, v);
  }
  return out;
}

export function stale(fetchedAt: string | null | undefined, now: number, ttl = STATS_TTL_MS) {
  const t = fetchedAt ? Date.parse(fetchedAt) : NaN;
  return !Number.isFinite(t) || now - t >= ttl;
}

/** Plataforma del vídeo enlazado en la pieza (YouTube, TikTok, Instagram o archivo propio). */
export function videoOf(url: string | null | undefined) {
  if (!url) return null;
  if (/^\/api\/public\/media\/[0-9a-f-]{36}$/.test(url)) return { name: "DelDeporte", url };
  const item = social(url);
  return item ? { name: item.name, url: item.url } : null;
}

const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);

/** Interpreta la respuesta de /{media}/insights de Instagram. */
export function parseInsights(body: unknown): Partial<Metrics> {
  const data = (body as { data?: unknown })?.data;
  const out: Partial<Metrics> = {};
  if (!Array.isArray(data)) return out;
  const names: Record<string, keyof Metrics> = {
    views: "views",
    reach: "reach",
    likes: "likes",
    comments: "comments",
    shares: "shares",
    saved: "saved",
  };
  for (const m of data) {
    const key = names[(m as { name?: string })?.name ?? ""];
    const value =
      num((m as any)?.values?.[0]?.value) ?? num((m as any)?.total_value?.value);
    if (key && value !== null) out[key] = value;
  }
  return out;
}

export function summarize(items: StatItem[]): StatsReport["totals"] {
  const sum = (f: (i: StatItem) => number | null | undefined) =>
    items.reduce((n, i) => n + (f(i) ?? 0), 0);
  return {
    stories: items.length,
    web: sum((i) => i.web.total),
    webWeek: sum((i) => i.web.week),
    webToday: sum((i) => i.web.today),
    igViews: sum((i) => i.instagram?.views),
    igLikes: sum((i) => i.instagram?.likes),
    igComments: sum((i) => i.instagram?.comments),
    igPosts: items.filter((i) => i.instagram && !i.instagram.error).length,
  };
}

export function compact(n: number | null | undefined) {
  if (n === null || n === undefined) return "—";
  return new Intl.NumberFormat("es", { notation: n >= 10000 ? "compact" : "standard" }).format(n);
}
