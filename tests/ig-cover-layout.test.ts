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

describe("Cuatro diseños que se turnan", () => {
  it("se alternan en orden sin repetir dos seguidos", async () => {
    const { variantForTurn } = await import("../src/lib/ig-cover.server");
    const seq = [0, 1, 2, 3, 4, 5].map(variantForTurn);
    expect(seq).toEqual(["clasica", "sangre", "luz", "diagonal", "clasica", "sangre"]);
    for (let i = 1; i < seq.length; i++) expect(seq[i]).not.toBe(seq[i - 1]);
  });

  it("cada diseño lleva DELDEPORTE.COM o la cuenta, el logo y el titular dentro del área", async () => {
    const { coverSvgVariant, COVER_VARIANTS } = await import("../src/lib/ig-cover.server");
    for (const v of COVER_VARIANTS) {
      const svg = coverSvgVariant(v, "x", "x", long, "real-madrid");
      expect(svg).toMatch(/DELDEPORTE\.COM/);
      expect(svg).toContain("REAL MADRID");
      const ys = [
        ...svg.matchAll(
          /<text x="\d+" y="(\d+)"[^>]*font-size="([3-5]\d)"[^>]*fill="#(?:ffffff|04140b)"/g,
        ),
      ].map((m) => Number(m[1]));
      expect(ys.length).toBeGreaterThan(0);
      expect(Math.max(...ys)).toBeLessThanOrEqual(1350 - 110);
    }
  });

  it("la dirección del diseño va en el nombre del archivo y la ruta la entiende", async () => {
    const { coverUrlForSlug } = await import("../src/lib/ig-cover.server");
    expect(decodeURIComponent(coverUrlForSlug("nota", undefined, "luz"))).toContain(
      "/ig-cover/nota.luz.svg",
    );
    expect(decodeURIComponent(coverUrlForSlug("nota"))).toContain("/ig-cover/nota.svg");
  });
});
