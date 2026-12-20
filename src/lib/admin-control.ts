export const ARTICLE_STATES = ["draft", "review", "scheduled", "published", "archived"] as const;
export const STATE_LABELS: Record<string, string> = {
  draft: "Borradores", review: "En revisión", scheduled: "Programados",
  published: "Publicados", archived: "Archivados",
};

/** Date at midnight of the editorial timezone, independent of the server timezone. */
export function editorialDayStart(now: Date) {
  const zone = "America/Mexico_City";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(now);
  const part = (type: string) => Number(parts.find(p => p.type === type)?.value);
  const midnight = Date.UTC(part("year"), part("month") - 1, part("day"));
  const local = new Intl.DateTimeFormat("en-GB", {
    timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(midnight));
  const get = (type: string) => Number(local.find(p => p.type === type)?.value);
  const offset = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second")) - midnight;
  return new Date(midnight - offset).toISOString();
}
export function countOrNull(result: { count: number | null; error: unknown }): number | null {
  return result.error || typeof result.count !== "number" ? null : result.count;
}
export function formatCount(value: number | null | undefined) {
  return value == null ? "—" : new Intl.NumberFormat("es-MX").format(value);
}
export function formatEditorialTime(iso: string | null | undefined) {
  return iso ? new Date(iso).toLocaleString("es-MX", {
    timeZone: "America/Mexico_City", dateStyle: "medium", timeStyle: "short",
  }) : "Sin fecha";
}
/** Count one publication per editorial signature, with explicit tags taking priority. */
export function publicationRanking(
  people: {slug: string; name: string; account: string | null}[],
  articles: {author_id: string | null; bureau_stories: {bureau: string | null} | {bureau: string | null}[] | null}[],
) {
  const counts = new Map(people.map(p => [p.slug, 0]));
  const accounts = new Map(people.filter(p => p.account).map(p => [p.account, p.slug]));
  for (const article of articles) {
    const tag = Array.isArray(article.bureau_stories) ? article.bureau_stories[0]?.bureau : article.bureau_stories?.bureau;
    const slug = tag && counts.has(tag) ? tag : accounts.get(article.author_id);
    if (slug && counts.has(slug)) counts.set(slug, counts.get(slug)! + 1);
  }
  return people.map(({slug,name}) => ({slug,name,published:counts.get(slug)!}))
    .filter(p => p.published > 0).sort((a,b) => b.published-a.published || a.name.localeCompare(b.name,"es"));
}
