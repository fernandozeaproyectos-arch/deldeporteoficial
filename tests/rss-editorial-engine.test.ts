import { describe, expect, test, spyOn } from "bun:test";
import {
  EDITORIAL_DISTRIBUTION,
  EDITORIAL_PRIORITIES,
  rankEditorialTopic,
  editorialCategory,
} from "../src/lib/editorial-policy";
import {
  EDITORIAL_GLOSSARY,
  varyEditorialLanguage,
  constructiveEditorialTone,
} from "../src/lib/editorial-glossary";
import { writeRssArticle, coverageAngle } from "../src/lib/rss-editorial-engine.server";
import { parseRssItems } from "../src/lib/official-feeds.server";
import { editorialScore } from "../src/lib/news-priority";

const now = Date.parse("2026-11-06T18:00:00Z");
const paragraphs = [
  "El América venció 2-1 al Cruz Azul en el Estadio Azteca durante la jornada 9 del torneo Apertura 2026. Henry Martín anotó el gol del triunfo al minuto 67 y el equipo sumó tres puntos ante 42000 aficionados.",
  "El entrenador realizó dos cambios en la segunda mitad para reforzar el centro del campo. El equipo terminó el partido con cuatro defensas y mantuvo la posesión durante los últimos diez minutos del encuentro.",
  "El portero registró cinco intervenciones durante el partido y detuvo un remate al minuto 81. La defensa recuperó el balón en tres ocasiones dentro del área rival y completó el encuentro con dos tarjetas amarillas.",
  "Con este resultado, el América llegó a 21 puntos en la clasificación del torneo Apertura 2026. El conjunto ocupaba la tercera posición antes del comienzo de la jornada y sumaba seis victorias en sus últimos ocho encuentros.",
  "El América recibirá al Monterrey el próximo sábado en el Estadio Azteca por la jornada 10. El cuerpo técnico confirmó que la plantilla regresará a los entrenamientos el martes para preparar el siguiente compromiso de Liga MX.",
];
const input = {
  title: "América vence 2-1 a Cruz Azul en la jornada 9 del Apertura",
  description: paragraphs[0]!,
  extractedParagraphs: paragraphs,
  sourceName: "Fuente deportiva",
  publishedAt: new Date(now - 3600_000).toISOString(),
  now,
};

describe("agenda editorial", () => {
  test("conserva los 32 niveles y los pesos editoriales", () => {
    expect(EDITORIAL_PRIORITIES.map((p) => p.rank)).toEqual(
      Array.from({ length: 32 }, (_, i) => i + 1),
    );
    expect(EDITORIAL_DISTRIBUTION.every((bucket) => bucket.weight > 0)).toBe(true);
    const examples = [
      "Champions League",
      "Club América",
      "Chivas",
      "Real Madrid",
      "FC Barcelona",
      "Selección Mexicana",
      "Cristiano Ronaldo",
      "Lionel Messi",
      "Olise",
      "Liga MX",
      "Premier League",
      "LaLiga",
      "Fórmula 1",
      "NBA",
      "NFL",
      "Canelo boxeo",
      "Libertadores",
      "Europa League",
      "Bundesliga",
      "Liga MX Femenil",
      "UFC",
      "ATP",
      "MLB",
      "Liga Mexicana de Béisbol",
      "Mundial de Clubes",
      "Mundial FIFA 2030",
      "Juegos Olímpicos",
      "natación",
    ];
    // Fuera de la recta final de la NFL (de diciembre al Super Bowl) cada tema conserva su nivel.
    const offSeason = Date.parse("2026-10-15T12:00:00Z");
    expect(examples.map((text) => rankEditorialTopic(text, offSeason).rank)).toEqual([
      1, 2, 3, 4, 5, 7, 8, 9, 10, 11, 13, 14, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28, 29,
      30, 31, 32,
    ]);
    expect(rankEditorialTopic("Copa América").rank).not.toBe(2);
    // En la recta final, la NFL va justo detrás del fútbol de primera línea y por delante del resto de deportes.
    for (const day of ["2026-12-20T12:00:00Z", "2027-01-17T12:00:00Z", "2027-02-12T12:00:00Z"]) {
      const at = Date.parse(day);
      const nfl = rankEditorialTopic("Mahomes y los Chiefs, a playoffs de la NFL", at).rank;
      expect(nfl).toBeGreaterThan(rankEditorialTopic("LaLiga", at).rank);
      expect(nfl).toBeLessThan(rankEditorialTopic("Fórmula 1", at).rank);
      expect(nfl).toBeLessThan(rankEditorialTopic("NBA", at).rank);
    }
    expect(editorialCategory("Canelo prepara su pelea de boxeo")).toBe("otros-deportes");
  });
  test("la frescura no invierte el ranking; Champions conserva máxima prioridad", () => {
    expect(
      editorialScore({ title: "Champions League: cuartos de final", ageHours: 23 }).score,
    ).toBeGreaterThan(editorialScore({ title: "Club América anuncia fichaje", ageHours: 0 }).score);
  });
});
describe("redacción RSS factual y constructiva", () => {
  test("redacta con atribución y conserva marcador, protagonistas y hechos", () => {
    const article = writeRssArticle(input);
    expect(article).not.toBeNull();
    expect(article!.content).toContain("2-1");
    expect(article!.content).toContain("Henry Martín");
    expect(article!.content).toContain("42000");
    expect(article!.content).toContain("Fuente deportiva");
    expect(article!.content.split("\n\n").length).toBeGreaterThanOrEqual(3);
    expect(article!.angle).toBe("resultado");
  });
  test("rechaza material insuficiente, sin fecha, futuro, antiguo y opinión", () => {
    expect(
      writeRssArticle({ ...input, extractedParagraphs: [], description: "Ganó el América." }),
    ).toBeNull();
    for (const publishedAt of [
      undefined,
      "invalid",
      new Date(now + 3600_000).toISOString(),
      new Date(now - 25 * 3600_000).toISOString(),
    ])
      expect(writeRssArticle({ ...input, publishedAt })).toBeNull();
    expect(writeRssArticle({ ...input, title: "Opinión: América y sus perspectivas" })).toBeNull();
  });
  test("no fabrica seis artículos a partir del mismo material", () => {
    const examples: [string, string][] = [
      ["Previa y posibles alineaciones", "previa"],
      ["Resultado final 2-1", "resultado"],
      ["Análisis táctico postpartido", "analisis"],
      ["Figura del partido", "figuras"],
      ["Claves del partido", "claves"],
      ["Consecuencias del resultado", "consecuencias"],
    ];
    for (const [text, angle] of examples) expect(coverageAngle(text)).toBe(angle);
  });
  test("glosario amplio, variación estable y protección de citas, números y negaciones", () => {
    expect(EDITORIAL_GLOSSARY.length).toBeGreaterThan(100);
    const sentence = "Henry Martín anotó el gol al minuto 67 en el partido que terminó 2-1.";
    const variants = new Set(
      Array.from({ length: 20 }, (_, n) => varyEditorialLanguage(sentence, `nota-${n}`)),
    );
    expect(variants.size).toBeGreaterThan(1);
    for (const variant of variants) {
      expect(variant).toContain("Henry Martín");
      expect(variant).toContain("67");
      expect(variant).toContain("2-1");
    }
    expect(varyEditorialLanguage("El entrenador dijo: “Anotó el gol”.", "x")).toBe(
      "El entrenador dijo: “Anotó el gol”.",
    );
    expect(varyEditorialLanguage("No anotó el gol al minuto 67.", "x")).toBe(
      "No anotó el gol al minuto 67.",
    );
    expect(constructiveEditorialTone("América humilló al rival por 2-1.")).toBe(
      "América venció al rival por 2-1.",
    );
    expect(constructiveEditorialTone("Dijo: “Fue una humillante derrota”.")).toBe(
      "Dijo: “Fue una humillante derrota”.",
    );
  });
});
test("el redactor RSS funciona sin peticiones a servicios externos", () => {
  const spy = spyOn(globalThis, "fetch").mockImplementation(async () => {
    throw new Error("No hay servicios de redacción externos");
  });
  try {
    expect(writeRssArticle(input)).not.toBeNull();
    expect(spy).not.toHaveBeenCalled();
  } finally {
    spy.mockRestore();
  }
});
test("Atom escoge alternate, decodifica URLs y mantiene fecha y contenido RSS", () => {
  const xml = `<feed><entry><title>América gana</title><link rel="self" href="https://example.org/feed/1"/><link rel="alternate" href="https://example.org/noticia?id=1&amp;x=2"/><published>2026-11-06T17:00:00Z</published><content><![CDATA[<p>${paragraphs[0]}</p>]]></content></entry></feed>`;
  const items = parseRssItems(xml, {
    id: "test",
    name: "Test",
    host: "example.org",
    mechanism: "rss",
  });
  expect(items).toHaveLength(1);
  expect(items[0]!.link).toBe("https://example.org/noticia?id=1&x=2");
  expect(items[0]!.publishedAt).toBe("2026-11-06T17:00:00.000Z");
  expect(items[0]!.feedDescription).toContain("Henry Martín");
});

test("agenda exige cobertura diferenciada sólo en partidos prioritarios y con material pertinente", async () => {
  const { coverageAgenda, agendaMatch } = await import("../src/lib/editorial-agenda");
  const fixture = {
    fixture_id: 10,
    home_team_name: "Club América",
    away_team_name: "Cruz Azul",
    kickoff_at: new Date(now - 3 * 3600_000).toISOString(),
    status_short: "FT",
    league_id: 262,
  };
  const pending = coverageAgenda(
    [fixture],
    [
      {
        title: "Resultado final: Club América vence 2-1 a Cruz Azul",
        published_at: new Date(now - 3600_000).toISOString(),
      },
    ],
    now,
  );
  expect(pending.map((p) => p.angle)).toEqual(["analisis", "figuras", "claves", "consecuencias"]);
  expect(agendaMatch("Análisis táctico del América frente a Cruz Azul", pending)).toBe(true);
  expect(agendaMatch("Resultado final del América y Cruz Azul", pending)).toBe(false);
  expect(agendaMatch("Análisis táctico del América frente a Toluca", pending)).toBe(false);
  expect(
    coverageAgenda([{ ...fixture, home_team_name: "Toluca", away_team_name: "Puebla" }], [], now),
  ).toEqual([]);
  expect(
    coverageAgenda(
      [
        {
          ...fixture,
          fixture_id: 11,
          home_team_name: "Arsenal",
          away_team_name: "Bayern",
          league_id: 2,
        },
      ],
      [],
      now,
    ),
  ).toHaveLength(5);
  expect(
    coverageAgenda(
      [{ ...fixture, status_short: "NS", kickoff_at: new Date(now + 3600_000).toISOString() }],
      [],
      now,
    ).map((p) => p.angle),
  ).toEqual(["previa"]);
});
