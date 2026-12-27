import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { storyCard } from "../src/lib/share-cards";

const id = "ee2229ec-3845-467c-90fb-64d8a5bde1a5";
const story = {
  id, slug: "nota", title: "San Lorenzo define a su nuevo entrenador", excerpt: "El club argentino anunciará al técnico esta semana.",
  category: "futbol", image_url: "https://www.deldeporte.com/api/public/article-image?path=x", image_status: "stored",
  image_credit: " Imago7 ", author: "EL KELBYS", published_at: "2026-12-28T03:00:00Z",
} as never as Parameters<typeof storyCard>[0];

test("la ficha de una nota lleva foto propia, crédito, firma y fecha de México", () => {
  const card = storyCard(story);
  expect(card).toMatchObject({ section: "Fútbol", headline: story.title, photo: `/api/public/article-image?article=${id}`, credit: "Imago7", author: "EL KELBYS" });
  expect(card.date).toMatch(/27 dic 2026/);
});
test("sin foto verificada o sin firma no inventa nada", () => {
  const card = storyCard({ ...story, image_status: "missing", author: "", category: "tenis" } as never);
  expect(card).toMatchObject({ photo: null, author: "Redacción DelDeporte", label: null, section: "Más deportes" });
});
test("la ventana sólo ofrece enviar, copiar y descargar", () => {
  const source = readFileSync("src/components/share/ShareButton.tsx", "utf8");
  expect(source).not.toMatch(/wa\.me|facebook\.com|twitter\.com|instagram\.com/);
  for (const label of ["Enviar la imagen", "Copiar enlace", "Descargar la imagen"]) expect(source).toContain(label);
});
