import { expect, test } from "bun:test";
import { formatHeadlineDate, pickLatestHeadlines } from "../src/lib/home-feed";

const now = Date.parse("2026-12-19T18:00:00Z");
const row = (id: string, hours: number, extra = {}) => ({
  id, published_at: new Date(now - hours * 3600000).toISOString(), image_url: null as string | null, ...extra,
});

test("newest first, with a stable order when two stories share the minute", () => {
  const picked = pickLatestHeadlines([row("c", 5), row("b", 1), row("a", 1), row("d", 3)], new Set(), now);
  expect(picked.map((a) => a.id)).toEqual(["a", "b", "d", "c"]);
});

test("skips stories already shown above, duplicates, future and undated stories", () => {
  const rows = [row("hero", 0.5), row("x", 1), row("x", 1), row("future", -2), { ...row("bad", 1), published_at: "nope" }, row("y", 2)];
  expect(pickLatestHeadlines(rows, new Set(["hero"]), now).map((a) => a.id)).toEqual(["x", "y"]);
});

test("never more than six, and fewer when there are not six distinct stories", () => {
  const many = Array.from({ length: 20 }, (_, i) => row("n" + String(i).padStart(2, "0"), i + 1));
  expect(pickLatestHeadlines(many, new Set(), now).map((a) => a.id)).toEqual(["n00", "n01", "n02", "n03", "n04", "n05"]);
  expect(pickLatestHeadlines(many.slice(0, 3), new Set(["n01"]), now).map((a) => a.id)).toEqual(["n00", "n02"]);
  expect(pickLatestHeadlines(many, new Set(many.map((a) => a.id)), now)).toEqual([]);
});

test("stories without a cover are listed", () => {
  const picked = pickLatestHeadlines([row("sin-foto", 1), row("con-foto", 2, { image_url: "https://example.org/a.jpg" })], new Set(), now);
  expect(picked.map((a) => a.id)).toEqual(["sin-foto", "con-foto"]);
});

test("archive recoveries stay out while regular news exists", () => {
  const rows = [row("archivo", 1, { is_archive_recovery: true }), row("normal", 9)];
  expect(pickLatestHeadlines(rows, new Set(), now).map((a) => a.id)).toEqual(["normal"]);
  expect(pickLatestHeadlines(rows, new Set(["normal"]), now).map((a) => a.id)).toEqual(["archivo"]);
});

test("date and time are shown in Mexico City time", () => {
  const label = formatHeadlineDate("2026-12-20T02:05:00Z");
  expect(label).toContain("19");
  expect(label).toContain("dic");
  expect(label).toContain("20:05");
  expect(formatHeadlineDate("nope")).toBe("");
});
