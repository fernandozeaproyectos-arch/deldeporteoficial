import { expect, test } from "bun:test";
import { teaserStyle } from "../src/lib/bureau-teaser";
import { FOOTBALL_REGIONS } from "../src/lib/football-region";

test("neighbouring football labels show the correspondent differently and Spain keeps the strip", () => {
  const styles = [undefined, ...FOOTBALL_REGIONS.map((r) => r.slug)].map((r) => teaserStyle(r));
  expect(new Set(styles).size).toBe(3);
  for (let i = 1; i < styles.length; i++) expect(styles[i]).not.toBe(styles[i - 1]);
  expect(teaserStyle("espana")).toBe("strip");
});
