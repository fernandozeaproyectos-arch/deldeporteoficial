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

test("portada: arrastrar o pegar sube la foto, y una subida no se borra por error", () => {
  const ed = readFileSync("src/components/admin/ArticleEditor.tsx", "utf8");
  expect(ed).toContain("onDrop={(e) => { if (coverFromTransfer(e.dataTransfer))");
  expect(ed).toContain("onPaste={(e) => { if (coverFromTransfer(e.clipboardData))");
  expect(ed).toContain("✓ Foto subida a DelDeporte");
  expect(ed).toContain("Espera a que termine de subirse la portada.");
});

test("nota propia: una portada que no se puede leer no bloquea; una vacía sí", async () => {
  const { exclusiveCoverProblem } = await import("../src/lib/cover-image.server");
  const registry: any = { reason: () => null };
  const orig = globalThis.fetch;
  globalThis.fetch = (async () => new Response("x", { status: 403 })) as any;
  try {
    expect(await exclusiveCoverProblem("https://ejemplo.com/foto.jpg", registry, undefined, false, true)).toBeNull();
    expect(await exclusiveCoverProblem("https://ejemplo.com/foto.jpg", registry)).toContain("403");
    expect(await exclusiveCoverProblem("", registry, undefined, false, true)).toContain("Falta la foto de portada");
  } finally { globalThis.fetch = orig; }
  expect(readFileSync("src/lib/admin.functions.ts", "utf8")).toContain("data.id, false, own);");
});

test("el enlace de donde salió la foto se convierte en crédito", async () => {
  const { photoCreditFromUrl } = await import("../src/lib/photo-credit");
  expect(photoCreditFromUrl("https://www.realmadrid.com/es/noticias/foto")).toBe("Foto: realmadrid.com");
  expect(photoCreditFromUrl("https://upload.wikimedia.org/x/y.jpg")).toBe("Foto: Wikimedia Commons");
  expect(photoCreditFromUrl("marca.com/futbol")).toBe("Foto: marca.com");
  expect(photoCreditFromUrl("")).toBeNull();
  expect(photoCreditFromUrl("hola")).toBeNull();
  expect(readFileSync("src/components/admin/ArticleEditor.tsx", "utf8")).toContain("¿De dónde sacaste la foto? (pega el enlace)");
});
