import { expect, test } from "bun:test";
import { detectResultStage } from "../src/lib/news-verification.server";
import { composeFromFacts } from "../src/lib/news-facts.server";

test("mencionar un parcial de tenis no convierte la clasificación en marcador en vivo", () => {
  expect(
    detectResultStage(
      "El tenis español ha clasificado a tres jugadores para las ATP Finals 2026. Alcaraz dominó el primer parcial.",
    ),
  ).toBeNull();
});
test("una crónica final conserva su estado aunque relate minutos y el descanso", () => {
  expect(
    detectResultStage("Lakers ganó 124-118. Al descanso llevaba ventaja y anotó al minuto 30."),
  ).toBe("final");
  expect(detectResultStage("En vivo: ganó el primer set y se juega el segundo.")).toBe(
    "preliminar",
  );
  expect(detectResultStage("Marcador parcial 2-1, minuto 80.")).toBe("preliminar");
});
test("la redacción conserva citas completas y atribuye cada párrafo que las contiene", () => {
  const quote = "“Ganamos el primer partido. Ahora prepararemos la semifinal del torneo”.";
  const source = [
    "América registró 30 puntos durante el torneo Apertura 2026.",
    "Luis Pérez completó 900 minutos durante el torneo Apertura 2026.",
    "José Ramos disputó 20 partidos durante el torneo Apertura 2026.",
    `El entrenador del América afirmó: ${quote}`,
    "Miguel Castro registró 17 asistencias durante el torneo Apertura 2026.",
    "Pedro Sánchez registró 13 puntos durante el torneo Apertura 2026.",
  ];
  const article = composeFromFacts({
    complete: true,
    title: "América actualiza sus registros del torneo",
    description: "",
    paragraphs: source,
    sourceName: "Medio de prueba",
  });
  expect(article).not.toBeNull();
  const paragraph = article!.paragraphs.find((p) => p.includes(quote));
  expect(paragraph).toBeDefined();
  expect(paragraph).toContain("De acuerdo con Medio de prueba");
});
