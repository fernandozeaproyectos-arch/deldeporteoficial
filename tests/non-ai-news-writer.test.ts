// Pruebas del motor sin IA: fidelidad al material real y cero muletillas.
// Ejecutar con: bun test tests/non-ai-news-writer.test.ts
import { describe, expect, test } from "bun:test";
import { varyEditorialLanguage } from "../src/lib/editorial-glossary";
import {
  writeSourceArticleWithoutAi,
  writeLiveMatchArticleWithoutAi,
  validateArticleShape,
  ARTICLE_MIN_PARAGRAPHS,
  ARTICLE_MAX_PARAGRAPHS,
} from "../src/lib/non-ai-news-writer.server";

// Muletillas/plantillas que jamás deben aparecer: no pertenecen a la noticia.
const MULETILLAS = [
  /en ese cruce/i,
  /no conviene perder de vista/i,
  /conviene seguir con la calma/i,
  /hay noticias que se sienten antes de leerse/i,
  /la agenda deportiva internacional/i,
  /merece m[áa]s que un titular/i,
  /el term[óo]metro competitivo/i,
  /a su vez,/i,
];

interface Fixture {
  title: string;
  description: string;
  paragraphs: string[];
}

const FIXTURES: Fixture[] = [
  {
    title: "Alcaraz avanza a cuartos en Melbourne tras un duelo de cuatro sets",
    description:
      "El español superó al australiano por 6-4, 3-6, 6-2 y 7-5 en tres horas y once minutos sobre la pista central.",
    paragraphs: [
      "Carlos Alcaraz resolvió el cuarto set con un quiebre en el duodécimo juego, después de haber salvado dos bolas de set con su servicio en el noveno. El español firmó 14 saques directos y 38 golpes ganadores en un partido que se estiró más de tres horas.",
      "El australiano llegó a tener ventaja de un break en el segundo parcial y forzó a Alcaraz a defender desde el fondo, con puntos largos que dejaron al murciano pidiendo atención médica en el hombro derecho al final del tercer set.",
      "En cuartos de final, Alcaraz enfrentará al ganador del cruce entre el número siete del ranking y el clasificado desde la qualy, un partido programado para la sesión nocturna del martes en la misma pista.",
      "El torneo pierde así a uno de los locales que quedaban en el cuadro principal, en una edición marcada por las altas temperaturas y por tres retiros en la primera semana de competencia.",
    ],
  },
  {
    title: "Ferrari confirma el paquete de mejoras aerodinámicas para la próxima cita",
    description:
      "La escudería italiana llevará un nuevo fondo plano y un alerón delantero revisado al circuito, según el plan técnico presentado tras las pruebas de la semana.",
    paragraphs: [
      "El equipo trabajó durante seis semanas en el túnel de viento de Maranello para corregir el rebote en rectas largas que costó una décima por vuelta en las tres carreras anteriores. El nuevo fondo modifica la zona de los pontones y el difusor.",
      "El director técnico explicó que la actualización llega antes de lo previsto porque el calendario ofrece dos circuitos consecutivos con características similares, lo que permite validar los datos en condiciones comparables.",
      "Los dos pilotos probaron la especificación en el simulador y coincidieron en que el coche gana estabilidad en curva rápida, aunque pierde algo de tracción a la salida de las curvas lentas del tercer sector.",
      "La escudería marcha tercera en el campeonato de constructores, a 41 puntos del segundo lugar, con nueve carreras por delante en el calendario de la temporada.",
    ],
  },
];

function build(f: Fixture) {
  const art = writeSourceArticleWithoutAi({
    title: f.title,
    description: f.description,
    extractedParagraphs: f.paragraphs,
  });
  if (!art) throw new Error(`article null: ${f.title}`);
  return { ...art, paragraphs: art.content.split(/\n\n+/) };
}

describe("motor sin IA — forma", () => {
  test("respeta el rango de párrafos y valida la forma", () => {
    for (const f of FIXTURES) {
      const a = build(f);
      expect(a.paragraphs.length).toBeGreaterThanOrEqual(ARTICLE_MIN_PARAGRAPHS);
      expect(a.paragraphs.length).toBeLessThanOrEqual(ARTICLE_MAX_PARAGRAPHS);
      const v = validateArticleShape(a.content);
      expect(v.ok, `forma inválida: ${v.reason}`).toBe(true);
    }
  });

  test("no repite párrafos dentro de la misma nota", () => {
    for (const f of FIXTURES) {
      const a = build(f);
      const keys = a.paragraphs.map((p) => p.slice(0, 100).toLowerCase());
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});

describe("motor sin IA — cero muletillas", () => {
  test("el contenido no contiene frases de plantilla", () => {
    for (const f of FIXTURES) {
      const a = build(f);
      for (const re of MULETILLAS) {
        expect(re.test(a.content), `muletilla ${re} en "${f.title}"`).toBe(false);
      }
    }
  });

  test("conserva los nombres y cifras verificables sin inventar hechos", () => {
    for (const f of FIXTURES) {
      const a = build(f);
      const sourceCorpus = `${f.description} ${f.paragraphs.join(" ")}`.split(/(?<=[.!?])\s+/).map((sentence) => varyEditorialLanguage(sentence, f.title)).join(" ").toLowerCase();
      for (const p of a.paragraphs) {
        const head = p.replace(/^De acuerdo con [^,]+, /, "").slice(0, 45).toLowerCase().replace(/\s+/g, " ").trim();
        expect(sourceCorpus.includes(head), `párrafo inventado: "${head}"`).toBe(true);
      }
      const sourceNumbers = new Set(`${f.description} ${f.paragraphs.join(" ")}`.match(/\d+/g) ?? []);
      const outputNumbers = a.content.match(/\d+/g) ?? [];
      expect(outputNumbers.length).toBeGreaterThan(0);
      for (const number of outputNumbers) expect(sourceNumbers.has(number)).toBe(true);
    }
    expect(build(FIXTURES[0] as Fixture).content).toContain("Carlos Alcaraz");
    expect(build(FIXTURES[1] as Fixture).content).toContain("Maranello");
  });
});

describe("motor sin IA — notas de distinta fuente no se parecen", () => {
  test("no comparten ningún párrafo", () => {
    const a = build(FIXTURES[0]!);
    const b = build(FIXTURES[1]!);
    const setA = new Set(a.paragraphs.map((p) => p.slice(0, 100).toLowerCase()));
    for (const p of b.paragraphs) {
      expect(setA.has(p.slice(0, 100).toLowerCase())).toBe(false);
    }
  });
});

describe("motor sin IA — material insuficiente", () => {
  test("devuelve null en vez de rellenar con texto genérico", () => {
    const art = writeSourceArticleWithoutAi({
      title: "Titular sin cuerpo disponible",
      description: "Una sola línea corta.",
      extractedParagraphs: [],
    });
    expect(art).toBeNull();
  });
});

describe("motor sin IA — modo live", () => {
  test("redacta solo con datos verificables del partido", () => {
    const events = ["goal", "red_card", "penalty", "var", "kickoff", "fulltime"] as const;
    const arts = events.map((eventType, i) =>
      writeLiveMatchArticleWithoutAi({
        eventType,
        homeName: "México",
        awayName: "Sudáfrica",
        homeScore: i % 3,
        awayScore: (i + 1) % 3,
        clock: `${20 + i * 10}'`,
        scorer: eventType === "goal" ? "Raúl Jiménez" : undefined,
        extra: "La jugada se disputó dentro del área grande y el árbitro la revisó en el monitor.",
      }),
    );
    const sigs = new Set<string>();
    for (const a of arts) {
      expect(a.content.length).toBeGreaterThan(80);
      for (const re of MULETILLAS) expect(re.test(a.content)).toBe(false);
      expect(a.content).toContain("México");
      sigs.add(a.content.slice(0, 60));
    }
    expect(sigs.size).toBe(events.length);
  });
});
