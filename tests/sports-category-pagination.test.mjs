import test from "node:test";
import assert from "node:assert/strict";
import { SPORTS_CATEGORY_PAGE_SIZE, sportsPageWindow } from "../src/lib/sports-category-pagination.ts";

test("a full sports page leaves complete rows after its hero", () => {
  assert.equal(SPORTS_CATEGORY_PAGE_SIZE, 61);
  for (const columns of [1, 2, 3]) assert.equal((SPORTS_CATEGORY_PAGE_SIZE - 1) % columns, 0);
});

test("consecutive sport and regional pages have no overlaps or gaps", () => {
  const rows = Array.from({length: 2270}, (_, i) => i);
  const results = [];
  for (let page = 1; page <= Math.ceil(rows.length / SPORTS_CATEGORY_PAGE_SIZE); page++) {
    const {start, endExclusive} = sportsPageWindow(page);
    results.push(...rows.slice(start, endExclusive));
    // Supabase ranges include one extra record as the hasMore sentinel.
    assert.deepEqual(rows.slice(start, endExclusive + 1).slice(0, SPORTS_CATEGORY_PAGE_SIZE), rows.slice(start, endExclusive));
  }
  assert.deepEqual(results, rows);
});
