// Preserve the RSS credential for existing callers until the scheduler explicitly
// switches a job to its own key. Never accept a missing or empty configured key.
export function jobKeys(path: string) {
  const key =
    path === "/api/public/hooks/publish-instagram"
      ? "instagram_publish_cron_token"
      : path === "/api/public/hooks/refresh-images"
        ? "image_refresh_cron_token"
        : path === "/api/public/hooks/social-publish"
          ? "social_publish_cron_token"
          : path === "/api/public/hooks/sync-radar"
            ? "radar_cron_token"
            : null;
  return key ? [key, "rss_cron_token"] : ["rss_cron_token"];
}
export function jobToken(keys: string[], rows: { key: string; value: string | null }[]) {
  for (const key of keys) {
    const row = rows.find((r) => r.key === key);
    if (row) return row.value || null;
  }
  return null;
}
