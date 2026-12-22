import { ARCHIVE_COVERAGE } from "./analytics/archive-catalog";
import { LEAGUE_SLUGS } from "./analytics/leagues";
import { FOOTBALL_REGIONS, footballLabel } from "./football-region";

type Entry = { path: string; lastmod?: string };

/** Analytics hub and one page per competition, dated by their last score. */
export function analyticsEntries(): Entry[] {
  const pages = Object.entries(LEAGUE_SLUGS).map(([id, slug]) => ({
    path: `/analytics/${slug}`,
    lastmod: ARCHIVE_COVERAGE[Number(id)]?.last,
  }));
  const newest = pages.map((p) => p.lastmod ?? "").sort().at(-1);
  return [{ path: "/analytics", lastmod: newest || undefined }, ...pages];
}

const MIN_STORIES = 5;
/** Football labels with enough stories to deserve a search result. Rows come newest first. */
export function regionEntries(
  rows: Array<Parameters<typeof footballLabel>[0] & { published_at: string | null }>,
): Entry[] {
  const found = new Map<string, { count: number; lastmod?: string }>();
  for (const row of rows) {
    const region = footballLabel(row);
    if (!region) continue;
    const entry = found.get(region) ?? { count: 0, lastmod: row.published_at ?? undefined };
    entry.count += 1;
    found.set(region, entry);
  }
  return FOOTBALL_REGIONS.flatMap((r) => {
    const entry = found.get(r.slug);
    return entry && entry.count >= MIN_STORIES
      ? [{ path: `/categoria/futbol?etiqueta=${r.slug}`, lastmod: entry.lastmod }]
      : [];
  });
}
