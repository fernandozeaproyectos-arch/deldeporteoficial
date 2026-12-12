import { expect, test } from "bun:test";
import {
  projectFor,
  formatOf,
  stage,
  tikLive,
  duplicate,
  matchesChannel,
} from "../src/lib/creator";
import { sample } from "../src/lib/bureau.demo";
test("el proyecto predeterminado pertenece a la firma", () => {
  const d = sample();
  d.projects.unshift({ ...d.projects[0], slug: "otro" });
  expect(projectFor(d as any, "el-kelbys")).toBe("desde-madrid-con-el-kelbys");
  expect(projectFor(d as any, "sin-proyectos")).toBe("");
});
test("solo se cuentan como devueltos los borradores con comentarios", () => {
  expect(stage({ status: "review", feedback: "Cambios" })).toBe("review");
  expect(stage({ status: "draft", feedback: "Cambios" })).toBe("returned");
  expect(stage({ status: "draft", feedback: " " })).toBe("draft");
});
test("el editor distingue dos formatos sobre el mismo video", () => {
  for (const topic of ["Entrevista", "Short"])
    expect(formatOf({ kind: "Vídeo", topic })).toBe(topic);
});
test("evita reimportar variantes del enlace y permite editar el propio borrador", () => {
  const entries = [{ video_url: "https://youtu.be/abcdefghijk", id: "a", kind: "Vídeo" }] as any;
  const src = "https://www.youtube.com/shorts/abcdefghijk?si=1";
  expect(duplicate(entries, src)).toBe(true);
  expect(duplicate(entries, src, "a")).toBe(false);
  expect(duplicate(entries, "https://www.youtube.com/watch?v=abcdefghijZ")).toBe(false);
});
test("directo de la cuenta registrada y validación de la red elegida", () => {
  const t = "https://www.tiktok.com/@elkelbys";
  expect(tikLive(t + "/")).toBe(t + "/live");
  expect(tikLive("https://not-tiktok.invalid/@a")).toBe("");
  expect(matchesChannel(t + "/video/123", "TikTok", t)).toBe(true);
  expect(matchesChannel(t + "/video/123", "TikTok", t + "2")).toBe(false);
  expect(matchesChannel(t + "/live", "TikTok", t)).toBe(false);
  expect(matchesChannel(t + "/video/123", "Instagram")).toBe(false);
});
