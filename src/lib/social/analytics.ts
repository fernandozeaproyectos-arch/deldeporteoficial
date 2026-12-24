// Cálculos puros de Social Media Analytics: totales, comparación de periodos,
// antes y después, mejores horarios, formatos, temas y proyecciones.
// Nunca inventa datos: una métrica sin lecturas queda en null ("no disponible").

export type Platform = "instagram" | "tiktok";

export type Metrics = {
  views: number | null;
  reach: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
  avg_watch_ms: number | null;
  total_watch_ms: number | null;
  interactions: number | null;
};

export const METRIC_KEYS = [
  "views",
  "reach",
  "likes",
  "comments",
  "shares",
  "saves",
  "avg_watch_ms",
  "total_watch_ms",
  "interactions",
] as const satisfies readonly (keyof Metrics)[];

export type Video = Metrics & {
  id: string;
  platform: Platform;
  kind: string;
  caption: string;
  title: string | null;
  permalink: string | null;
  thumb: string | null;
  published_at: string;
  duration_s: number | null;
  checked_at: string | null;
};

export type Snap = {
  media: string;
  at: string;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
  saves: number | null;
};

const DAY = 86_400_000;
const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : null);
const add = (a: number | null, b: number | null) =>
  a == null && b == null ? null : (a ?? 0) + (b ?? 0);

/** Interacciones sumadas (me gusta, comentarios, compartidos y guardados). */
export function engagements(
  v: Pick<Metrics, "likes" | "comments" | "shares" | "saves" | "interactions">,
) {
  const sum = [v.likes, v.comments, v.shares, v.saves].reduce<number | null>(add, null);
  return sum ?? v.interactions ?? null;
}

/** Tasa de interacción sobre reproducciones (0–100), o null si no hay vistas. */
export function engagementRate(v: Metrics) {
  const e = engagements(v);
  return v.views && e != null ? (e / v.views) * 100 : null;
}

/** Porcentaje medio visto: tiempo medio de reproducción sobre la duración del vídeo. */
export function watchedPct(v: Pick<Video, "avg_watch_ms" | "duration_s">) {
  if (!v.avg_watch_ms || !v.duration_s) return null;
  return Math.min(100, (v.avg_watch_ms / 1000 / v.duration_s) * 100);
}

export type Totals = Record<keyof Metrics, number | null> & {
  videos: number;
  engagements: number | null;
  engagementRate: number | null;
  avgViews: number | null;
};

export function totals(videos: Video[]): Totals {
  const t = Object.fromEntries(
    METRIC_KEYS.map((k) => [k, videos.reduce<number | null>((a, v) => add(a, num(v[k])), null)]),
  ) as Record<keyof Metrics, number | null>;
  // El tiempo medio no se suma: media ponderada por reproducciones.
  const timed = videos.filter((v) => v.avg_watch_ms != null && v.views);
  const w = timed.reduce((a, v) => a + v.views!, 0);
  t.avg_watch_ms = w ? timed.reduce((a, v) => a + v.avg_watch_ms! * v.views!, 0) / w : null;
  const eng = videos.reduce<number | null>((a, v) => add(a, engagements(v)), null);
  const viewed = videos.filter((v) => v.views != null);
  return {
    ...t,
    videos: videos.length,
    engagements: eng,
    engagementRate: t.views && eng != null ? (eng / t.views) * 100 : null,
    avgViews: viewed.length ? viewed.reduce((a, v) => a + v.views!, 0) / viewed.length : null,
  };
}

/** Variación porcentual (null si no hay base). */
export function delta(now: number | null, before: number | null) {
  if (now == null || before == null || before === 0) return null;
  return ((now - before) / before) * 100;
}

/** Vídeos publicados dentro de [from, to). */
export function inRange<T extends Video>(videos: T[], from: number, to: number): T[] {
  return videos.filter((v) => {
    const t = Date.parse(v.published_at);
    return t >= from && t < to;
  });
}

/** Compara el periodo elegido con el inmediatamente anterior de la misma duración. */
export function comparePeriods(videos: Video[], from: number, to: number) {
  const len = to - from;
  const current = totals(inRange(videos, from, to));
  const previous = totals(inRange(videos, from - len, from));
  return {
    current,
    previous,
    change: {
      views: delta(current.views, previous.views),
      videos: delta(current.videos, previous.videos),
      engagementRate: delta(current.engagementRate, previous.engagementRate),
      avgViews: delta(current.avgViews, previous.avgViews),
    },
  };
}

/** Antes y después de la fecha base del corresponsal. */
export function beforeAfter(videos: Video[], baseline: number) {
  const before = videos.filter((v) => Date.parse(v.published_at) < baseline);
  const after = videos.filter((v) => Date.parse(v.published_at) >= baseline);
  const days = (list: Video[], end: number) => {
    if (!list.length) return null;
    const first = Math.min(...list.map((v) => Date.parse(v.published_at)));
    return Math.max(1, Math.ceil((end - first) / DAY));
  };
  const b = totals(before);
  const a = totals(after);
  return {
    before: { ...b, days: days(before, baseline) },
    after: { ...a, days: days(after, Date.now()) },
    change: {
      avgViews: delta(a.avgViews, b.avgViews),
      engagementRate: delta(a.engagementRate, b.engagementRate),
    },
  };
}

/**
 * Serie diaria acumulada de reproducciones del conjunto de vídeos, a partir de
 * las lecturas periódicas: cada día toma la última lectura conocida de cada vídeo.
 */
export function dailyCumulative(snaps: Snap[], from: number, to: number) {
  const byMedia = new Map<string, Snap[]>();
  for (const s of snaps) {
    if (s.views == null) continue;
    if (!byMedia.has(s.media)) byMedia.set(s.media, []);
    byMedia.get(s.media)!.push(s);
  }
  for (const l of byMedia.values()) l.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  const out: { day: string; views: number; videos: number }[] = [];
  const start = Math.floor(from / DAY) * DAY;
  for (let d = start; d <= to; d += DAY) {
    const end = d + DAY;
    let views = 0;
    let videos = 0;
    for (const l of byMedia.values()) {
      let last: number | null = null;
      for (const s of l) {
        if (Date.parse(s.at) < end) last = s.views;
        else break;
      }
      if (last != null) {
        views += last;
        videos++;
      }
    }
    out.push({ day: new Date(d).toISOString().slice(0, 10), views, videos });
  }
  // Quita los días iniciales sin ninguna lectura (antes de empezar a medir).
  const first = out.findIndex((p) => p.videos > 0);
  return first < 0 ? [] : out.slice(first);
}

/**
 * Proyección lineal (mínimos cuadrados) de la serie acumulada a 30, 60 y 90
 * días. Es una estimación: necesita al menos 7 días con lecturas.
 */
export function project(series: { day: string; views: number }[]) {
  const pts = series.slice(-30);
  if (pts.length < 7) return null;
  const n = pts.length;
  const xs = pts.map((_, i) => i);
  const ys = pts.map((p) => p.views);
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  const sxx = xs.reduce((a, x) => a + (x - mx) ** 2, 0);
  const slope = sxx ? xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / sxx : 0;
  const perDay = Math.max(0, slope);
  const last = ys[n - 1];
  return {
    perDay,
    basedOnDays: n,
    d30: Math.round(last + perDay * 30),
    d60: Math.round(last + perDay * 60),
    d90: Math.round(last + perDay * 90),
  };
}

const WEEKDAYS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];

function localParts(at: number, timeZone: string) {
  const p = new Intl.DateTimeFormat("en-US", {
    timeZone,
    weekday: "short",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date(at));
  const wd = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].indexOf(
    p.find((x) => x.type === "weekday")!.value,
  );
  return { weekday: wd, hour: Number(p.find((x) => x.type === "hour")!.value) };
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  return s.length
    ? s.length % 2
      ? s[(s.length - 1) / 2]
      : (s[s.length / 2 - 1] + s[s.length / 2]) / 2
    : 0;
};

/** Mediana de reproducciones por franja horaria y día de la semana (hora de Madrid por defecto). */
export function bestTimes(videos: Video[], timeZone = "Europe/Madrid") {
  const withViews = videos.filter((v) => v.views != null);
  const group = (key: (v: Video) => string) => {
    const m = new Map<string, number[]>();
    for (const v of withViews) {
      const k = key(v);
      if (!m.has(k)) m.set(k, []);
      m.get(k)!.push(v.views!);
    }
    return [...m]
      .map(([label, xs]) => ({ label, videos: xs.length, median: median(xs) }))
      .sort((a, b) => b.median - a.median);
  };
  const band = (h: number) =>
    h < 6
      ? "Madrugada (0–6 h)"
      : h < 12
        ? "Mañana (6–12 h)"
        : h < 16
          ? "Mediodía (12–16 h)"
          : h < 20
            ? "Tarde (16–20 h)"
            : "Noche (20–24 h)";
  return {
    hours: group((v) => band(localParts(Date.parse(v.published_at), timeZone).hour)),
    weekdays: group((v) => WEEKDAYS[localParts(Date.parse(v.published_at), timeZone).weekday]),
  };
}

const KIND_LABEL: Record<string, string> = {
  reel: "Reel",
  story: "Historia",
  image: "Foto",
  carousel: "Carrusel",
  tiktok_video: "Vídeo TikTok",
  tiktok_photo: "Fotos TikTok",
};

/** Rendimiento por formato. */
export function formats(videos: Video[]) {
  const m = new Map<string, Video[]>();
  for (const v of videos) {
    const k = KIND_LABEL[v.kind] ?? v.kind;
    if (!m.has(k)) m.set(k, []);
    m.get(k)!.push(v);
  }
  return [...m]
    .map(([label, list]) => ({ label, ...totals(list) }))
    .sort((a, b) => (b.avgViews ?? 0) - (a.avgViews ?? 0));
}

/** Temas: hashtags usados en al menos 2 vídeos, ordenados por mediana de vistas. */
export function topics(videos: Video[], min = 2) {
  const m = new Map<string, number[]>();
  for (const v of videos) {
    if (v.views == null) continue;
    const tags = new Set((v.caption.match(/#[\p{L}\p{N}_]+/gu) ?? []).map((t) => t.toLowerCase()));
    for (const t of tags) {
      if (!m.has(t)) m.set(t, []);
      m.get(t)!.push(v.views);
    }
  }
  return [...m]
    .filter(([, xs]) => xs.length >= min)
    .map(([tag, xs]) => ({ tag, videos: xs.length, median: median(xs) }))
    .sort((a, b) => b.median - a.median)
    .slice(0, 12);
}

/** Valor del seguidor de una cuenta en una fecha: la lectura más cercana anterior (o la primera). */
export function followersAt(points: { at: string; followers: number | null }[], at: number) {
  const list = points
    .filter((p) => p.followers != null)
    .sort((a, b) => Date.parse(a.at) - Date.parse(b.at));
  if (!list.length) return null;
  let best = list[0];
  for (const p of list) if (Date.parse(p.at) <= at) best = p;
  return { at: best.at, followers: best.followers!, exact: Date.parse(best.at) <= at };
}

/** CSV (separado por ; para Excel en español) con BOM UTF-8. */
export function toCsv(rows: Record<string, unknown>[]) {
  if (!rows.length) return "\ufeff";
  const cols = Object.keys(rows[0]);
  const cell = (v: unknown) => {
    const s =
      v == null
        ? ""
        : typeof v === "number"
          ? String(Math.round(v * 100) / 100).replace(".", ",")
          : String(v);
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return (
    "\ufeff" +
    [cols.join(";"), ...rows.map((r) => cols.map((c) => cell(r[c])).join(";"))].join("\n")
  );
}
