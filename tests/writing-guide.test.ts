import { expect, test } from "bun:test";
import { MIN_WORDS, textLevel, wordCount } from "../src/lib/writing-guide";

test("cuenta palabras reales y clasifica el texto", () => {
  expect(wordCount("<p>Kelbys en Valdebebas, ¡qué día!</p> https://x.com/a")).toBe(5);
  expect(textLevel(0)).toBe("vacio");
  expect(textLevel(100)).toBe("corto");
  expect(textLevel(250)).toBe("casi");
  expect(textLevel(MIN_WORDS)).toBe("bien");
});
