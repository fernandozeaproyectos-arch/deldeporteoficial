/** Include category samples even when the newest global batch is all football. */
export function mergeHomeFeed<T extends { id: string; published_at: string }>(
  batches: ReadonlyArray<ReadonlyArray<T>>,
): T[] {
  const unique = new Map<string, T>();
  for (const batch of batches) for (const article of batch) unique.set(article.id, article);
  return [...unique.values()].sort(
    (a, b) => Date.parse(b.published_at) - Date.parse(a.published_at),
  );
}
