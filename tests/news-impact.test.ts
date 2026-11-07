import { expect, test } from "bun:test";
import { newsImpact, impactVerificationReason } from "../src/lib/news-impact";
import { editorialScore } from "../src/lib/news-priority";

// Fixtures hipotéticos de clasificación: no afirman sucesos reales.
const retirement = "Cristiano Ronaldo anuncia su retiro de la selección de Portugal";
test("retiros de figuras y acontecimientos históricos reciben prioridad extraordinaria", () => {
  expect(newsImpact(retirement)).toBe("retiro");
  expect(newsImpact("Real Madrid confirma el fichaje más caro de la historia")).toBe(
    "fichaje-historico",
  );
  expect(newsImpact("Messi establece un récord mundial de goles")).toBe("record");
  expect(newsImpact("FIFA anuncia el cambio de sede oficial de la Copa Mundial")).toBe(
    "anuncio-trascendente",
  );
  expect(editorialScore({ title: retirement }).score).toBeGreaterThan(
    editorialScore({ title: "Champions League: previa de la jornada" }).score,
  );
});
test("rumores, desmentidos, resultados ordinarios y retirada de una carrera no obtienen el impulso", () => {
  for (const text of [
    "Rumores: " + retirement,
    "Cristiano no se retira de la selección de Portugal",
    "Es falso que Cristiano anunció su retiro de la selección",
    "Cristiano podría anunciar su retiro del fútbol",
    "Hamilton se retira de la carrera por una avería",
    "Cristiano marca un gol con Portugal",
  ])
    expect(newsImpact(text)).toBeNull();
});
test("un titular de impacto no se considera confirmado por sus propias palabras", () => {
  expect(
    impactVerificationReason(retirement, {
      official: false,
      status: "single-source",
      unconfirmed: false,
    }),
  ).not.toBeNull();
  expect(
    impactVerificationReason(retirement, {
      official: true,
      status: "single-source",
      unconfirmed: false,
    }),
  ).toBeNull();
  expect(
    impactVerificationReason(retirement, {
      official: false,
      status: "verified",
      unconfirmed: false,
    }),
  ).toBeNull();
  expect(
    impactVerificationReason(retirement, {
      official: true,
      status: "conflict",
      unconfirmed: false,
    }),
  ).not.toBeNull();
});
