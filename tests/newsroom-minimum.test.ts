import { expect, test } from "bun:test";
import { reviewPublication } from "../src/lib/content-quality";

const excerpt = "El Toluca venció al América en el Nemesio Díez y quedó como líder del torneo con quince puntos.";
const first = "El Toluca venció al América en el estadio Nemesio Díez y quedó como líder del torneo con quince puntos, después de una noche de mucha intensidad ante su afición.";
const second = "El conjunto local abrió el marcador antes del descanso con un remate dentro del área y supo administrar la ventaja, mientras el rival buscaba el empate por las bandas sin encontrar espacios claros para rematar.";
const third = "En la segunda mitad llegó otro tanto de cabeza tras un tiro de esquina, y el portero sostuvo el resultado con dos intervenciones decisivas. La próxima jornada, el equipo visitará a Pachuca con la misión de conservar la cima, y el entrenador adelantó que hará cambios para dar descanso a varios titulares.";
const extra = "La directiva informó que las entradas para el siguiente partido en casa saldrán a la venta el martes por la mañana, y pidió a los aficionados llegar con tiempo al estadio.";
const review = (paragraphs: string[], newsroom = true, glue = "\n\n") =>
  reviewPublication({ title: "Toluca vence al América y toma el liderato del torneo", excerpt, content: paragraphs.join(glue), newsroom, preserveHeadline: true });
const minimum = (r: ReturnType<typeof review>) => r.reasons.filter((x) => /mínimo/.test(x));

test("tres párrafos propios pasan aunque el primero se parezca a la entradilla", () => {
  const result = review([first, second, third]);
  expect(minimum(result)).toEqual([]);
  expect(result.clean.content).toContain(first);
  expect(minimum(review([first, second, third], false))).toHaveLength(1);
});
test("un salto de línea simple también separa párrafos", () => {
  expect(minimum(review([second, third, extra], true, "\n"))).toEqual([]);
});
test("dos párrafos con palabras suficientes bastan", () => {
  expect(minimum(review([`${second} ${extra}`, third]))).toEqual([]);
});
test("una nota corta dice cuánto le falta", () => {
  expect(minimum(review([first]))[0]).toMatch(/^La nota tiene \d+ palabras y 1 párrafo; el mínimo es 80 palabras y 2 párrafos\.$/);
  expect(minimum(review([`${second} ${extra} ${third}`]))).toHaveLength(1);
});
