import { describe, it, expect } from "vitest";
import { normalizeGeneratedDraft, draftShapeReason } from "@/lib/draft-normalizer";
import {
  reviewPublication,
  hasMixedSports,
  detectSportCategory,
  EXCERPT_ALLOWED_RANGE,
  EXCERPT_IDEAL_RANGE,
} from "@/lib/content-quality";
import { CandidateLedger } from "@/lib/news-source";

const BODY = [
  "El delantero Pierre-Emerick Aubameyang será operado del menisco de la rodilla derecha este jueves en una clínica de A Coruña, según confirmó el club gallego en su parte médico oficial.",
  "El Deportivo explicó que la intervención se decidió tras las pruebas realizadas el martes, cuando el jugador sintió molestias en el entrenamiento previo al partido de Liga.",
  "La recuperación estimada es de dos meses, por lo que el atacante se perderá los próximos compromisos del equipo en la competición doméstica y en la Copa del Rey.",
  "El cuerpo técnico prevé reorganizar la delantera con los futbolistas disponibles de la plantilla mientras dure la baja del delantero internacional.",
].join("\n\n");

describe("regla única de entradilla", () => {
  it("una entradilla de 89 caracteres se reconstruye desde el cuerpo", () => {
    const short = "a".repeat(80) + " final.";
    const n = normalizeGeneratedDraft({ title: "Título", excerpt: short, content: BODY });
    expect(short.length).toBeLessThan(EXCERPT_ALLOWED_RANGE.min);
    expect(n.ok).toBe(true);
    expect(n.excerpt.length).toBeGreaterThanOrEqual(EXCERPT_ALLOWED_RANGE.min);
    expect(n.excerpt.length).toBeLessThanOrEqual(EXCERPT_ALLOWED_RANGE.max);
    expect(n.excerptMethod).toMatch(/cuerpo/);
    expect(n.repaired).toBe(true);
  });

  it("una entradilla de 261 caracteres se recorta por oraciones completas", () => {
    const long =
      "El Deportivo confirmó la operación del delantero en el parte médico difundido por el club gallego. " +
      "La intervención se realizará el jueves en una clínica de A Coruña con el permiso del cuerpo técnico. " +
      "La baja prevista alcanza los dos meses de competición oficial en Liga.";
    expect(long.length).toBeGreaterThan(EXCERPT_ALLOWED_RANGE.max);
    const n = normalizeGeneratedDraft({ title: "Título", excerpt: long, content: BODY });
    expect(n.ok).toBe(true);
    expect(n.excerpt.length).toBeLessThanOrEqual(EXCERPT_ALLOWED_RANGE.max);
    expect(n.excerpt.endsWith(".")).toBe(true);
  });

  it("una entradilla válida de 90–260 no la rechaza ningún otro validador", () => {
    const excerpt =
      "El Deportivo confirmó que Aubameyang pasará por el quirófano este jueves y estará dos meses de baja por una lesión de menisco.";
    expect(excerpt.length).toBeGreaterThanOrEqual(EXCERPT_ALLOWED_RANGE.min);
    expect(excerpt.length).toBeLessThanOrEqual(EXCERPT_IDEAL_RANGE.max);
    const review = reviewPublication({
      title: "Aubameyang será operado del menisco y estará dos meses fuera del Deportivo",
      excerpt,
      content: BODY,
      source: "Mundo Deportivo",
      sourceUrl: "https://www.mundodeportivo.com/futbol/nota.html",
      category: "futbol",
      automatic: true,
      articleType: "noticia",
    });
    expect(review.reasons.join(" ")).not.toMatch(/entradilla automática/i);
  });
});

describe("notas breves", () => {
  it("tres párrafos informativos se clasifican como breve y no bloquean", () => {
    const brief = BODY.split("\n\n")
      .slice(0, 3)
      .map((p) => `${p} ${p} ${p}`)
      .join("\n\n");
    const n = normalizeGeneratedDraft({ title: "T", excerpt: "x", content: brief });
    expect(n.format).toBe("brief");
    expect(n.paragraphs).toBe(3);
    expect(draftShapeReason(n)).toBeNull();
  });

  it("dos párrafos sí bloquean", () => {
    const tiny = BODY.split("\n\n").slice(0, 2).join("\n\n");
    const n = normalizeGeneratedDraft({ title: "T", excerpt: "x", content: tiny });
    expect(draftShapeReason(n)).not.toBeNull();
  });
});

describe("mezcla de deportes", () => {
  const eriksen =
    "Christian Eriksen rescindió su contrato con el Wolfsburgo cuatro meses después de una descompensación. El centrocampista danés jugó la Bundesliga y volvió al fútbol tras su paso por el Inter y el Manchester United. El club alemán confirmó el acuerdo con el futbolista.";
  const coll =
    "Cata Coll eligió a Patri Guijarro para el Balón de Oro. La portera del Barcelona destacó el trabajo de su compañera en el centro del campo y priorizó los títulos del equipo de fútbol sobre los premios individuales.";

  it("Eriksen y Wolfsburgo se clasifican como fútbol", () => {
    expect(detectSportCategory(eriksen)).toBe("futbol");
    expect(hasMixedSports(eriksen)).toBe(false);
  });

  it("Cata Coll y Patri Guijarro se clasifican como fútbol", () => {
    expect(detectSportCategory(coll)).toBe("futbol");
    expect(hasMixedSports(coll)).toBe(false);
  });

  it("'Barcelona' no provoca mezcla de deportes", () => {
    expect(hasMixedSports("El Barcelona visita el Camp Nou este domingo.")).toBe(false);
  });

  it("dos deportes realmente tratados sí se detectan", () => {
    const mixed =
      "El partido de futbol de la Liga MX con goles del delantero se jugó a la misma hora que el duelo de la NBA, donde el baloncesto de los Lakers dejó un triple doble y otro triunfo de los Celtics en la NBA.";
    expect(hasMixedSports(mixed)).toBe(true);
  });
});

describe("registro individual del lote", () => {
  it("los tres elementos terminan con un estado final", () => {
    const ledger = new CandidateLedger();
    for (const t of ["A", "B", "C"]) ledger.record(t, "sent_to_ai");
    ledger.update("A", "published");
    ledger.update("B", "pending_post_ai", ["entradilla fuera de 90–260 caracteres"]);
    ledger.update("C", "parse_error", ["la IA no devolvió esta nota en la respuesta del lote"]);
    const counts = ledger.counts();
    expect(counts.sent_to_ai).toBe(0);
    expect(counts.published).toBe(1);
    expect(counts.pending_post_ai).toBe(1);
    expect(counts.parse_error).toBe(1);
  });
});

import { excerptProblem } from "@/lib/content-quality";
describe("validador único de entradilla", () => {
  it("acepta 90–260 con oración completa", () => {
    const e = "El Barcelona confirmó este martes la renovación de su portero hasta 2029 tras varias semanas de negociación con su representante.";
    expect(e.length).toBeGreaterThan(90);
    expect(excerptProblem(e)).toBeNull();
  });
  it("rechaza puntos suspensivos y frases cortadas", () => {
    expect(excerptProblem("El Barcelona confirmó este martes la renovación de su portero hasta 2029 tras varias semanas de negociación y...")).not.toBeNull();
    expect(excerptProblem("El Barcelona confirmó este martes la renovación de su portero hasta 2029 tras varias semanas de negociación con el")).not.toBeNull();
  });
  it("ya no existe la regla 120–220", () => {
    const e = "El Barcelona confirmó la renovación de su portero hasta 2029 tras varias semanas de negociación intensa.";
    expect(e.length).toBeLessThan(120);
    expect(excerptProblem(e)).toBeNull();
  });
});
