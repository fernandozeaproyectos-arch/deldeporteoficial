export interface ExistingRssArticle {
  id: string;
  is_original?: boolean;
  content_origin?: string | null;
  slug: string;
  status: string;
  author: string;
  created_at?: string;
  updated_at?: string | null;
}
/** Reevaluate only this engine's reviews; published or manually owned rows remain duplicates. */
export function rssReviewDisposition(rows: ExistingRssArticle[]) {
  if (!rows.length) return { blocked: false, review: null };
  if (rows.some((row) => row.is_original || (row.content_origin != null && row.content_origin !== "automated") || row.status !== "review" || row.author !== "Redacción DelDeporte"))
    return { blocked: true, review: null };
  return { blocked: false, review: rows[0]! };
}
