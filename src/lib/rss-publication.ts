/** RSS publication targets, independent of AI budgets and weekday. */
export const RSS_DAILY_TARGET = 80;
export const RSS_MAX_PER_CYCLE = 3;
export const RSS_STAR_EXTRA = 6;
export function rssRoom(published: number, limit = RSS_MAX_PER_CYCLE): number {
  return Math.max(0, Math.min(limit, RSS_MAX_PER_CYCLE, RSS_DAILY_TARGET + RSS_STAR_EXTRA - published));
}
export function rssDayStart(now = new Date()): string {
  const local = new Date(now.getTime() - 6 * 3_600_000);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() + 6 * 3_600_000).toISOString();
}