import { describe, expect, it } from "bun:test";
import {
  rumorLabel,
  sameStory,
  scoreForInstagram,
  type IgCandidate,
} from "../src/lib/ig-selection";

const now = Date.parse("2026-12-29T12:00:00Z");
const row = (title: string, extra: Partial<IgCandidate> = {}): IgCandidate => ({
  id: title,
  slug: title,
  title,
  source: "Marca · verificado",
  is_original: false,
  published_at: "2026-12-29T11:00:00Z",
  ...extra,
});

describe("Selección para Instagram", () => {
  it("Real Madrid, Barcelona, Chivas y América van por delante de un club menor", () => {
    const big = [
      "Mbappé marca y el Real Madrid gana",
      "El Barça cierra el fichaje",
      "Chivas vence en el Clásico Nacional",
      "El América presenta refuerzo",
    ];
    const small = scoreForInstagram(row("El Getafe empata en casa ante el Alavés"), now).score;
    for (const t of big) expect(scoreForInstagram(row(t), now).score).toBeGreaterThan(small);
  });

  it("reconoce al top 20 del Balón de Oro y a los grandes de Europa", () => {
    expect(
      scoreForInstagram(row("Harry Kane renueva con el Bayern"), now).reasons.join(),
    ).toContain("Balón de Oro");
    expect(scoreForInstagram(row("El Liverpool prepara una oferta"), now).reasons.join()).toContain(
      "clubes de Europa",
    );
  });

  it("Copa América no cuenta como el Club América", () => {
    expect(
      scoreForInstagram(row("Así será el sorteo de la Copa América"), now).reasons.join(),
    ).not.toContain("prioritario");
  });

  it("«al final» no cuenta como una final", () => {
    expect(
      scoreForInstagram(row("Al final el partido terminó sin goles en Vigo"), now).reasons.join(),
    ).not.toContain("competición");
  });

  it("incluye las notas de la redacción y de corresponsales sin marca de verificado", () => {
    const s = scoreForInstagram(
      row("Kelbys graba la llegada del Real Madrid a Valdebebas", {
        source: null,
        is_original: true,
        content_origin: "correspondent",
      }),
      now,
    );
    expect(s.blocked).toBeNull();
    expect(s.reasons.join()).toContain("corresponsal");
  });

  it("descarta lo importado sin verificar, la opinión y lo de más de 12 horas", () => {
    expect(
      scoreForInstagram(row("El Real Madrid gana", { source: "Marca" }), now).blocked,
    ).toContain("sin verificar");
    expect(
      scoreForInstagram(row("Opinión sobre el Barça", { article_type: "opinion" }), now).blocked,
    ).toBe("Es opinión");
    expect(
      scoreForInstagram(row("El Barça gana", { published_at: "2026-12-28T20:00:00Z" }), now)
        .blocked,
    ).toContain("12 h");
  });

  it("deja pasar un rumor popular atribuido a su medio y frena uno sin interés", () => {
    const popular = scoreForInstagram(row("El Real Madrid estaría interesado en Haaland"), now);
    expect(popular.blocked).toBeNull();
    expect(popular.rumor).toBe(true);
    expect(rumorLabel("Texto", "Marca · verificado")).toBe("🗣️ Según Marca:\nTexto");
    expect(
      scoreForInstagram(row("El Leganés estaría interesado en un lateral"), now).blocked,
    ).toContain("Rumor");
  });

  it("una nota reciente pesa más que la misma de hace horas", () => {
    const fresh = scoreForInstagram(row("El Real Madrid gana 2-0"), now).score;
    const old = scoreForInstagram(
      row("El Real Madrid gana 2-0", { published_at: "2026-12-29T02:00:00Z" }),
      now,
    ).score;
    expect(fresh).toBeGreaterThan(old);
  });

  it("detecta la misma noticia con otro titular", () => {
    expect(
      sameStory(
        "Mbappé se lesiona y el Real Madrid confirma su baja",
        "El Real Madrid confirma la baja de Mbappé por lesión",
      ),
    ).toBe(true);
    expect(sameStory("Chivas vence al América", "El Barça ficha a un central")).toBe(false);
  });
});
