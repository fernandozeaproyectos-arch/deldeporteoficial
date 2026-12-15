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

import { archiveLinks, legacyCategory, relevantStories } from "../src/lib/archive-links";
import { sitemapImage } from "../src/lib/editorial-seo";

test("las dos imágenes de Search Console se emiten con dominio y XML válido", () => {
  for (const id of ["b827215c-25af-4317-8b19-4fa1158e2aec","3ebb9726-80a7-4cea-b9a6-f067da7d386e"]) {
    expect(sitemapImage("/api/public/media/"+id)).toContain("<image:loc>https://deldeporte.com/api/public/media/"+id+"</image:loc>");
  }
  expect(sitemapImage("/imagen?a=1&b=2")).toContain("&amp;");
  for (const src of ["//host/image","/sign/x","/img?token=private","foo","http://host/x"]) expect(sitemapImage(src)).toBe("");
});
test("solo redirige secciones equivalentes", () => {
  expect(legacyCategory("/category/futbol/page/3/")).toBe("/categoria/futbol?pagina=3");
  expect(legacyCategory("/category/nfl/")).toBe("/categoria/nfl");
  for(const path of ["/category/mundial-2026/","/category/padel/feed/","/admin","/category/nfl/page/3"]) expect(legacyCategory(path)).toBeUndefined();
});
test("archivo sin páginas fantasma y enlaces a páginas profundas", () => {
  expect(archiveLinks(1,2)).toEqual([1,2]);
  expect(archiveLinks(1,32)).toEqual([1,2,5,10,15,20,25,30,32]);
  expect(archiveLinks(32,32)).toContain(31);
});
test("prioriza coincidencias deportivas y evita repetir el titular", () => {
  const item = {title:"Entrena el Real Madrid"};
  const other = {title:"Noticias de tenis"};
  const match = {title:"Convocatoria del Real Madrid"};
  expect(relevantStories(item,[other,item,match,match])).toEqual([match,other]);
});
