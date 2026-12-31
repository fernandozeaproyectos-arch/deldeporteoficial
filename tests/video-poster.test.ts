import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { sanitizeArticleHtml } from "../src/lib/article-html";
import { posterTime } from "../src/lib/video-poster";

test("vídeo con miniatura: se conserva y no descarga nada hasta reproducir", () => {
  const out = sanitizeArticleHtml('<video src="https://x.supabase.co/v.mp4" poster="https://deldeporte.com/api/public/article-image?path=a%2Fb.jpg"></video>');
  expect(out).toContain('poster="https://deldeporte.com/api/public/article-image?path=a%2Fb.jpg"');
  expect(out).toContain('preload="none"');
  expect(out).not.toContain("#t=");
});

test("vídeo sin miniatura (notas ya publicadas): muestra el primer fotograma", () => {
  const out = sanitizeArticleHtml('<video src="https://x.supabase.co/v.mp4"></video>');
  expect(out).toContain('src="https://x.supabase.co/v.mp4#t=0.1"');
  expect(out).toContain('preload="metadata"');
  expect(sanitizeArticleHtml(out)).toContain('src="https://x.supabase.co/v.mp4#t=0.1"');
  expect(sanitizeArticleHtml(out)).not.toContain("#t=0.1#t=0.1");
});

test("el fotograma se toma al segundo 1 o al 10 % de un vídeo corto", () => {
  expect(posterTime(60)).toBe(1);
  expect(posterTime(5)).toBe(0.5);
  expect(posterTime(NaN)).toBe(0.5);
});

test("el editor saca la miniatura al subir y permite cambiarla", () => {
  const ed = readFileSync("src/components/admin/RichTextEditor.tsx", "utf8");
  expect(ed).toContain("videoFrameFile(file)");
  expect(ed).toContain("Elegir fotograma");
  expect(ed).toContain("Subir imagen de miniatura");
  expect(ed).toContain('updateAttributes("video", { poster })');
});
