import { expect, test } from "bun:test";
import { redactFactualSentence } from "../src/lib/factual-redaction";
import { writeRssArticle } from "../src/lib/rss-editorial-engine.server";
import { sourceCopyReasons } from "../src/lib/content-quality";

test("reconstruye relaciones explícitas sin cambiar nombres, marcadores o fechas", () => {
  expect(redactFactualSentence("El América venció 2-1 al Cruz Azul en el Estadio Azteca.")).toBe(
    "El triunfo correspondió al América: 2-1 frente a Cruz Azul en el Estadio Azteca.",
  );
  expect(redactFactualSentence("Henry Martín anotó dos goles en la jornada 9.")).toBe(
    "La aportación goleadora de Henry Martín fue de dos tantos en la jornada 9.",
  );
  expect(
    redactFactualSentence("Carlos Alcaraz registró 14 saques directos en Melbourne."),
  ).toContain("Carlos Alcaraz quedó en 14 saques directos en Melbourne");
  expect(redactFactualSentence("Jude Bellingham renovó su contrato hasta 2030.")).toContain(
    "Jude Bellingham tendrá vigencia hasta 2030",
  );
});
test("deja sin reinterpretar citas, rumores, negaciones y relaciones desconocidas", () => {
  for (const text of [
    "Henry Martín dijo: “Anotó dos goles en la jornada 9”.",
    "Henry Martín no anotó dos goles en la jornada 9.",
    "Según Récord, Henry Martín anotó dos goles en la jornada 9.",
    "El técnico afirmó que Henry Martín anotó dos goles en la jornada 9.",
    "Henry Martín podría haber anotado dos goles.",
    "Henry Martín emocionó al público en el Estadio Azteca.",
  ])
    expect(redactFactualSentence(text)).toBeNull();
});
test("RSS produce una nota completa de hechos con redacción distinta y supera el control de copia", () => {
  // Material ficticio para probar el redactor, no para publicar una noticia real.
  const facts = [
    "El América venció 2-1 al Cruz Azul en el Estadio Azteca.",
    "Henry Martín anotó dos goles durante la jornada 9 del torneo.",
    "Luis Pérez registró 15 intervenciones durante el torneo Apertura 2026.",
    "Carlos Méndez registró 12 asistencias durante el torneo Apertura 2026.",
    "Andrés García completó 950 minutos durante el torneo Apertura 2026.",
    "José Rodríguez disputó 11 partidos durante el torneo Apertura 2026.",
    "Pedro Sánchez registró 13 puntos durante el torneo Apertura 2026.",
    "Manuel López completó 850 minutos durante el torneo Apertura 2026.",
    "Ricardo Torres registró 14 intervenciones durante el torneo Apertura 2026.",
    "Fernando Ruiz disputó 10 partidos durante el torneo Apertura 2026.",
    "Jorge Ramírez completó 700 minutos durante el torneo Apertura 2026.",
    "Miguel Castro registró 17 asistencias durante el torneo Apertura 2026.",
  ];
  const now = Date.parse("2026-11-07T18:00:00Z");
  const article = writeRssArticle({
    title: "América vence 2-1 a Cruz Azul y actualiza sus registros del torneo",
    description: facts[0],
    extractedParagraphs: facts,
    sourceName: "Medio de prueba",
    publishedAt: new Date(now - 3600_000).toISOString(),
    now,
  });
  expect(article).not.toBeNull();
  expect(article!.content.length).toBeGreaterThanOrEqual(700);
  expect(article!.content.split("\n\n").length).toBeGreaterThanOrEqual(3);
  expect(article!.content).toContain("Medio de prueba");
  expect(article!.content).toContain("950 minutos");
  expect(sourceCopyReasons(article!.content, facts.join("\n\n"))).toEqual([]);
});
