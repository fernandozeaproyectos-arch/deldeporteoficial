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

/** Align normal updates with the cron minute instead of missing an entire cycle due to seconds of execution. */
export function nextScheduledSyncAt(startedAt: number, intervalMinutes: number, now: number, retryAfter: string | null = null): number {
  const scheduled = Math.floor(startedAt / 60_000) * 60_000 + intervalMinutes * 60_000;
  const numeric = retryAfter !== null && /^\d+$/.test(retryAfter.trim()) ? Number(retryAfter) : NaN;
  const retryAt = retryAfter === null
    ? 0
    : Number.isFinite(numeric) ? now + numeric * 1000 : Date.parse(retryAfter);
  return Math.max(scheduled, now, Number.isFinite(retryAt) ? retryAt : 0);
}
