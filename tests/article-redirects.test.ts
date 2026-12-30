import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { cleanSlug, redirectTarget } from "../src/lib/article-redirects";

test("destino: solo direcciones de deldeporte.com o slugs de notas", () => {
  expect(redirectTarget("https://www.deldeporte.com/categoria/futbol")).toBe("/categoria/futbol");
  expect(redirectTarget("https://deldeporte.com/noticia/a-b")).toBe("/noticia/a-b");
  expect(redirectTarget("/analytics")).toBe("/analytics");
  expect(redirectTarget("otra-nota-123")).toBe("/noticia/otra-nota-123");
  expect(redirectTarget("https://evil.com/x")).toBeNull();
  expect(redirectTarget("//evil.com")).toBeNull();
  expect(redirectTarget("javascript:alert(1)")).toBeNull();
});

test("origen: acepta la URL completa o el slug", () => {
  expect(cleanSlug("https://deldeporte.com/noticia/llega-el-6-mundial-izk5g-hbnw")).toBe("llega-el-6-mundial-izk5g-hbnw");
  expect(cleanSlug("llega-el-6")).toBe("llega-el-6");
  expect(cleanSlug("https://deldeporte.com/noticia/../admin")).toBeNull();
});

test("la nota retirada responde 301 y solo editores gestionan redirecciones", () => {
  const page = readFileSync("src/routes/noticia.$slug.tsx", "utf8");
  const fns = readFileSync("src/lib/admin.functions.ts", "utf8");
  expect(page).toContain("throw redirect({ href: to, statusCode: 301 })");
  expect(fns).toMatch(/export const retireAndRedirect[\s\S]*requireAction\(context, "publish"\)/);
  expect(fns).toMatch(/export const saveArticleRedirect[\s\S]*requireAction\(context, "publish"\)/);
  expect(fns).toContain("La nota no puede redirigir a sí misma");
});
