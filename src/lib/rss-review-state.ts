export interface ExistingRssArticle {
  id: string;
  slug: string;
  status: string;
  author: string;
  created_at?: string;
  updated_at?: string | null;
}
/** Reevaluate only this engine's reviews; published or manually owned rows remain duplicates. */
export function rssReviewDisposition(rows: ExistingRssArticle[]) {
  if (!rows.length) return { blocked: false, review: null };
  if (rows.some((row) => row.status !== "review" || row.author !== "Redacción DelDeporte"))
    return { blocked: true, review: null };
  return { blocked: false, review: rows[0]! };
}
