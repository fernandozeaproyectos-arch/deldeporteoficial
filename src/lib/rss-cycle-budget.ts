/** Leave time for validating and saving one complete article before HTTP expiry. */
export function rssCycleWindow(now: () => number = Date.now) {
  const started = now();
  return {
    discoveryOpen: () => now() - started < 35_000,
    articleCanStart: () => now() - started < 85_000,
  };
}

/** Search engines are a fallback, never a prerequisite for writing direct RSS. */
export function needsRssSearchFallback(directCandidates: number, discoveryOpen: boolean) {
  return directCandidates === 0 && discoveryOpen;
}
