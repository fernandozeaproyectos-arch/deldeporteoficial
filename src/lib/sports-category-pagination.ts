/** One featured article, then complete rows on 2- and 3-column layouts. */
export const SPORTS_CATEGORY_PAGE_SIZE = 61;
/** Football shows twelve rows of three, so that the videos below them are within reach. */
export const FOOTBALL_PAGE_SIZE = 37;
export const categoryPageSize = (slug: string) => (slug === "futbol" ? FOOTBALL_PAGE_SIZE : SPORTS_CATEGORY_PAGE_SIZE);

export function sportsPageWindow(page: number, size = SPORTS_CATEGORY_PAGE_SIZE) {
  return { start: (page - 1) * size, endExclusive: page * size };
}
