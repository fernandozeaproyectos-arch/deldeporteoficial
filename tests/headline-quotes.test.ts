import { expect, test } from "bun:test";
import { closeDanglingQuote, reviewHeadline } from "../src/lib/content-quality";

test("cierra la cita que el medio dejó abierta en el titular", () => {
  expect(closeDanglingQuote('El Arbeloa más espartano: "Soy un luchador.')).toBe('El Arbeloa más espartano: "Soy un luchador"');
  expect(closeDanglingQuote("Eugenio Chacarra: “Solo me conformo con ser el mejor")).toBe("Eugenio Chacarra: “Solo me conformo con ser el mejor”");
  expect(closeDanglingQuote('Araujo: "Monterrey era un paso que necesitaba en mi carrera')).toBe('Araujo: "Monterrey era un paso que necesitaba en mi carrera"');
  expect(closeDanglingQuote('Pedri: "Ganamos" y sigue')).toBe('Pedri: "Ganamos" y sigue');
  const r = reviewHeadline('Eugenio Chacarra: "Solo me conformo con ser el mejor', { minLength: 20, preserveComplete: true });
  expect(r.reasons).not.toContain("El titular tiene comillas sin cerrar.");
});
