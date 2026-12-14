import { test, expect } from "bun:test";
import { archivePath, privateRoute, publicImage, videoEntry } from "../src/lib/editorial-seo";
import { overlap, reviewSignals } from "../src/lib/editorial-review";
const video = {
  slug: "video",
  title: "A & B",
  excerpt: "Madrid <hoy>",
  published_at: "2026-12-12T12:00Z",
  video_url: "/api/public/media/303429a9-75f9-421a-8aab-77c3d2e20468",
  image_url: "/api/public/media/3ebb9726-80a7-4cea-b9a6-f067da7d386e",
  kind: "Vídeo",
};
test("XML absoluto, seguro y sin recursos efímeros", () => {
  const result = videoEntry(video, Date.UTC(2027, 1));
  expect(result).toContain("A &amp; B");
  expect(result).toContain("&lt;hoy&gt;");
  expect(result).toContain("https://deldeporte.com/api/public/media");
  for (const patch of [
    { image_url: null },
    { video_url: "https://example.com" },
    { stream: "Finalizada" },
    { excerpt: "" },
    { published_at: "2030-01-01" },
  ])
    expect(videoEntry({ ...video, ...patch }, Date.UTC(2027, 1))).toBe("");
  expect(publicImage("https://example.com/a?token=temp")).toBeUndefined();
});
test("sin techo de cuatro mapas y sin rutas privadas", () => {
  expect(archivePath(4)).toBe("/sitemap-articles-4.xml");
  expect(archivePath(5)).toBe("/archivo-sitemap/5.xml");
  for (const path of ["/admin/corresponsales", "/buscar", "/mi-redaccion", "/auth"])
    expect(privateRoute(path)).toBe(true);
  expect(privateRoute("/noticia/admin")).toBe(false);
});
test("revisión de reproducciones extensas y títulos ajenos", () => {
  const a = Array.from({ length: 140 }, (_, i) => "palabra" + i).join(" ");
  expect(overlap(a, a)).toBe(1);
  expect(reviewSignals("Jornada", a, a)).toHaveLength(1);
  expect(reviewSignals("Jornada", a, "fuente distinta")).toHaveLength(0);
  expect(
    reviewSignals("Bombazo en Madrid", a + "\n\n" + a + "\nLee también: otro partido", ""),
  ).toHaveLength(3);
});

import { sportsEntities } from "../src/lib/sports-entities";
test("evita atribuir equipos a una ciudad o un apellido ambiguo", () => {
  expect(sportsEntities("Madrid, Barcelona y América")).toBeUndefined();
  expect(sportsEntities("Real Madrid y FC Barcelona")).toHaveLength(2);
});

test("señala apertura calcada o fecha truncada sin inventar una corrección", () => {
  const title = "El equipo de Madrid prepara su próximo partido en casa";
  expect(
    reviewSignals(title, "De acuerdo con el diario, " + title + ". Más datos.", ""),
  ).toHaveLength(1);
  expect(reviewSignals(title, "El estadio fue inaugurado el con un partido.", "")).toHaveLength(1);
  expect(
    reviewSignals(title, "El estadio fue inaugurado el sábado con un partido.", ""),
  ).toHaveLength(0);
});
