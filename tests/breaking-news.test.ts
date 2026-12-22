import { expect, test } from "bun:test";
import { isUrgentHeadline, showsBreaking } from "../src/lib/news-priority";

const NOW = Date.parse("2026-12-22T18:00:00Z");
const ago = (hours: number) => new Date(NOW - hours * 3_600_000).toISOString();

test("a new fact is urgent", () => {
  for (const title of [
    "¡Oficial! Diego Alonso es nuevo entrenador del Toluca para el Clausura 2027",
    "Bombazo en la Fórmula 1: Fred Vasseur renunció como director de Ferrari",
    "Asaltaron la casa de Ionut Radu, arquero del Celta",
    "Atlético Tucumán oficializó a Troglio",
  ]) expect(isUrgentHeadline(title), title).toBe(true);
});

test("lists, questions and retrospectives never are", () => {
  for (const title of [
    "Estos han sido los fichajes más llamativos del América en la era de Santiago Baños",
    "¿Qué es AmePass Clausura 27? El abono oficial del Club América",
    "El uno por uno de River campeón ante Belgrano",
    "Los cinco partidos imperdibles de la NFL antes de que termine el 2026",
    "Las Guerreras solo tienen futuro",
    "¿Quién será el nuevo jefe de Ferrari en F1 tras Vasseur?",
  ]) expect(isUrgentHeadline(title), title).toBe(false);
});

test("the label expires, and an editor's choice is respected for a day", () => {
  const urgent = "Vasseur renunció como director de Ferrari";
  expect(showsBreaking({ title: urgent, published_at: ago(2), automated: true }, NOW)).toBe(true);
  expect(showsBreaking({ title: urgent, published_at: ago(7), automated: true }, NOW)).toBe(false);
  expect(showsBreaking({ title: "Las perlas de Messi", published_at: ago(1), automated: true }, NOW)).toBe(false);
  expect(showsBreaking({ title: "Las perlas de Messi", published_at: ago(20) }, NOW)).toBe(true);
  expect(showsBreaking({ title: "Las perlas de Messi", published_at: ago(25) }, NOW)).toBe(false);
});
