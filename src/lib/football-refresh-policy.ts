/** Pure policies shared by the scheduled updater and the public scoreboard. */
export const LIVE_DATA_EXPIRY_MS = 20 * 60_000;

type StatusSnapshot = { status_short: string; kickoff_at: string; updated_at: string };

export function isAwaitingKickoffConfirmation(fixture: StatusSnapshot, now: number, graceMs: number): boolean {
  if (fixture.status_short !== "NS") return false;
  const kickoff = Date.parse(fixture.kickoff_at);
  if (!Number.isFinite(kickoff) || now < kickoff) return false;
  const update = Date.parse(fixture.updated_at);
  return now > kickoff + graceMs || !Number.isFinite(update) || now - update > LIVE_DATA_EXPIRY_MS;
}

export function isFutureFixture(fixture: StatusSnapshot, now: number): boolean {
  return (fixture.status_short === "NS" || fixture.status_short === "TBD") &&
    Date.parse(fixture.kickoff_at) > now;
}

/** Minutes of the current UTC day (the provider's quota day) with a match about to start or in play. */
export function activeMinutesLeft(kickoffs: string[], now: number): number {
  const end = (Math.floor(now / 86_400_000) + 1) * 86_400_000;
  const spans = kickoffs
    .map((k) => Date.parse(k))
    .filter(Number.isFinite)
    .map((k) => [Math.max(now, k - 10 * 60_000), Math.min(end, k + 130 * 60_000)])
    .filter(([a, b]) => b > a)
    .sort((a, b) => a[0] - b[0]);
  let total = 0, reached = 0;
  for (const [a, b] of spans) {
    total += Math.max(0, b - Math.max(a, reached));
    reached = Math.max(reached, b);
  }
  return Math.ceil(total / 60_000);
}

/** Requests kept for tomorrow's calendar, corrections and one manual refresh. */
const RESERVED_REQUESTS = 5;
/**
 * Spreads what is left of the daily quota over the matches still to play. A paid plan keeps the usual
 * interval; the free one (100 a day) slows to 10 or 15 minutes on busy days. Never slower than 15:
 * after 20 minutes the portal stops presenting a score as live.
 */
export function quotaInterval(base: number, remaining: number | null, activeMinutes: number): number {
  if (remaining === null) return base;
  const usable = remaining - RESERVED_REQUESTS;
  if (usable <= 0) return 15;
  return Math.min(15, Math.max(base, Math.ceil(activeMinutes / usable / 5) * 5));
}

/** Align normal updates with the cron minute instead of missing an entire cycle due to seconds of execution. */
export function nextScheduledSyncAt(startedAt: number, intervalMinutes: number, now: number, retryAfter: string | null = null): number {
  const scheduled = Math.floor(startedAt / 60_000) * 60_000 + intervalMinutes * 60_000;
  const numeric = retryAfter !== null && /^\d+$/.test(retryAfter.trim()) ? Number(retryAfter) : NaN;
  const retryAt = retryAfter === null
    ? 0
    : Number.isFinite(numeric) ? now + numeric * 1000 : Date.parse(retryAfter);
  return Math.max(scheduled, now, Number.isFinite(retryAt) ? retryAt : 0);
}
