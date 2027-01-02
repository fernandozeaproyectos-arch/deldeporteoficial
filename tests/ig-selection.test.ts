import { describe, expect, it, test } from "bun:test";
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
    ).toMatch(/Rumor|Fuera de las prioridades/);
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

  it("el automático solo toma notas importadas", async () => {
    const { readFileSync } = await import("node:fs");
    expect(readFileSync("src/lib/ig-auto.server.ts", "utf8")).toContain(
      '.eq("is_original", false)',
    );
  });
});

import { isWomenFootball, rankEditorialTopic } from "../src/lib/editorial-policy";
import { editorialScore } from "../src/lib/news-priority";

describe("fútbol femenil como complemento", () => {
  const brugts =
    "Oficial: Esmee Brugts renueva hasta 2030 Cerradas las renovaciones de Patri y Brugts, el Barça espera oficializar también las de Ewa Pajor";
  test("se detecta aunque la nota no diga «femenil»", () => {
    expect(isWomenFootball(brugts)).toBe(true);
    expect(isWomenFootball("Alexia Putellas renueva con el Barça")).toBe(true);
    expect(isWomenFootball("La jugadora del América fue convocada")).toBe(true);
  });
  test("no confunde notas del fútbol varonil", () => {
    expect(isWomenFootball("Las Chivas presentan a su nuevo técnico")).toBe(false);
    expect(isWomenFootball("La delantera del Barça brilla ante el Betis")).toBe(false);
    expect(isWomenFootball("Las Águilas del América golean")).toBe(false);
  });
  test("en portada queda por debajo del Real Madrid y del Barça varonil", () => {
    expect(rankEditorialTopic(brugts).rank).toBe(24);
    const women = editorialScore({ title: brugts, ageHours: 1 }).score;
    const men = editorialScore({
      title: "El Barça gana al Betis con doblete de Lewandowski",
      ageHours: 10,
    }).score;
    expect(women).toBeLessThan(men);
  });
});

describe("NFL en la recta final (Instagram)", () => {
  it("va detrás del fútbol prioritario y delante de los demás deportes", async () => {
    const { igTier, scoreForInstagram } = await import("../src/lib/ig-selection");
    const at = Date.parse("2026-12-20T12:00:00Z");
    const row = (title: string) => ({ id: title, slug: "x", title, excerpt: "", published_at: "2026-12-20T11:00:00Z", is_original: true });
    const nfl = row("Los Chiefs ganan y Mahomes rompe un récord");
    const futbol = row("El Real Madrid prepara el partido");
    const f1 = row("Verstappen gana en Fórmula 1");
    expect([igTier(futbol, at), igTier(nfl, at), igTier(f1, at)]).toEqual([2, 1, 0]);
    expect(scoreForInstagram(nfl, at).reasons).toContain("NFL recta final +3");
    expect(igTier(nfl, Date.parse("2026-10-01T12:00:00Z"))).toBe(0);
  });
});

import { test as test2, expect as expect2 } from "bun:test";
import { scoreForInstagram as scoreX, isBigBreaking } from "../src/lib/ig-selection";
const rowX = (title: string, extra: Record<string, unknown> = {}) => ({
  id: "x", slug: "x", title, excerpt: "", image_url: "x", source: "Marca · verificado", article_type: "news",
  is_original: false, content_origin: null, published_at: new Date().toISOString(), ...extra,
}) as any;

test2("notas de servicio de la web no van a redes aunque sean del Madrid", () => {
  expect2(scoreX(rowX("Real Madrid vs Betis: horario y dónde ver el partido")).blocked).toMatch(/servicio/);
  expect2(scoreX(rowX("Alineaciones probables del Barcelona ante el Girona")).blocked).toMatch(/servicio/);
  expect2(scoreX(rowX("El Real Madrid gana 3-0 al Betis con doblete de Mbappé")).blocked).toBeNull();
});

test2("fuera de prioridades solo pasa la última hora grande contada por 3 medios", () => {
  const t = "Oficial: muere leyenda del fútbol uruguayo a los 80 años";
  expect2(scoreX(rowX(t), Date.now(), 1).blocked).toMatch(/Fuera de las prioridades/);
  expect2(scoreX(rowX(t), Date.now(), 3).blocked).toBeNull();
  expect2(isBigBreaking(rowX("La increíble historia de las botas de un jugador"), 5)).toBe(false);
});
