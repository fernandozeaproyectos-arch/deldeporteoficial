import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { reviewPublication } from "../src/lib/content-quality";

const body = [
  "Kelbys estuvo en Valdebebas durante toda la mañana y grabó la salida de los jugadores del Real Madrid tras el entrenamiento previo al partido del fin de semana.",
  "Vinícius fue el más aplaudido por los aficionados que esperaban en la puerta, y se detuvo unos segundos para saludar antes de subir a su coche camino de casa.",
  "Courtois y Lunin salieron juntos minutos después, en un ambiente tranquilo que contrasta con la presión de una semana decisiva para el equipo blanco en la liga.",
  "Nuestro corresponsal seguirá informando desde la ciudad deportiva con vídeos propios de cada sesión hasta el día del partido en el Santiago Bernabéu.",
].join("\n\n");

test("nota original: sin fuente externa no aparece el aviso de fuente", () => {
  const r = reviewPublication({ title: "Así salieron los jugadores del Madrid de Valdebebas", excerpt: "Nuestro corresponsal grabó la salida de los jugadores del Real Madrid tras el entrenamiento.", content: body, newsroom: true, preserveHeadline: true });
  expect(r.reasons.join(" ")).not.toContain("fuente original");
});

test("nota con fuente externa sigue exigiendo URL válida", () => {
  const r = reviewPublication({ title: "Así salieron los jugadores del Madrid de Valdebebas", excerpt: "Nuestro corresponsal grabó la salida de los jugadores del Real Madrid tras el entrenamiento.", content: body, source: "Marca", sourceUrl: null, newsroom: true, preserveHeadline: true });
  expect(r.reasons.join(" ")).toContain("fuente original");
});

test("el aviso de frase cortada muestra dónde termina el texto", () => {
  const r = reviewPublication({ title: "Así salieron los jugadores del Madrid de Valdebebas", excerpt: "Nuestro corresponsal grabó la salida de los jugadores del Real Madrid tras el entrenamiento.", content: body + "\n\nMañana volveremos a estar con", newsroom: true, preserveHeadline: true });
  expect(r.reasons.join(" ")).toContain("Mañana volveremos a estar con»");
});

test("el editor y el servidor reconocen la nota original", () => {
  const ed = readFileSync("src/components/admin/ArticleEditor.tsx", "utf8");
  expect(ed).toContain("Nota original de DelDeporte");
  expect(ed).toContain("payload.own_content = true");
  const srv = readFileSync("src/lib/admin.functions.ts", "utf8");
  expect(srv).toContain('data.source = "DelDeporte"');
  expect(srv).toContain("...(own ? {} : { source: data.source ?? null, sourceUrl: data.source_url ?? null })");
});

test("palabras con ñ o tilde al final no cuentan como frase cortada", async () => {
  const { endsAbruptly } = await import("../src/lib/content-quality");
  expect(endsAbruptly("Con información y material exclusivo de nuestro corresponsal Kelbys desde Madrid, España.")).toBe(false);
  expect(endsAbruptly("El partido se jugará el mismo día.")).toBe(false);
  expect(endsAbruptly("Ganó la Champions por segunda vez en Lisboa y Viña.")).toBe(false);
  expect(endsAbruptly("Mañana volveremos a estar con")).toBe(true);
  expect(endsAbruptly("El equipo viajará a")).toBe(true);
});
