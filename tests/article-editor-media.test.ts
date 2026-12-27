import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { articleHtmlToText, isArticleHtml, sanitizeArticleHtml } from "../src/lib/article-html";

const editorHtml =
  "<h2>Subtítulo</h2><p>Primer <strong>párrafo</strong>.</p>" +
  '<img src="https://www.deldeporte.com/api/public/article-image?path=abc">' +
  '<video src="https://xyz.supabase.co/storage/v1/object/public/article-videos/u/v.mp4" controls="controls" preload="metadata" playsinline="playsinline"></video>' +
  "<p>Segundo párrafo.</p><script>alert(1)</script>";

describe("Imágenes y vídeos en el cuerpo de la noticia", () => {
  it("el HTML del editor se reconoce como HTML", () => {
    expect(isArticleHtml(editorHtml)).toBe(true);
    expect(isArticleHtml("Texto plano de una nota automática.")).toBe(false);
  });
  it("el saneado conserva formato, imágenes y vídeos y quita scripts", () => {
    const clean = sanitizeArticleHtml(editorHtml);
    expect(clean).toContain("<h2>Subtítulo</h2>");
    expect(clean).toContain("<strong>párrafo</strong>");
    expect(clean).toContain(
      '<img src="https://www.deldeporte.com/api/public/article-image?path=abc"',
    );
    expect(clean).toMatch(
      /<video src="https:\/\/xyz\.supabase\.co\/storage\/v1\/object\/public\/article-videos\/u\/v\.mp4"[^>]*controls/,
    );
    expect(clean).not.toContain("<script");
  });
  it("un vídeo con dirección que no es https se descarta", () => {
    expect(sanitizeArticleHtml('<video src="javascript:alert(1)"></video>')).not.toContain(
      "javascript",
    );
  });
  it("la revisión editorial lee el texto por párrafos", () => {
    const text = articleHtmlToText(sanitizeArticleHtml(editorHtml));
    expect(text.split(/\n\n+/)).toEqual(["Subtítulo", "Primer párrafo.", "Segundo párrafo."]);
  });
  it("al guardar se guarda el HTML saneado, no el texto plano", () => {
    const src = readFileSync("src/lib/admin.functions.ts", "utf8");
    expect(src).toContain(
      "content: html ? sanitizeArticleHtml(data.content) : review.clean.content || data.content,",
    );
    expect(src).toContain(
      "content: html ? articleHtmlToText(sanitizeArticleHtml(data.content)) : data.content,",
    );
  });
  it("la firma de subida de vídeos exige permiso para guardar noticias", () => {
    const src = readFileSync("src/lib/article-media.functions.ts", "utf8");
    expect(src).toContain('await requireAction(context as any, "save");');
    expect(src).toContain("const prefix = `${context.userId}/`;");
  });
});
