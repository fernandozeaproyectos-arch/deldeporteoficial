import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { publicImage, sitemapImage } from "../src/lib/editorial-seo";
import { alternateLinks } from "../src/lib/sitemap-lang.server";

test("las imágenes salen con el dominio principal, sin la redirección de www", () => {
  const www = "https://www.deldeporte.com/api/public/article-image?path=a%2Fb.jpg";
  expect(publicImage(www)).toBe("https://deldeporte.com/api/public/article-image?path=a%2Fb.jpg");
  expect(sitemapImage(www)).toContain("<image:loc>https://deldeporte.com/");
});

test("hreflang recíproco: el mapa en español declara las mismas versiones que los otros idiomas", () => {
  const links = alternateLinks("/analytics/laliga");
  expect(links).toContain('hreflang="es" href="https://deldeporte.com/analytics/laliga"');
  expect(links).toContain('hreflang="en" href="https://deldeporte.com/en/analytics/laliga"');
  expect(links).toContain('hreflang="x-default"');
  const pages = readFileSync("src/routes/sitemap-pages[.]xml.ts", "utf8");
  expect(pages).toContain("alternateLinks(loc)");
  expect(pages).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
});

test("etiquetas de Meta opcionales desde los secrets", () => {
  const root = readFileSync("src/routes/__root.tsx", "utf8");
  expect(root).toContain('property: "fb:app_id"');
  expect(root).toContain("process.env.FB_APP_ID");
});

test("sitemaps de artículos: solo notas de calidad, también en el recuento del índice", () => {
  const lib = readFileSync("src/lib/sitemap-articles.server.ts", "utf8");
  const index = readFileSync("src/routes/sitemap[.]xml.ts", "utf8");
  expect(lib).toContain(".or(QUALITY_ARTICLE_FILTER)");
  expect(index).toContain(".or(QUALITY_ARTICLE_FILTER)");
  for (const rule of ["is_original.eq.true", "content_origin.in.(newsroom,correspondent)", "slug.like.previa-*"])
    expect(lib).toContain(rule);
  // Google News sigue recibiendo las noticias recientes.
  expect(readFileSync("src/routes/news-sitemap[.]xml.ts", "utf8")).not.toContain("QUALITY_ARTICLE_FILTER");
});
