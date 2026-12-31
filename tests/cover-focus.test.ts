import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { coverPosition, detectFocusFromPixels, formatFocus, parseFocus } from "../src/lib/cover-focus";

function canvas(w: number, h: number, paint: (x: number, y: number) => [number, number, number]) {
  const d = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const [r, g, b] = paint(x, y); const i = (y * w + x) * 4;
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255;
  }
  return d;
}

test("el punto se guarda en cover_fit sin migración y se lee de vuelta", () => {
  expect(formatFocus({ x: 72.4, y: 18.6 })).toBe("focus:72,19");
  expect(formatFocus({ x: 140, y: -5 })).toBe("focus:100,0");
  expect(formatFocus({ x: 72, y: 19 }).length).toBeLessThanOrEqual(20);
  expect(parseFocus("focus:72,19")).toEqual({ x: 72, y: 19 });
  expect(parseFocus("cover")).toBeNull();
  expect(parseFocus("blur-frame")).toBeNull();
  expect(coverPosition("focus:72,19")).toBe("72% 19%");
  expect(coverPosition("cover")).toBe("50% 35%");
  expect(coverPosition(null)).toBe("50% 35%");
});

test("detecta una cara a la derecha en un fondo de césped", () => {
  const w = 128, h = 72;
  const d = canvas(w, h, (x, y) => ((x - 100) ** 2 + (y - 26) ** 2 < 90 ? [224, 172, 140] : [40, 120, 50]));
  const f = detectFocusFromPixels(d, w, h);
  expect(f.x).toBeGreaterThan(70);
  expect(f.y).toBeLessThan(40);
});

test("sin piel, va a la zona con más detalle", () => {
  const w = 128, h = 72;
  const d = canvas(w, h, (x, y) => (x < 40 && y > 20 && y < 55 ? ((x + y) % 2 ? [255, 255, 255] : [0, 0, 0]) : [30, 60, 140]));
  const f = detectFocusFromPixels(d, w, h);
  expect(f.x).toBeLessThan(35);
});

test("imagen lisa o vacía: posición por defecto", () => {
  expect(detectFocusFromPixels(canvas(64, 36, () => [90, 90, 90]), 64, 36)).toEqual({ x: 50, y: 35 });
  expect(detectFocusFromPixels([], 0, 0)).toEqual({ x: 50, y: 35 });
});

test("el editor centra al subir y todas las portadas usan el punto guardado", () => {
  const ed = readFileSync("src/components/admin/ArticleEditor.tsx", "utf8");
  expect(ed).toContain("detectFocus(localPreview)");
  expect(ed).toContain('cover_fit: initial?.cover_fit ?? "cover"');
  expect(readFileSync("src/components/SmartCover.tsx", "utf8")).toContain("coverPosition(fit)");
  expect(readFileSync("src/components/HeroSlider.tsx", "utf8")).toContain("fit={a.cover_fit}");
});

test("las portadas se suben como JPG de 2400 px como máximo", async () => {
  const { coverTargetSize } = await import("../src/lib/cover-normalize");
  expect(coverTargetSize(4032, 3024)).toEqual({ width: 2400, height: 1800 });
  expect(coverTargetSize(3000, 6000)).toEqual({ width: 1200, height: 2400 });
  expect(coverTargetSize(1200, 675)).toEqual({ width: 1200, height: 675 });
  const ed = readFileSync("src/components/admin/ArticleEditor.tsx", "utf8");
  expect(ed).toContain("const file = await normalizeCoverFile(original);");
});
