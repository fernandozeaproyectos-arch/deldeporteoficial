import type { StatRow } from "./radar.functions";

/** Own counts of DelDeporte: cards seen and clicks out. They are not YouTube views. */
export type Total = { key: string; impressions: number; clicks: number };
export const ctr = (t: { impressions: number; clicks: number }) => (t.impressions ? t.clicks / t.impressions : null);
function group(rows: StatRow[], key: (row: StatRow) => string | null): Total[] {
  const sums = new Map<string, Total>();
  for (const row of rows) {
    const k = key(row);
    if (!k) continue;
    const t = sums.get(k) ?? { key: k, impressions: 0, clicks: 0 };
    t.impressions += row.impressions;
    t.clicks += row.clicks;
    sums.set(k, t);
  }
  return [...sums.values()].sort((a, b) => b.clicks - a.clicks || b.impressions - a.impressions);
}
export function summarize(rows: StatRow[]) {
  return {
    lines: group(rows, (r) => r.line),
    days: group(rows, (r) => r.day).sort((a, b) => a.key.localeCompare(b.key)),
    channels: group(rows, (r) => r.channel).slice(0, 10),
    items: group(rows, (r) => r.item || null).slice(0, 10),
    sports: group(rows, (r) => r.sport),
    devices: group(rows, (r) => r.device),
    countries: group(rows, (r) => r.country).slice(0, 10),
  };
}
