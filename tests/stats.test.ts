import { expect, test } from "bun:test";
import { dailySeries, madridDay, parseInsights, stale, summarize, videoOf, webViews } from "../src/lib/stats";

const now = Date.parse("2026-12-17T12:00:00Z");

test("la serie diaria rellena con cero los días sin visitas", () => {
  const s = dailySeries([{ day: "2026-12-17", views: 5 }, { day: "2026-12-15", views: 2 }], now, 3);
  expect(s).toEqual([
    { day: "2026-12-15", views: 2 },
    { day: "2026-12-16", views: 0 },
    { day: "2026-12-17", views: 5 },
  ]);
});

test("las vistas web separan hoy, 7 días y total", () => {
  const m = webViews(
    [
      { article: "a", day: "2026-12-17", views: 3 },
      { article: "a", day: "2026-12-12", views: 4 },
      { article: "a", day: "2026-11-01", views: 10 },
    ],
    now,
  );
  expect(m.get("a")).toEqual({ total: 17, week: 7, today: 3 });
});

test("el día se calcula en hora de Madrid", () => {
  expect(madridDay(Date.parse("2026-12-16T23:30:00Z"))).toBe("2026-12-17");
});

test("la caché caduca a los 10 minutos", () => {
  expect(stale(new Date(now - 5 * 60_000).toISOString(), now)).toBe(false);
  expect(stale(new Date(now - 11 * 60_000).toISOString(), now)).toBe(true);
  expect(stale(null, now)).toBe(true);
});

test("interpreta las métricas de Instagram e ignora valores no válidos", () => {
  expect(
    parseInsights({
      data: [
        { name: "views", values: [{ value: 1200 }] },
        { name: "reach", total_value: { value: 900 } },
        { name: "shares", values: [{ value: -1 }] },
        { name: "otra", values: [{ value: 5 }] },
      ],
    }),
  ).toEqual({ views: 1200, reach: 900 });
  expect(parseInsights(null)).toEqual({});
});

test("reconoce la plataforma del vídeo enlazado", () => {
  expect(videoOf("https://www.tiktok.com/@elkelbys/video/123")?.name).toBe("TikTok");
  expect(videoOf("https://www.instagram.com/reel/abc/")?.name).toBe("Instagram");
  expect(videoOf("https://evil.example/x")).toBeNull();
});

test("el resumen suma web e Instagram", () => {
  const base = { slug: "s", title: "t", published_at: "", kind: "Vídeo", video: null };
  const t = summarize([
    { ...base, id: "a", web: { total: 10, week: 4, today: 1 }, instagram: { views: 100, likes: 7, comments: 2, reach: null, shares: null, saved: null, permalink: null, fetched_at: "", error: null } },
    { ...base, id: "b", web: { total: 5, week: 5, today: 0 }, instagram: null },
  ]);
  expect(t).toMatchObject({ stories: 2, web: 15, webWeek: 9, webToday: 1, igViews: 100, igLikes: 7, igComments: 2, igPosts: 1 });
});
