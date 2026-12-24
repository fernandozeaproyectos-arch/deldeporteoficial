import { describe, expect, it } from "vitest";
import {
  articleQuerySchema,
  articleSlugSchema,
  chatQuerySchema,
  fixturesQuerySchema,
  publicApiJson,
  publicApiMethodNotAllowed,
  publicApiOptions,
  queryValues,
  standingsQuerySchema,
} from "../src/lib/public-api";
import { presentPublicArticle } from "../src/lib/article-projection";

describe("API pública: parámetros", () => {
  it("aplica paginación segura y acepta categoría y búsqueda", () => {
    const input = articleQuerySchema.parse({ category: "futbol", q: "  Chivas  ", page: "2", limit: "30" });
    expect(input).toEqual({ category: "futbol", q: "Chivas", page: 2, limit: 30 });
  });

  it("rechaza categorías desconocidas y límites excesivos", () => {
    expect(() => articleQuerySchema.parse({ category: "privado" })).toThrow();
    expect(() => articleQuerySchema.parse({ limit: "51" })).toThrow();
    expect(() => chatQuerySchema.parse({ limit: "81" })).toThrow();
  });

  it("valida slugs sin permitir rutas ni caracteres de control", () => {
    expect(articleSlugSchema.parse("chivas-gana-2-1")).toBe("chivas-gana-2-1");
    expect(() => articleSlugSchema.parse("../articles")).toThrow();
  });

  it("acepta las vistas deportivas y una liga numérica", () => {
    expect(fixturesQuerySchema.parse({})).toEqual({ view: "calendar" });
    expect(fixturesQuerySchema.parse({ view: "results", league: "262", limit: "40" }))
      .toEqual({ view: "results", league: 262, limit: 40 });
    expect(standingsQuerySchema.parse({ league: "140" })).toEqual({ league: 140 });
    expect(() => fixturesQuerySchema.parse({ view: "admin" })).toThrow();
  });

  it("lee los parámetros reales de una URL", () => {
    expect(queryValues(new URL("https://deldeporte.com/api/public/articles?q=Real%20Madrid&page=3")))
      .toEqual({ q: "Real Madrid", page: "3" });
  });
});

describe("API pública: respuesta segura", () => {
  it("devuelve una URL pública y nunca propaga campos editoriales internos", () => {
    const article = presentPublicArticle({
      id: "1",
      slug: "noticia-publica",
      title: "  Título limpio  ",
      excerpt: "Entradilla",
      status: "published",
      author_id: "private-user-id",
      content_origin: "automated",
      image_url: "https://cdn.example.com/foto.jpg",
    });
    expect(article.title).toBe("Título limpio");
    expect(article.url).toBe("https://deldeporte.com/noticia/noticia-publica");
    expect(article).not.toHaveProperty("status");
    expect(article).not.toHaveProperty("author_id");
    expect(article).not.toHaveProperty("content_origin");
  });

  it("habilita CORS y OPTIONS para una app externa", async () => {
    const response = publicApiJson({ ok: true });
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe("*");
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=60");
    expect(await response.json()).toEqual({ ok: true });
    expect(publicApiOptions().status).toBe(204);
  });

  it("rechaza escrituras con 405 y Allow GET, OPTIONS", async () => {
    const response = publicApiMethodNotAllowed();
    expect(response.status).toBe(405);
    expect(response.headers.get("Allow")).toBe("GET, OPTIONS");
    expect(await response.json()).toEqual({
      error: { code: "method_not_allowed", message: "Esta API es de solo lectura." },
    });
  });
});

describe("API pública: parámetros de la app móvil", () => {
  it("filtra noticias por tipo y rechaza tipos desconocidos", () => {
    expect(articleQuerySchema.parse({ type: "video" }).type).toBe("video");
    expect(() => articleQuerySchema.parse({ type: "borrador" })).toThrow();
  });
  it("acepta un día y la zona horaria del teléfono en el calendario", () => {
    expect(fixturesQuerySchema.parse({ view: "calendar", date: "2026-12-24", tz: "360" })).toMatchObject({ date: "2026-12-24", tz: 360 });
    expect(() => fixturesQuerySchema.parse({ date: "24/12/2026" })).toThrow();
    expect(() => fixturesQuerySchema.parse({ date: "2026-12-24", tz: "9999" })).toThrow();
  });
});
