// Reglas puras de la evolución de cifras de los vídeos en redes.
export type Snapshot = {
  at: string;
  views: number | null;
  likes: number | null;
  comments: number | null;
  shares: number | null;
};
export type Point = { at: string; views: number };

/** Ganancia de vistas desde hace `ms` (usa la lectura más cercana anterior a ese momento). */
export function gainSince(snaps: Snapshot[], ms: number, now: number): number | null {
  const withViews = snaps.filter((s) => s.views != null);
  if (!withViews.length) return null;
  const last = withViews[withViews.length - 1].views!;
  const limit = now - ms;
  let base: number | null = null;
  for (const s of withViews) {
    if (Date.parse(s.at) <= limit) base = s.views;
    else break;
  }
  if (base == null) base = withViews[0].views!;
  return Math.max(0, last - base);
}

/** Reduce la serie a como mucho `max` puntos conservando el primero y el último. */
export function downsample(snaps: Snapshot[], max = 60): Point[] {
  const pts = snaps.filter((s) => s.views != null).map((s) => ({ at: s.at, views: s.views! }));
  if (pts.length <= max) return pts;
  const step = (pts.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => pts[Math.round(i * step)]);
}

/** Lectura nueva necesaria: cada 15 min (o 2 min si se pide a mano). */
export function snapshotDue(last: string | null | undefined, now: number, force = false) {
  if (!last) return true;
  return now - Date.parse(last) >= (force ? 2 : 15) * 60_000;
}
