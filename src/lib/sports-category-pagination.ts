/** One featured article, then complete rows on 2- and 3-column layouts. */
export const SPORTS_CATEGORY_PAGE_SIZE = 61;

export function sportsPageWindow(page: number, size = SPORTS_CATEGORY_PAGE_SIZE) {
  return { start: (page - 1) * size, endExclusive: page * size };
}
