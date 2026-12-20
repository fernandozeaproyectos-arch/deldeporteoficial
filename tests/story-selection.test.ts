import { describe, expect, test } from "bun:test";
import {
  STORY_THEME_SLUGS, STORY_THEMES, formatStoryDate, isStoryEligible, isStoryTheme,
  pickHomeStories, storyThemeName, storyThemeProblem, storySelectionValue,
} from "../src/lib/stories";
import { mosaicCoverKey } from "../src/lib/home-feed";
import { ARTICLE_CARD_FIELDS, PUBLIC_ARTICLE_FIELDS, presentPublicArticle } from "../src/lib/article-projection";

const now = Date.parse("2026-12-20T03:00:00Z");
const story = (id: string, over: Record<string, unknown> = {}) => ({
  id, title: `Lionel Messi (${id}) y la final que cambió su carrera`, excerpt: "", category: "futbol",
  published_at: "2026-10-13T00:30:00Z", updated_at: "2026-11-01T00:00:00Z", story_theme: "leyendas",
  image_url: `https://cdn.example.com/${id}.jpg`, image_status: "stored", ...over,
});

describe("temas de Historias", () => {
  test("seis temas cerrados, con nombre", () => {
    expect([...STORY_THEME_SLUGS]).toEqual(["leyendas", "rivalidades", "superacion", "curiosidades", "historia-deportiva", "exclusivas"]);
    expect(STORY_THEMES.map((t) => t.slug)).toEqual([...STORY_THEME_SLUGS]);
    expect(storyThemeName("historia-deportiva")).toBe("Historia deportiva");
    expect(storyThemeName("historias")).toBeNull();
    expect(isStoryTheme("futbol")).toBe(false);
    expect(isStoryTheme(null)).toBe(false);
  });
  test("el tema viaja en las proyecciones públicas sin campos privados", () => {
    expect(ARTICLE_CARD_FIELDS).toContain("story_theme");
    expect(PUBLIC_ARTICLE_FIELDS.split(",")).toContain("story_theme");
    for (const hidden of ["author_id", "review_reason", "needs_source_review", "content_origin", "created_by"]) {
      expect(PUBLIC_ARTICLE_FIELDS.split(",")).not.toContain(hidden);
    }
    const shown = presentPublicArticle({ slug: "a", title: "T", excerpt: "E", story_theme: "leyendas", author_id: "x", review_reason: "y" });
    expect(shown["story_theme"]).toBe("leyendas");
    expect(shown["author_id"]).toBeUndefined();
    expect(shown["review_reason"]).toBeUndefined();
  });
});

describe("autorización para marcar", () => {
  const base = { canPublish: true, isOriginal: false, flagged: false };
  test("campo no enviado: se conserva lo guardado, para cualquier rol", () => {
    expect(storyThemeProblem({ ...base, canPublish: false, theme: undefined })).toBeNull();
  });
  test("quien no es admin/editor no marca ni desmarca", () => {
    expect(storyThemeProblem({ ...base, canPublish: false, theme: "leyendas" })).toBe("Forbidden");
    expect(storyThemeProblem({ ...base, canPublish: false, theme: null })).toBe("Forbidden");
  });
  test("admin/editor: temas válidos, sin avisos de calidad", () => {
    expect(storyThemeProblem({ ...base, theme: "rivalidades" })).toBeNull();
    expect(storyThemeProblem({ ...base, theme: null })).toBeNull();
    expect(storyThemeProblem({ ...base, theme: "historias" })).not.toBeNull();
    expect(storyThemeProblem({ ...base, theme: "leyendas", flagged: true })).not.toBeNull();
  });
  test("Exclusivas sólo para contenido original", () => {
    expect(storyThemeProblem({ ...base, theme: "exclusivas" })).not.toBeNull();
    expect(storyThemeProblem({ ...base, theme: "exclusivas", isOriginal: true })).toBeNull();
  });
});

describe("colección única en el editor", () => {
  test("al incluir una nota nueva usa la marca genérica permitida", () => {
    expect(storySelectionValue(true, true, null)).toBe("historia-deportiva");
    expect(storySelectionValue(true, true, "")).toBe("historia-deportiva");
  });
  test("conserva cada marca anterior al guardar o volver a activar", () => {
    for (const theme of STORY_THEME_SLUGS) {
      expect(storySelectionValue(true, true, theme)).toBe(theme);
    }
  });
  test("desmarcar envía null", () => {
    expect(storySelectionValue(true, false, "leyendas")).toBeNull();
  });
  test("otros roles no envían el campo al activar ni desmarcar", () => {
    expect(storySelectionValue(false, true, "leyendas")).toBeUndefined();
    expect(storySelectionValue(false, false, "leyendas")).toBeUndefined();
  });
});

describe("elegibilidad y bloque de portada", () => {
  test("exige tema, fecha real no futura, portada lista y titular apto", () => {
    expect(isStoryEligible(story("a"), now)).toBe(true);
    expect(isStoryEligible(story("a", { published_at: "2025-01-01T00:00:00Z" }), now)).toBe(true);
    expect(isStoryEligible(story("a", { story_theme: null }), now)).toBe(false);
    expect(isStoryEligible(story("a", { story_theme: "historias" }), now)).toBe(false);
    expect(isStoryEligible(story("a", { published_at: "2027-01-01T00:00:00Z" }), now)).toBe(false);
    expect(isStoryEligible(story("a", { published_at: "sin fecha" }), now)).toBe(false);
    expect(isStoryEligible(story("a", { image_url: null }), now)).toBe(false);
    expect(isStoryEligible(story("a", { image_status: "missing" }), now)).toBe(false);
    expect(isStoryEligible(story("a", { needs_source_review: true }), now)).toBe(false);
    expect(isStoryEligible(story("a", { review_reason: "Revisar" }), now)).toBe(false);
    expect(isStoryEligible(story("a", { title: "Titular corto" }), now)).toBe(false);
    expect(isStoryEligible(story("a", { story_theme: "exclusivas", is_original: false }), now)).toBe(false);
  });
  test("máximo 4, únicas, de la más reciente a la más antigua", () => {
    const pool = [
      story("a", { published_at: "2026-10-01T00:00:00Z" }), story("b", { published_at: "2026-11-01T00:00:00Z" }),
      story("c", { published_at: "2026-09-01T00:00:00Z" }), story("d", { published_at: "2026-12-01T00:00:00Z" }),
      story("e", { published_at: "2026-08-01T00:00:00Z" }), story("b", { published_at: "2026-11-01T00:00:00Z" }),
    ];
    expect(pickHomeStories(pool, new Set(), new Set(), now).map((s) => s.id)).toEqual(["d", "b", "a", "c"]);
  });
  test("no repite lo ya mostrado y sustituye una portada fallida", () => {
    const pool = ["a", "b", "c", "d", "e"].map((id, i) => story(id, { published_at: `2026-1${i % 2}-0${i + 1}T00:00:00Z` }));
    const shown = pickHomeStories(pool, new Set(["a"]), new Set(), now).map((s) => s.id);
    expect(shown).not.toContain("a");
    expect(shown.length).toBe(4);
    const failed = new Set([mosaicCoverKey(pool[1]!)]);
    const replaced = pickHomeStories(pool, new Set(), failed, now).map((s) => s.id);
    expect(replaced).not.toContain("b");
    expect(replaced.length).toBe(4);
    expect(new Set(replaced).size).toBe(4);
  });
  test("con menos de 3 elegibles el bloque no aparece; no se rellena", () => {
    expect(pickHomeStories([story("a"), story("b")], new Set(), new Set(), now)).toEqual([]);
    expect(pickHomeStories([story("a"), story("b"), story("c", { image_url: null })], new Set(), new Set(), now)).toEqual([]);
    expect(pickHomeStories([story("a"), story("b"), story("c")], new Set(), new Set(), now).length).toBe(3);
  });
  test("fecha real con año, en hora de Ciudad de México", () => {
    expect(formatStoryDate("2026-10-13T00:30:19Z")).toBe("12 de octubre de 2026");
    expect(formatStoryDate("nada")).toBe("");
  });
});
