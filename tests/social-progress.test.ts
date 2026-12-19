import { describe, expect, test } from "bun:test";
import { downsample, gainSince, snapshotDue } from "../src/lib/social/progress";

const H = 3600_000;
const now = Date.parse("2026-12-20T12:00:00Z");
const snap = (hAgo: number, views: number | null) => ({
  at: new Date(now - hAgo * H).toISOString(),
  views,
  likes: null,
  comments: null,
  shares: null,
});

describe("evolución de vistas", () => {
  test("ganancia en la última hora y en 24 h", () => {
    const s = [snap(30, 100), snap(20, 400), snap(2, 900), snap(0.5, 950), snap(0, 1000)];
    expect(gainSince(s, H, now)).toBe(100);
    expect(gainSince(s, 24 * H, now)).toBe(900);
  });
  test("sin lecturas anteriores usa la primera", () => {
    expect(gainSince([snap(0.2, 50), snap(0, 80)], 24 * H, now)).toBe(30);
    expect(gainSince([], H, now)).toBeNull();
    expect(gainSince([snap(0, null)], H, now)).toBeNull();
  });
  test("nunca devuelve ganancias negativas", () => {
    expect(gainSince([snap(5, 100), snap(0, 90)], 24 * H, now)).toBe(0);
  });
  test("reduce la serie conservando extremos", () => {
    const s = Array.from({ length: 200 }, (_, i) => snap(200 - i, i));
    const d = downsample(s, 60);
    expect(d.length).toBe(60);
    expect(d[0].views).toBe(0);
    expect(d[59].views).toBe(199);
  });
  test("lectura cada 15 min, o 2 min si se fuerza", () => {
    const t = new Date(now - 5 * 60_000).toISOString();
    expect(snapshotDue(null, now)).toBe(true);
    expect(snapshotDue(t, now)).toBe(false);
    expect(snapshotDue(t, now, true)).toBe(true);
  });
});
