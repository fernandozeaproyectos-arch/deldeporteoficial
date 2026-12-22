import test from "node:test";
import assert from "node:assert/strict";
import { SPORTS_CATEGORY_PAGE_SIZE, regionPages, regionPageWindow, sportsPageWindow } from "../src/lib/sports-category-pagination.ts";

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

test("Spain gives four rows to the correspondent without losing or repeating a story", () => {
  assert.deepEqual(regionPageWindow("mexico", 2), sportsPageWindow(2));
  assert.equal(regionPages("mexico", 61), 1);
  assert.equal(regionPages("espana", 0), 0);
  assert.equal(regionPageWindow("espana", 1).endExclusive, SPORTS_CATEGORY_PAGE_SIZE - 12);
  for (const total of [5, 49, 50, 110, 111, 200]) {
    const all = Array.from({ length: total }, (_, i) => i);
    const seen = Array.from({ length: regionPages("espana", total) }, (_, i) => regionPageWindow("espana", i + 1)).flatMap((w) => all.slice(w.start, w.endExclusive));
    assert.deepEqual(seen, all);
  }
});
