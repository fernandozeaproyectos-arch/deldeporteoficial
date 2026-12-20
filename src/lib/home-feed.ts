import { hasReadyCover } from "./cover-delivery";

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

/** Category mosaics never use an unrelated, generic or known missing cover. */
type MosaicArticle = {
  id: string;
  category: string;
  published_at: string;
  updated_at?: string | null;
  image_url?: string | null;
  image_status?: string | null;
  is_archive_recovery?: boolean | null;
};

/** A repaired cover at the same URL can be retried when its article changes. */
export function mosaicCoverKey(article: MosaicArticle) {
  return `${article.id}:${article.image_url ?? ""}:${article.updated_at ?? ""}`;
}

/**
 * Fill up to four distinct, eligible cards from this category. Fresh news first,
 * then the rest of the editorial 14-day window, with labelled archives last.
 * Never reuse the prominent stories or a cover that failed in this session.
 * The caller has already applied the shared editorial display filter.
 */
export function pickHomeCategory<T extends MosaicArticle>(
  articles: readonly T[],
  category: string,
  nowMs: number,
  prominentIds: ReadonlySet<string>,
  failedCovers: ReadonlySet<string>,
  limit = 4,
): T[] {
  const sorted = articles
    .filter((article) => {
      const age = nowMs - Date.parse(article.published_at);
      return article.category === category &&
        Number.isFinite(age) && age >= 0 && age <= 14 * 86_400_000 &&
        hasReadyCover(article) && !prominentIds.has(article.id) &&
        !failedCovers.has(mosaicCoverKey(article));
    })
    .sort((a, b) => Number(Boolean(a.is_archive_recovery)) - Number(Boolean(b.is_archive_recovery)) ||
      Date.parse(b.published_at) - Date.parse(a.published_at) || a.id.localeCompare(b.id));
  const ids = new Set<string>();
  return sorted.filter((article) => {
    if (ids.has(article.id)) return false;
    ids.add(article.id);
    return true;
  }).slice(0, limit);
}

/** Use only populated columns. Compact four-card sections retain their 2×2 layout. */
export function mosaicColumns(count: number, compact = false) {
  if (count <= 1) return "grid-cols-1";
  if (count === 2) return "grid-cols-1 sm:grid-cols-2";
  if (count === 3) return "grid-cols-1 sm:grid-cols-3";
  return compact ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-4";
}

export function pairHomeCategories(left: number, right: number) {
  return left === right && (left === 2 || left === 4);
}
