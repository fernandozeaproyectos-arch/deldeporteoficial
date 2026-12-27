import { expect, test } from "bun:test";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(dir, f.name)) : /\.(tsx?|css)$/.test(f.name) ? [join(dir, f.name)] : []));

test("the previous logo is never used again", () => {
  // Drawing with athletes inside the letters: replaced by the current logo.
  const old = /deldeporte-logo(-white)?\.(png|jpe?g|webp)/;
  expect(files("src").filter((f) => old.test(readFileSync(f, "utf8")))).toEqual([]);
});
test("shared pictures carry the official logo", () => {
  expect(readFileSync("src/lib/share-card.ts", "utf8")).toContain("deldeporte-logo-oficial.webp");
});
