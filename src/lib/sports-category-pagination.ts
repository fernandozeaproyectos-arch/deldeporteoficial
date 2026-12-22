/** One featured article, then complete rows on 2- and 3-column layouts. */
export const SPORTS_CATEGORY_PAGE_SIZE = 61;

/** Football of Spain gives four rows of its first page (three columns) to the correspondent in Madrid. */
export const CORRESPONDENT_REGION = "espana";
const RESERVED = 12;
const reserved = (region: string) => (region === CORRESPONDENT_REGION ? RESERVED : 0);
/** The first page is shorter; the next ones start where it ended, so no story is lost. */
export function regionPageWindow(region: string, page: number) {
  const { start, endExclusive } = sportsPageWindow(page);
  return { start: Math.max(0, start - reserved(region)), endExclusive: endExclusive - reserved(region) };
}
export const regionPages = (region: string, total: number) => (total ? Math.ceil((total + reserved(region)) / SPORTS_CATEGORY_PAGE_SIZE) : 0);

export function sportsPageWindow(page: number, size = SPORTS_CATEGORY_PAGE_SIZE) {
  return { start: (page - 1) * size, endExclusive: page * size };
}
