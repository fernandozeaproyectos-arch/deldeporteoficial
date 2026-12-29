import { describe, expect, it } from "bun:test";
import { coverSvg, fitTextInBox } from "../src/lib/ig-cover.server";

const long =
  "El Real Madrid confirma la lesión de Mbappé y estará fuera varias semanas antes del Clásico ante el Barcelona en el Bernabéu";

describe("Portada de Instagram", () => {
  it("DELDEPORTE.COM va arriba a la derecha, en la fila de la categoría", () => {
    const svg = coverSvg(
      "x",
      "x",
      "Luto en México: falleció la esposa de Julián Quiñones",
      "futbol",
    );
    expect(svg).toMatch(/text-anchor="end"[^>]*>DELDEPORTE\.COM</);
    const brandY = Number(
      svg.match(/<text x="\d+" y="(\d+)" text-anchor="end"[^>]*>DELDEPORTE\.COM/)![1],
    );
    const firstTitleY = Number(
      svg.match(/<text x="88" y="(\d+)"[^>]*font-size="(?:[3-5]\d)"[^>]*fill="#ffffff"/)![1],
    );
    expect(brandY).toBeLessThan(firstTitleY - 40);
  });

  it("el titular nunca baja hasta el logo, aunque sea muy largo", () => {
    for (const t of [long, long + " " + long]) {
      const f = fitTextInBox(t.toUpperCase(), 904, 5, 56, 30, 930, 1210);
      expect(f.y + (f.lines.length - 1) * f.lineHeight).toBeLessThanOrEqual(1210);
    }
  });
});
