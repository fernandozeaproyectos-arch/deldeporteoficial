import { describe, expect, it } from "vitest";
import { looksEnglish, publicationLanguageReason } from "../src/lib/content-quality";
import { writeSourceArticleWithoutAi } from "../src/lib/non-ai-news-writer.server";
import { ACTIVE_FEEDS } from "../src/lib/feed-registry";

describe("noticias exclusivamente en español", () => {
  it("no permite que Tatuí o Márquez oculten texto inglés", () => {
    expect(looksEnglish("The Mercedes driver went to Fazenda Dois Lagos in Tatuí on Tuesday")).toBe(true);
    expect(looksEnglish("Marc Márquez wins the race after his team changes the strategy")).toBe(true);
  });
  it("bloquea titulares ingleses", () => {
    expect(publicationLanguageReason("The driver wins the race", "El piloto ganó la carrera.", "")).not.toBeNull();
  });
  it("bloquea entradillas inglesas aunque el titular sea español", () => {
    expect(publicationLanguageReason("Antonelli visita a la familia Senna", "The driver visited the estate with his team.", "")).not.toBeNull();
  });
  it("bloquea un párrafo inglés en un cuerpo mayormente español", () => {
    expect(publicationLanguageReason("Madrid vence en Champions", "El equipo ganó el partido.", "El Madrid sumó tres puntos.\n\nThe team won the game after scoring twice.\n\nLa victoria mantiene al club en la clasificación.")).not.toBeNull();
  });
  it("admite nombres de clubes y términos deportivos en una noticia española", () => {
    expect(publicationLanguageReason("Real Madrid gana en la Champions League", "El equipo venció al Manchester City por dos goles.", "El Real Madrid sumó tres puntos en la Champions League.\n\nLos Lakers avanzaron a los playoffs con LeBron James.")).toBeNull();
  });
  it("el redactor sin IA rechaza el material inglés antes de componerlo", () => {
    expect(writeSourceArticleWithoutAi({ title: "Antonelli visita a la familia Senna", extractedParagraphs: ["The Mercedes driver went to Fazenda Dois Lagos in Tatuí on Tuesday."] })).toBeNull();
  });
  it("no capta fuentes declaradas en inglés", () => {
    expect(ACTIVE_FEEDS.filter(f => f.language === "en")).toHaveLength(0);
    expect(ACTIVE_FEEDS.find(f => f.id === "motorsport-f1")?.url).toBe("https://es.motorsport.com/rss/f1/news/");
  });
});