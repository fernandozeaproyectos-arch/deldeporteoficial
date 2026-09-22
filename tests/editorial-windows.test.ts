import { describe, expect, it } from "bun:test";
import { clasicoWindow, isClasicoTopic, isScoreOnlyAngle } from "../src/lib/news-priority";
import { isDisplayable } from "../src/lib/display-quality";

const KICKOFF = "2026-09-20T02:00:00.000Z";
const at = (hoursAfter: number) => Date.parse(KICKOFF) + hoursAfter * 3_600_000;

describe("ventana especial América – Chivas", () => {
  const text = "América y Chivas empataron 2-2 en el Clásico Nacional";

  it("detecta el tema real", () => {
    expect(isClasicoTopic(text)).toBe(true);
    expect(isClasicoTopic("Real Madrid gana en LaLiga")).toBe(false);
  });

  it("previa desde 24 horas antes", () => {
    expect(clasicoWindow(text, { eventAt: KICKOFF, now: at(-20) }).phase).toBe("previa");
    expect(clasicoWindow(text, { eventAt: KICKOFF, now: at(-30) }).phase).toBe("fuera");
  });

  it("a las 5 horas admite el resultado inmediato", () => {
    const w = clasicoWindow(text, { eventAt: KICKOFF, now: at(5) });
    expect(w.phase).toBe("resultado-inmediato");
    expect(w.allowScoreOnly).toBe(true);
  });

  it("a las 24 y 48 horas exige un ángulo posterior", () => {
    for (const h of [24, 48]) {
      const w = clasicoWindow(text, { eventAt: KICKOFF, now: at(h) });
      expect(w.phase).toBe("posterior");
      expect(w.allowScoreOnly).toBe(false);
    }
  });

  it("a las 73 horas queda fuera de la ventana", () => {
    expect(clasicoWindow(text, { eventAt: KICKOFF, now: at(73) }).phase).toBe("fuera");
  });

  it("distingue una nota que sólo repite el marcador", () => {
    expect(isScoreOnlyAngle("América y Chivas empataron 2-2")).toBe(true);
    expect(
      isScoreOnlyAngle("Las reacciones tras el empate: Chivas pierde posiciones en la tabla"),
    ).toBe(false);
  });
});

describe("filtro de contenido visible", () => {
  const ok = {
    title: "Chivas suma su primera victoria del Apertura ante Pumas en el Akron",
    excerpt: "El Rebaño ganó con goles en la segunda mitad.",
    category: "futbol",
    status: "published",
  };

  it("acepta una nota correcta", () => {
    expect(isDisplayable(ok)).toBe(true);
  });

  it("rechaza los titulares defectuosos indicados", () => {
    const blocked = [
      "América protagonizan la Jornada 8 del Apertura 2026 de la Liga MX este sábado",
      "Madrid.- El inglés Lando Norris (McLaren)",
      "Alexander Zverev defeats Khachanov in straight sets",
      "El argentino, cuya carrera estuvo marcada por las lesiones",
      "La presión aumenta para todos, mientras que ninguno de ellos parece dispuesto a asumir ninguna etiqueta",
    ];
    for (const title of blocked) {
      expect(isDisplayable({ title, status: "published" })).toBe(false);
    }
  });

  it("rechaza notas con marca de revisión o titular cortado", () => {
    expect(isDisplayable({ ...ok, review_reason: "titular incompleto" })).toBe(false);
    expect(isDisplayable({ ...ok, title: "Chivas suma su primera victoria del Apertura ante," })).toBe(false);
  });
});
