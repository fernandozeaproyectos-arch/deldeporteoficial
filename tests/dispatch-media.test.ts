import { test, expect } from "bun:test";
import { activeLive, social, sizeLimits, localAsset } from "../src/lib/dispatch-media";
import { checkMovie } from "../src/lib/dispatch-check.server";
import { articleMedia } from "../src/lib/article-video";
import { sanitizeArticleImageUrl } from "../src/lib/news-images.server";
test("YouTube Live y Shorts solo usan el reproductor oficial", () => {
  expect(social("https://youtube.com/live/abcdefghijk")?.embed).toBe(
    "https://www.youtube-nocookie.com/embed/abcdefghijk",
  );
  expect(social("https://youtube.com/shorts/abcdefghijk?feature=share")?.vertical).toBe(true);
});
test("TikTok LIVE enlaza al creador y las publicaciones admiten el reproductor oficial", () => {
  expect(social("https://www.tiktok.com/@elkelbys/live")?.embed).toBeNull();
  expect(social("https://www.tiktok.com/@demo/video/1234")?.embed).toBe(
    "https://www.tiktok.com/player/v1/1234",
  );
  expect(social("https://instagram.com/reel/Example/")?.embed).toBe(
    "https://www.instagram.com/reel/Example/embed/",
  );
});
test("no aceptar sitios parecidos ni contenido incrustado arbitrario", () => {
  for (const url of [
    "javascript:alert(1)",
    "https://youtube.com.bad.example/shorts/abcdefghijk",
    "https://me@youtube.com/watch?v=abcdefghijk",
    "https://www.instagram.com/embed/",
    "http://tiktok.com/@test/live",
    "<iframe src='https://example.org'/>",
  ])
    expect(social(url)).toBeNull();
});
test("directos solo confirmados dentro de su intervalo", () => {
  const row = {
    stream: "En vivo",
    confirmed: true,
    begins: new Date(500).toISOString(),
    ends_at: new Date(900).toISOString(),
  };
  expect(activeLive(row, 500)).toBe(true);
  expect(activeLive(row, 499)).toBe(false);
  expect(activeLive(row, 900)).toBe(false);
  expect(activeLive({ ...row, confirmed: false }, 501)).toBe(false);
  for (const stream of ["Programada", "Finalizada", "Cancelada"])
    expect(activeLive({ ...row, stream }, 600)).toBe(false);
});
test("el contenedor privado limita capacidad incluso con una configuración mayor", () => {
  expect(sizeLimits()).toEqual({bytes:2000000000,seconds:3600});
  expect(()=>sizeLimits(2001,3600)).toThrow();
  expect(()=>sizeLimits(2000,3601)).toThrow();
  expect(sizeLimits(4, 45)).toEqual({ bytes: 4000000, seconds: 45 });
});
test("rechazar extensiones falsas, cabeceras incompletas y tamaños inválidos", () => {
  for (const buf of [
    Buffer.from("not a video"),
    Buffer.alloc(0),
    Buffer.from("0000000166747970", "hex"),
    Buffer.from("0000000466747970", "hex"),
  ])
    expect(() => checkMovie(buf, 120)).toThrow();
});
test("conservar la ruta protegida en las tarjetas y en el vídeo", () => {
  const path = "/api/public/media/00000000-0000-4000-8000-000000000000";
  expect(localAsset(path)).toBe(true);
  expect(sanitizeArticleImageUrl(path)).toBe(path);
  expect(articleMedia("texto", path).urls).toEqual([path]);
  expect(localAsset(path + "/other")).toBe(false);
});
