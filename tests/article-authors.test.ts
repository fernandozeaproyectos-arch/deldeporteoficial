import { expect, test } from "bun:test";
import { authorChoices, cleanAuthor, DEFAULT_AUTHOR, sameAuthor } from "../src/lib/article-authors";

test("the newsroom signs unless somebody else is chosen", () => {
  for (const empty of [undefined, null, "", "   "]) expect(cleanAuthor(empty)).toBe(DEFAULT_AUTHOR);
  expect(cleanAuthor("  Ana   Ruiz ")).toBe("Ana Ruiz");
  expect(authorChoices(["EL KELBYS", "steven cudriz"])).toEqual([DEFAULT_AUTHOR, "Steven Cudriz", "EL KELBYS"]);
  expect(sameAuthor("El Kelbys", "EL KELBYS")).toBe(true);
});
