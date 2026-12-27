import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { compareTexts, indexable, storySlug } from "../src/lib/translations";
import { allowed } from "../src/lib/editorial-access";

const text = (content: string) => ({ title: "Título", excerpt: "", content });
test("avisa de cifras, enlaces y formato distintos, no de separadores", () => {
  expect(compareTexts(text("<p>Más de 60.000 personas</p>"), text("<p>More than 60,000 people</p>"))).toEqual([]);
  expect(compareTexts(text("6 goles en 17 partidos"), text("6 goals in 71 matches")).length).toBe(2);
  expect(compareTexts(text("Sigue a @elkelbys"), text("Follow @kelbys")).length).toBe(1);
  expect(compareTexts(text("<p>Uno</p><p>Dos</p>"), text("<p>One two</p>")).length).toBe(1);
});
test("sólo se indexa con el mínimo de palabras", () => {
  expect(indexable("palabra ".repeat(79))).toBe(false);
  expect(indexable("<p>" + "palabra ".repeat(80) + "</p>")).toBe(true);
});
test("direcciones limpias", () => expect(storySlug("Raúl Asencio's gesture: São Paulo!")).toBe("raul-asencios-gesture-sao-paulo"));
test("sólo quien publica gestiona traducciones", () => {
  expect(allowed(["admin"], "translations")).toBe(true);
  expect(allowed([], "translations")).toBe(false);
});
test("el filtro del corresponsal no depende del idioma", () => {
  const source = readFileSync(new URL("../src/components/Editorial.tsx", import.meta.url), "utf8");
  expect(source).not.toMatch(/=== "Todo"/);
});
