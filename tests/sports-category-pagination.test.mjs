import test from "node:test";
import assert from "node:assert/strict";
import { FOOTBALL_PAGE_SIZE, SPORTS_CATEGORY_PAGE_SIZE, categoryPageSize, sportsPageWindow } from "../src/lib/sports-category-pagination.ts";

test("a full page leaves complete rows after its hero; football has twelve of three", () => {
  assert.equal(FOOTBALL_PAGE_SIZE, 1 + 12 * 3);
  assert.equal(categoryPageSize("futbol"), FOOTBALL_PAGE_SIZE);
  assert.equal(categoryPageSize("nba"), 61);
  for (const size of [FOOTBALL_PAGE_SIZE, SPORTS_CATEGORY_PAGE_SIZE]) for (const columns of [1, 2, 3]) assert.equal((size - 1) % columns, 0);
});

test("consecutive pages have no overlaps or gaps", () => {
  const rows = Array.from({ length: 2270 }, (_, i) => i);
  for (const size of [FOOTBALL_PAGE_SIZE, SPORTS_CATEGORY_PAGE_SIZE]) {
    const results = [];
    for (let page = 1; page <= Math.ceil(rows.length / size); page++) {
      const { start, endExclusive } = sportsPageWindow(page, size);
      results.push(...rows.slice(start, endExclusive));
      // Supabase ranges include one extra record as the hasMore sentinel.
      assert.deepEqual(rows.slice(start, endExclusive + 1).slice(0, size), rows.slice(start, endExclusive));
    }
    assert.deepEqual(results, rows);
  }
});
