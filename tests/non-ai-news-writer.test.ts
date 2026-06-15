// Pruebas de anti-repetición y forma para el motor sin IA.
// Ejecutar con: bun test src/lib/non-ai-news-writer.test.ts
import { describe, expect, test } from "bun:test";
import {
  writeSourceArticleWithoutAi,
  writeLiveMatchArticleWithoutAi,
  validateArticleShape,
  ARTICLE_MIN_PARAGRAPHS,
  ARTICLE_MAX_PARAGRAPHS,
} from "../src/lib/non-ai-news-writer.server";

const TITLES = [
  "Mexico confirma su lista preliminar rumbo al Mundial 2026",
  "Brasil define su plan ofensivo para el debut mundialista",
  "Argentina ajusta su mediocampo de cara a la Copa del Mundo",
  "Alemania prueba esquema con tres centrales rumbo a 2026",
  "Inglaterra resuelve la duda en el arco para el Mundial",
  "Francia mantiene su columna vertebral para la Copa del Mundo",
  "España renueva el liderazgo de su selección rumbo a 2026",
  "Portugal define su lista de convocados para el Mundial",
  "Uruguay confirma su estrategia defensiva mundialista",
  "Colombia perfila su once titular para el debut en 2026",
  "Italia define su recambio generacional rumbo al Mundial",
  "Países Bajos ajusta detalles tácticos previos al Mundial",
];

// Genera un lote y devuelve metadatos por noticia para verificar variedad.
function generateBatch(n: number) {
  return TITLES.slice(0, n).map((title, i) => {
    const art = writeSourceArticleWithoutAi({
      title,
      description: `La selección trabaja con foco mundialista y define detalles clave del proceso ${i}.`,
      extractedParagraphs: [
        `El cuerpo técnico revisó videos del último amistoso y marcó correcciones puntuales en la estructura defensiva ${i}.`,
        `Los referentes del plantel transmitieron tranquilidad al grupo y reforzaron el mensaje rumbo a la Copa del Mundo.`,
        `La preparación física entra en una fase decisiva con sesiones dobles y trabajo específico de transiciones rápidas.`,
        `El historial reciente del equipo deja motivos para el optimismo, aunque también obliga a corregir detalles concretos.`,
      ],
    });
    if (!art) throw new Error("article null");
    const paragraphs = art.content.split(/\n\n+/);
    return {
      title: art.title,
      content: art.content,
      paragraphs,
      // firma estructural: primeras 6 palabras de cada párrafo, en orden
      structureSig: paragraphs.map((p) => p.split(/\s+/).slice(0, 6).join(" ").toLowerCase()).join(" || "),
      opener: paragraphs[0]!.slice(0, 60).toLowerCase(),
      closer: paragraphs[paragraphs.length - 1]!.slice(0, 60).toLowerCase(),
      // ritmo: longitud de cada párrafo
      rhythm: paragraphs.map((p) => Math.round(p.length / 50)).join("-"),
    };
  });
}

describe("non-ai-news-writer — forma", () => {
  test("cada noticia cumple la forma de 4-6 párrafos largos", () => {
    const batch = generateBatch(8);
    for (const a of batch) {
      expect(a.paragraphs.length).toBeGreaterThanOrEqual(ARTICLE_MIN_PARAGRAPHS);
      expect(a.paragraphs.length).toBeLessThanOrEqual(ARTICLE_MAX_PARAGRAPHS);
      const v = validateArticleShape(a.content);
      expect(v.ok, `forma inválida: ${v.reason} en "${a.title}"`).toBe(true);
    }
  });
});

describe("non-ai-news-writer — anti-repetición en ventana cercana", () => {
  const WINDOW = 4; // ninguna repetición permitida dentro de 4 noticias seguidas

  test("aperturas no se repiten en ventana de 4", () => {
    const batch = generateBatch(10);
    for (let i = 0; i < batch.length; i++) {
      for (let j = i + 1; j < Math.min(i + WINDOW, batch.length); j++) {
        expect(batch[i]!.opener, `opener repetido entre #${i} y #${j}`).not.toBe(batch[j]!.opener);
      }
    }
  });

  test("cierres no se repiten en ventana de 4", () => {
    const batch = generateBatch(10);
    for (let i = 0; i < batch.length; i++) {
      for (let j = i + 1; j < Math.min(i + WINDOW, batch.length); j++) {
        expect(batch[i]!.closer, `cierre repetido entre #${i} y #${j}`).not.toBe(batch[j]!.closer);
      }
    }
  });

  test("firma estructural (orden de beats) no se repite en ventana de 3", () => {
    const batch = generateBatch(10);
    for (let i = 0; i < batch.length; i++) {
      for (let j = i + 1; j < Math.min(i + 3, batch.length); j++) {
        expect(batch[i]!.structureSig, `estructura repetida entre #${i} y #${j}`).not.toBe(batch[j]!.structureSig);
      }
    }
  });

  test("ritmo (perfil de longitudes) varía entre noticias cercanas", () => {
    const batch = generateBatch(10);
    // al menos 70% de pares dentro de ventana 4 deben tener ritmo distinto
    let pairs = 0;
    let distinct = 0;
    for (let i = 0; i < batch.length; i++) {
      for (let j = i + 1; j < Math.min(i + WINDOW, batch.length); j++) {
        pairs++;
        if (batch[i]!.rhythm !== batch[j]!.rhythm) distinct++;
      }
    }
    expect(distinct / pairs).toBeGreaterThanOrEqual(0.7);
  });

  test("ningún párrafo se reusa textualmente en ventana de 5 noticias", () => {
    const batch = generateBatch(10);
    const lastSeen = new Map<string, number>();
    for (let i = 0; i < batch.length; i++) {
      for (const p of batch[i]!.paragraphs) {
        const key = p.slice(0, 120).toLowerCase();
        const prev = lastSeen.get(key);
        if (prev !== undefined) {
          expect(i - prev, `párrafo reusado entre noticia #${prev} y #${i}`).toBeGreaterThanOrEqual(5);
        }
        lastSeen.set(key, i);
      }
    }
  });
});

describe("non-ai-news-writer — modo live", () => {
  test("genera coberturas válidas para distintos eventos sin repetir estructura", () => {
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
        extra: "Jugada disputada en el área grande con revisión rápida del árbitro.",
      }),
    );
    const sigs = new Set<string>();
    for (const a of arts) {
      const v = validateArticleShape(a.content);
      expect(v.ok, `forma inválida live: ${v.reason}`).toBe(true);
      const sig = a.content.split(/\n\n+/).map((p) => p.slice(0, 30)).join("|");
      sigs.add(sig);
    }
    // al menos 5 de 6 firmas distintas
    expect(sigs.size).toBeGreaterThanOrEqual(5);
  });
});
