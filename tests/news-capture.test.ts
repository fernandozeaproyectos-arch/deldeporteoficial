import { describe, it, expect } from "vitest";
import {
  extractArticleContent,
  classifyMaterial,
  countVerifiableFacts,
  isServiceContent,
  serviceContentComplete,
  fetchAndSummarize,
} from "@/lib/article-extractor.server";
import {
  FEED_SOURCES,
  ACTIVE_FEEDS,
  DISABLED_FEEDS,
  isNonArticleUrl,
  refreshMs,
} from "@/lib/feed-registry";
import { fetchAllOfficialSources, parseRssItems, OFFICIAL_SOURCES } from "@/lib/official-feeds.server";
import { resetSourceHealth, sourceHealthSnapshot } from "@/lib/source-health";

// Ninguna prueba usa IA ni la API deportiva: todo funciona con fixtures.

const FACTS =
  "El América venció 2-1 al Cruz Azul el domingo en el Estadio Azteca. Henry Martín marcó al minuto 67 y Álvaro Fidalgo firmó el segundo tanto de la jornada 9 del Apertura 2026 ante 42000 aficionados. El técnico André Jardine destacó el orden defensivo del equipo durante la segunda parte del compromiso. Con este resultado los azulcremas llegaron a 21 puntos y se colocaron en el segundo lugar de la tabla general.";

function page(body: string, extra = ""): string {
  return `<!doctype html><html><head><title>Nota</title>${extra}</head><body>
    <nav><a href="/">Inicio</a><a href="/tabla">Tabla</a></nav>
    <div class="cookie-banner"><p>Usamos cookies para mejorar tu experiencia de navegación en este sitio web.</p></div>
    <div class="publicidad"><p>Publicidad: contrata ya el mejor paquete de televisión deportiva disponible.</p></div>
    ${body}
    <div class="related"><p>Te puede interesar: el Cruz Azul busca refuerzos para el próximo torneo de la temporada.</p></div>
    <footer><p>Todos los derechos reservados por el medio y sus filiales corporativas en el mundo.</p></footer>
  </body></html>`;
}

describe("extracción por capas", () => {
  it("extrae el cuerpo desde articleBody de JSON-LD", () => {
    const ld = `<script type="application/ld+json">${JSON.stringify({
      "@type": "NewsArticle",
      headline: "América gana el clásico",
      articleBody: `${FACTS}\n${FACTS}`,
    })}</script>`;
    const res = extractArticleContent(page("<div></div>", ld), "https://www.record.com.mx/nota");
    expect(res.method).toBe("json-ld");
    expect(res.chars).toBeGreaterThan(300);
    expect(res.paragraphs.join(" ")).toContain("Henry Martín");
  });

  it("extrae el cuerpo desde <article> cuando no hay JSON-LD", () => {
    const html = page(`<article><p>${FACTS}</p><p>Uno. ${FACTS}</p><p>Dos. ${FACTS}</p></article>`);
    const res = extractArticleContent(html, "https://www.mediotiempo.com/futbol/liga-mx/nota-de-prueba");
    expect(res.method).toBe("article");
    expect(res.chars).toBeGreaterThanOrEqual(800);
  });

  it("usa la lectura limpia tipo Readability como respaldo", () => {
    const html = page(
      `<div class="contenedor"><div class="texto-nota"><p>${FACTS}</p><p>Uno. ${FACTS}</p><p>Dos. ${FACTS}</p></div></div>`,
    );
    const res = extractArticleContent(html, "https://medio-desconocido.example/nota");
    expect(res.method).toBe("readability");
    expect(res.paragraphs.length).toBeGreaterThan(0);
  });

  it("elimina navegación, cookies, publicidad, relacionados y pie de página", () => {
    const html = page(`<article><p>${FACTS}</p><p>${FACTS}</p></article>`);
    const text = extractArticleContent(html, "https://www.record.com.mx/nota").paragraphs.join(" ");
    expect(text).not.toMatch(/cookies/i);
    expect(text).not.toMatch(/Publicidad/i);
    expect(text).not.toMatch(/Te puede interesar/i);
    expect(text).not.toMatch(/derechos reservados/i);
  });

  it("convierte una descripción extensa del feed en nota breve", async () => {
    const fetchImpl = (async () => new Response("", { status: 404 })) as unknown as typeof fetch;
    const res = await fetchAndSummarize("https://medio.example/nota", {
      title: "América vence al Cruz Azul",
      description: "Resumen",
      feedDescription: FACTS,
      fetchImpl,
    });
    expect(res?.method).toBe("feed");
    expect(res?.format).toBe("brief");
  });
});

describe("formatos editoriales", () => {
  it("acepta como breve una página con al menos tres hechos verificables", () => {
    const c = classifyMaterial([FACTS]);
    expect(c.facts).toBeGreaterThanOrEqual(3);
    expect(c.format).toBe("brief");
  });

  it("clasifica como completa el material largo", () => {
    const c = classifyMaterial([FACTS, FACTS, FACTS, FACTS]);
    expect(c.format).toBe("full");
  });

  it("rechaza una página sin hechos verificables", () => {
    const c = classifyMaterial(["lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor"]);
    expect(c.format).toBeNull();
    expect(c.reason).toBe("insufficient_facts");
  });

  it("acepta contenido de servicio sólo cuando está completo", () => {
    const completo =
      "Dónde ver América vs Chivas por la jornada 10 del Apertura 2026. El partido se juega el sábado 12 de octubre a las 21:05 en el Estadio Azteca y lo transmite TUDN para todo México. La cobertura previa inicia una hora antes con el análisis de los once titulares de ambos equipos y las bajas confirmadas por lesión. El ganador quedará en la parte alta de la tabla general del torneo mexicano.";
    const incompleto = "Dónde ver el partido de este fin de semana. Consulta la tabla completa en el botón de abajo para conocer horarios, canales y el resto de la programación deportiva disponible durante toda la jornada.";
    expect(isServiceContent(completo)).toBe(true);
    expect(serviceContentComplete(completo)).toBe(true);
    expect(classifyMaterial([completo]).format).toBe("brief");
    expect(classifyMaterial([incompleto]).format).toBeNull();
  });

  it("cuenta nombres, cifras y fechas como hechos", () => {
    expect(countVerifiableFacts(FACTS)).toBeGreaterThanOrEqual(3);
  });
});

describe("registro de fuentes", () => {
  it("sólo activa fuentes con RSS o índice comprobado", () => {
    expect(ACTIVE_FEEDS.length).toBeGreaterThan(15);
    for (const f of ACTIVE_FEEDS) expect(f.url).toBeTruthy();
    for (const f of DISABLED_FEEDS) expect(f.disabledReason).toBeTruthy();
  });

  it("refresca las prioritarias cada 60 min y el resto cada 120", () => {
    const america = FEED_SOURCES.find((f) => f.id === "america")!;
    const bbc = FEED_SOURCES.find((f) => f.id === "bbc-football")!;
    expect(refreshMs(america)).toBe(60 * 60_000);
    expect(refreshMs(bbc)).toBe(120 * 60_000);
  });

  it("excluye etiquetas, tablas, calendarios, galerías y vídeos", () => {
    expect(isNonArticleUrl("https://medio.com/tag/america")).toBe(true);
    expect(isNonArticleUrl("https://medio.com/futbol/tabla")).toBe(true);
    expect(isNonArticleUrl("https://medio.com/videos/gol")).toBe(true);
    expect(isNonArticleUrl("https://medio.com/futbol/liga-mx/america-vence-al-cruz-azul")).toBe(false);
  });

  it("no descarga de nuevo una URL canónica ya analizada", async () => {
    const cfg = OFFICIAL_SOURCES.find((s) => s.id === "chivas")!;
    const visitadas: string[] = [];
    const fetchImpl = (async (url: string) => {
      visitadas.push(String(url));
      return new Response(
        `<a href="https://chivasdecorazon.com.mx/es/noticias/uno"></a>`,
        { status: 200, headers: { "content-type": "text/html" } },
      );
    }) as unknown as typeof fetch;
    const { fetchOfficialSource } = await import("@/lib/official-feeds.server");
    await fetchOfficialSource(cfg, {
      fetchImpl,
      noCache: true,
      skipUrls: new Set(["https://chivasdecorazon.com.mx/es/noticias/uno"]),
    });
    expect(visitadas).toEqual([cfg.url]);
  });

  it("una fuente caída no detiene a las demás", async () => {
    resetSourceHealth();
    const fetchImpl = (async (url: string) => {
      if (String(url).includes("record.com.mx")) throw new Error("caída");
      return new Response("<rss></rss>", { status: 200 });
    }) as unknown as typeof fetch;
    const items = await fetchAllOfficialSources({ fetchImpl, noCache: true, maxArticles: 0 });
    expect(Array.isArray(items)).toBe(true);
    const health = sourceHealthSnapshot();
    expect(health.length).toBeGreaterThan(5);
    expect(health.some((h) => h.result === "error")).toBe(true);
  });

  it("un RSS entrega título, URL canónica y fecha", () => {
    const cfg = OFFICIAL_SOURCES.find((s) => s.id === "america")!;
    const xml = `<rss><channel><item>
      <title>América cierra la semana con entrenamiento doble</title>
      <link>https://www.clubamerica.com.mx/noticias/entrenamiento-doble</link>
      <description>${FACTS}</description>
      <pubDate>Tue, 22 Sep 2026 15:00:00 GMT</pubDate>
    </item></channel></rss>`;
    const [item] = parseRssItems(xml, cfg);
    expect(item?.link).toContain("clubamerica.com.mx");
    expect(item?.publishedAt).toBeTruthy();
    expect(item?.feedDescription?.length ?? 0).toBeGreaterThan(100);
  });
});
