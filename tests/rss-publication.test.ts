import { expect, test } from "bun:test";
import { rssOriginalityReasons, rssStructureReason } from "../src/lib/rss-publication";
import { reviewArticleQuality, reviewPublication } from "../src/lib/content-quality";
import { validateNewsDraft } from "../src/lib/news-source";

const paragraphs = [
  "El América ganó 2-1 ante Cruz Azul en la jornada nueve del torneo Apertura. La victoria quedó registrada en el Estadio Azteca durante el encuentro del sábado.",
  "Henry Martín aportó dos tantos para el América en ese partido de Liga MX. La asistencia de Alejandro Zendejas permitió el segundo gol al minuto 67 del encuentro.",
  "El América llegó a 21 puntos tras nueve jornadas del torneo Apertura de Liga MX. Su siguiente compromiso será contra Monterrey el sábado en el Estadio Azteca.",
];
const draft = {
  title: "América vence a Cruz Azul",
  excerpt:
    "Henry Martín aportó dos tantos para el América en ese partido de Liga MX, con una asistencia de Alejandro Zendejas.",
  content: paragraphs.join("\n\n"),
};
test("RSS acepta tres párrafos informativos sin exigir 180 palabras ni 700 caracteres", () => {
  expect(draft.content.length).toBeLessThan(700);
  expect(rssStructureReason(draft.content)).toBeNull();
  expect(validateNewsDraft(draft, { editorialMode: "rss", declaredCategory: "futbol" })).toEqual(
    [],
  );
  expect(reviewArticleQuality({ ...draft, editorialMode: "rss" }).ok).toBe(true);
  expect(rssStructureReason(paragraphs.slice(0, 2).join("\n\n"))).not.toBeNull();
});
test("RSS conserva el primer párrafo aunque la entradilla lo resuma", () => {
  const result = reviewPublication({
    ...draft,
    title: "América vence 2-1 a Cruz Azul en el torneo Apertura",
    excerpt: paragraphs[0]!,
    editorialMode: "rss",
    automatic: true,
    category: "futbol",
    source: "Medio de prueba",
    sourceUrl: "https://example.org/deporte/america",
    sourceText:
      "La información de contraste utiliza otras palabras y confirma los datos del encuentro.",
  });
  expect(result.clean.content.split("\n\n")).toHaveLength(3);
  expect(result.clean.content).toContain(paragraphs[0]!);
});
test("coincidencia de hechos no equivale a redacción copiada; las frases largas sí se bloquean", () => {
  const source =
    "El conjunto mexicano abrió el marcador con una jugada colectiva que comenzó en el campo propio y terminó con una definición cruzada.";
  expect(rssOriginalityReasons(source, source).length).toBeGreaterThan(0);
  expect(
    rssOriginalityReasons(
      "El América consiguió un triunfo por 2-1 frente a Cruz Azul en Liga MX.",
      "Cruz Azul perdió 1-2 con el América durante la jornada de la Liga MX.",
    ),
  ).toEqual([]);
});
test("sólo se admiten citas breves, presentes en la fuente y atribuidas", () => {
  const quote = "El equipo trabajó con orden durante todo el partido";
  expect(rssOriginalityReasons(`De acuerdo con el entrenador, “${quote}”.`, quote)).toEqual([]);
  expect(rssOriginalityReasons(`“${quote}”.`, quote)).toContain("Cita textual sin atribución.");
  expect(
    rssOriginalityReasons(`De acuerdo con el entrenador, “Ganaremos todos los partidos”.`, quote),
  ).toContain("La cita no aparece en el material de origen.");
});

test("la estructura completa admite cuatro, ocho o más párrafos y no exige relleno", () => {
  for (const count of [4, 8, 16]) {
    const content = Array.from(
      { length: count },
      (_, i) =>
        `El América completó la jornada ${i + 1} del torneo Apertura con información confirmada sobre su participación y sus registros deportivos.`,
    ).join("\n\n");
    expect(rssStructureReason(content)).toBeNull();
  }
});

test("redacción completa conserva hechos tardíos y estadísticas similares sin un límite de diez párrafos", async () => {
  const { writeRssArticle } = await import("../src/lib/rss-editorial-engine.server");
  const now = Date.parse("2026-11-07T18:00:00Z");
  const facts = Array.from(
    { length: 28 },
    (_, i) =>
      `El América registró ${i + 1} puntos durante la jornada ${i + 1} del torneo Apertura mexicano.`,
  );
  const article = writeRssArticle({
    title: "América actualiza sus registros por jornada en el torneo Apertura",
    description: facts[0],
    extractedParagraphs: facts,
    sourceName: "Fuente deportiva de prueba",
    publishedAt: new Date(now - 3600_000).toISOString(),
    now,
  });
  expect(article).not.toBeNull();
  expect(article!.content.split("\n\n").length).toBeGreaterThan(10);
  expect(article!.content).toContain("28 puntos");
  expect(article!.content).toContain("jornada 28");
  expect(article!.content).toContain("27 puntos");
  expect(article!.content).not.toContain("…");
  expect(reviewArticleQuality({ ...article!, editorialMode: "rss" }).ok).toBe(true);
});

test("la extracción completa conserva los datos del final de un artículo largo", async () => {
  const { fetchAndSummarize } = await import("../src/lib/article-extractor.server");
  const paragraphs = Array.from(
    { length: 24 },
    (_, i) =>
      `El América registró ${i + 1} puntos durante la jornada ${i + 1} del torneo Apertura mexicano y completó los minutos reglamentarios del encuentro.`,
  );
  const html = `<html><script type="application/ld+json">${JSON.stringify({ "@type": "NewsArticle", articleBody: paragraphs.join("\n") })}</script></html>`;
  const result = await fetchAndSummarize("https://example.org/america", {
    title: "América y sus registros del torneo Apertura",
    complete: true,
    fetchImpl: (async () => new Response(html)) as typeof fetch,
  });
  expect(result?.paragraphs.join(" ")).toContain("jornada 24");
});

import { describe } from "bun:test";
import { rssRoom, rssDayStart, RSS_DAILY_TARGET, RSS_MAX_PER_CYCLE } from "../src/lib/rss-publication";

describe("RSS publication without AI", () => {
  test("targets 80 daily, with enough capacity across 48 half-hour cycles", () => {
    expect(RSS_DAILY_TARGET).toBe(80);
    expect(RSS_MAX_PER_CYCLE * 48).toBeGreaterThanOrEqual(80);
    expect(rssRoom(79)).toBe(1);
    expect(rssRoom(86)).toBe(0);
  });
  test("does not exceed the agreed 80 daily publications", () => {
    expect(rssRoom(80)).toBe(0);
    expect(rssRoom(85)).toBe(0);
  });
  test("counts publications by the Mexico editorial day", () => {
    expect(rssDayStart(new Date("2026-11-07T01:05:00Z"))).toBe("2026-11-06T06:00:00.000Z");
    expect(rssDayStart(new Date("2026-11-07T06:00:00Z"))).toBe("2026-11-07T06:00:00.000Z");
  });
});