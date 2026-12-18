/** Leave time for validating and saving one complete article before HTTP expiry. */
export function rssCycleWindow(now: () => number = Date.now) {
  const started = now();
  return {
    discoveryOpen: () => now() - started < 35_000,
    articleCanStart: () => now() - started < 65_000,
    maintenanceCanStart: () => now() - started < 70_000,
  };
}

/** Search engines are a fallback, never a prerequisite for writing direct RSS. */
export function needsRssSearchFallback(directCandidates: number, discoveryOpen: boolean) {
  return directCandidates === 0 && discoveryOpen;
}

/** Optional maintenance cannot turn successfully published news into a failed run. */
export async function runRssMaintenance(
  window: ReturnType<typeof rssCycleWindow>,
  tasks: Array<() => Promise<unknown>>,
  onError: (error: unknown) => void,
) {
  for (const task of tasks) {
    if (!window.maintenanceCanStart()) break;
    try {
      await task();
    } catch (error) {
      onError(error);
    }
  }
}
