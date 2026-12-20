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
  category: string | readonly string[],
  nowMs: number,
  prominentIds: ReadonlySet<string>,
  failedCovers: ReadonlySet<string>,
  limit = 4,
): T[] {
  const categories = typeof category === "string" ? [category] : category;
  const sorted = articles
    .filter((article) => {
      const age = nowMs - Date.parse(article.published_at);
      return categories.includes(article.category) &&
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

type Headline = { id: string; published_at: string; is_archive_recovery?: boolean | null };

/**
 * Newest published stories the home page has not shown yet, as plain headlines.
 * No cover is required. Archive recoveries only appear when no regular story
 * is left. Never repeats an id and never pads the list to reach the limit.
 * The caller has already applied the shared editorial display filter.
 */
export function pickLatestHeadlines<T extends Headline>(
  articles: readonly T[],
  shownIds: ReadonlySet<string>,
  nowMs: number,
  limit = 6,
): T[] {
  const unique = new Map<string, T>();
  for (const article of articles) {
    const at = Date.parse(article.published_at);
    if (!Number.isFinite(at) || at > nowMs || shownIds.has(article.id) || unique.has(article.id)) continue;
    unique.set(article.id, article);
  }
  const candidates = [...unique.values()];
  const regular = candidates.filter((article) => !article.is_archive_recovery);
  return (regular.length ? regular : candidates)
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at) || a.id.localeCompare(b.id))
    .slice(0, Math.max(0, limit));
}

const headlineDate = new Intl.DateTimeFormat("es-MX", {
  day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", hour12: false,
  timeZone: "America/Mexico_City",
});

/** Day and time in Mexico City, identical on the server and in the browser. */
export function formatHeadlineDate(iso: string) {
  const date = new Date(iso);
  return Number.isNaN(date.getTime()) ? "" : headlineDate.format(date);
}
