import { expect, test } from "bun:test";
import { mosaicColumns, mosaicCoverKey, pairHomeCategories, pickHomeCategory } from "../src/lib/home-feed";

const now = Date.parse("2026-12-19T18:00:00Z");
const row = (id: string, hours: number, extra = {}) => ({
  id, category: "nba", published_at: new Date(now - hours * 3600000).toISOString(),
  image_url: "https://example.org/" + id + ".jpg", image_status: "stored", ...extra,
});
const pick = (rows: ReturnType<typeof row>[], prominent = new Set<string>(), failed = new Set<string>()) =>
  pickHomeCategory(rows, "nba", now, prominent, failed).map(a => a.id);

test("three fresh stories fill the fourth slot with an older same-category story", () => {
  expect(pick([row("older", 100), row("third", 30), row("first", 1), row("second", 10), row("oldest", 150)]))
    .toEqual(["first", "second", "third", "older"]);
});

test("excludes invalid, duplicated, prominent, future and expired stories; archive last", () => {
  expect(pick([
    row("a", 1), row("a", 1), row("b", 100), row("archive", 2, { is_archive_recovery: true }),
    row("missing", 3, { image_url: null }), row("generic", 3, { image_url: "/respaldo/nba.jpg" }),
    row("bad", 4, { image_status: "missing" }), row("other", 5, {category: "tenis"}),
    row("future", -1), row("stale", 337), row("hero", 1),
  ], new Set(["hero"]))).toEqual(["a", "b", "archive"]);
});

test("a failed cover is replaced; an updated cover may be retried", () => {
  const broken = row("broken", 1);
  const failed = new Set([mosaicCoverKey(broken)]);
  expect(pick([broken, row("backup", 100)], new Set(), failed)).toEqual(["backup"]);
  expect(pick([row("broken", 1, { updated_at: "2026-12-19T18:00:00Z" }), row("backup", 100)], new Set(), failed))
    .toEqual(["broken", "backup"]);
});

test("returns only eligible stories and adjusts the grid to actual counts", () => {
  expect(pick([])).toEqual([]);
  expect(pick([row("a", 1), row("b", 2)])).toEqual(["a", "b"]);
  expect(mosaicColumns(1)).toBe("grid-cols-1");
  expect(mosaicColumns(2)).toContain("sm:grid-cols-2");
  expect(mosaicColumns(3)).toContain("sm:grid-cols-3");
  expect(mosaicColumns(4)).toContain("lg:grid-cols-4");
  expect(mosaicColumns(4, true)).toBe("grid-cols-1 sm:grid-cols-2");
  expect(pairHomeCategories(4,4)).toBe(true);
  expect(pairHomeCategories(2,2)).toBe(true);
  expect(pairHomeCategories(3,3)).toBe(false);
  expect(pairHomeCategories(4,2)).toBe(false);
});
