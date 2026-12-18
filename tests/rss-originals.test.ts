import { expect, test } from "bun:test";
import { rssReviewDisposition } from "../src/lib/rss-review-state";
import { CoverRegistry, type CoverClaim } from "../src/lib/cover-registry.server";
import { readFileSync } from "node:fs";

const review = { id: "1", slug: "prueba", status: "review", author: "Redacción DelDeporte" };
test("Una coincidencia protegida bloquea la reutilización incluso con firma RSS", () => {
  for (const row of [{ is_original: true }, { content_origin: "newsroom" }, { content_origin: "correspondent" }, {content_origin:"other"}]) {
    expect(rssReviewDisposition([review, { ...review, ...row }])).toEqual({ blocked: true, review: null });
  }
});
test("Se conservan revisiones RSS históricas y clasificadas", () => {
  for (const content_origin of [null, "automated"]) {
    const row = { ...review, content_origin };
    expect(rssReviewDisposition([row]).review).toEqual(row);
  }
});
test("No reparar portadas originales aunque estén pendientes", () => {
  const row = { id: "1", status: "published", image_url: null, created_at: "2026-01-01", needsRepair: true } as CoverClaim;
  const original = { ...row, id: "2", is_original: true };
  const registry = new CoverRegistry([row, original]);
  expect(registry.repairTargets()).toEqual([row]);
  expect(registry.claims).toContain(original);
});
test("Revalidar origen y versión al escribir sobre una revisión pendiente", () => {
  const text = readFileSync("src/routes/api/public/hooks/generate-news.ts", "utf8");
  const update = text.slice(text.indexOf("const pendingUpdate"), text.indexOf(".insert(payload)"));
  for (const guard of ['.eq("is_original", false)', 'content_origin.is.null,content_origin.eq.automated', 'pendingUpdate.eq("updated_at"', 'pendingUpdate.is("updated_at",null)']) expect(update).toContain(guard);
});
test("El POST de imágenes solo admite completar faltantes tras autenticar", () => {
  const text = readFileSync("src/routes/api/public/hooks/refresh-images.ts", "utf8");
  const post = text.slice(text.indexOf("POST: async"), text.indexOf("GET: async"));
  expect(post).toContain("await authorizedRssRequest(request)");
  expect(post).toContain('params.get("missing") !== "1" || params.has("prune")');
  expect(post).toContain("await refreshAll(true)");
  expect(post).not.toContain("pruneChampionsAndUnsafeImages(");
});
