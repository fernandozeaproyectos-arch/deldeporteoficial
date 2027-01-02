import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { cardSvg, cardCaption, type ListPayload } from "../src/lib/ig-cards";

const base: ListPayload = {
  kind: "lista", mode: "titulo", league: { id: 140, name: "LaLiga" }, title: "Carrera por el título", subtitle: "LaLiga · jornada 18",
  cols: ["Pts", "Título"], rows: [1, 2, 3, 4, 5].map((i) => ({ rank: i, name: `Equipo ${i}`, v1: String(50 - i), v2: `${30 - i}%`, hl: i === 1 })),
  star: null, photo: null, note: "deldeporte.com",
};

test("pieza de lista: post 4:5, historia 9:16 con el texto en la zona segura", () => {
  expect(cardSvg(base, "post", "x")).toContain('viewBox="0 0 1080 1350"');
  const story = cardSvg(base, "story", "x");
  const ys = [...story.matchAll(/<text x="[\d.]+" y="([\d.]+)"/g)].map((m) => Number(m[1]));
  expect(Math.min(...ys)).toBeGreaterThanOrEqual(250);
  expect(Math.max(...ys)).toBeLessThanOrEqual(1920 - 250);
});

test("descenso en rojo, no en verde", () => {
  const svg = cardSvg({ ...base, mode: "descenso" }, "post", "x");
  expect(svg).toContain("#d93025");
});

test("texto del post: las cinco filas, pregunta y sin lenguaje de apuestas", () => {
  const c = cardCaption(base);
  expect(c).toContain("1. Equipo 1");
  expect(c).toContain("5. Equipo 5");
  expect(c).toMatch(/Comenta/);
  expect(c).not.toMatch(/apuesta|cuota|bet/i);
});

test("la pieza de datos solo sale cuando no se publicó ninguna noticia", () => {
  const hook = readFileSync("src/routes/api/public/hooks/publish-instagram.ts", "utf8");
  expect(hook).toContain("posts.length ? null : await dataCard(dry)");
});

test("ligas prioritarias y límites", async () => {
  const src = readFileSync("src/lib/ig-data-cards.server.ts", "utf8");
  expect(src).toContain("DATA_LEAGUES = [140, 39, 262, 2, 135, 78, 61]");
  expect(src).toContain("MAX_DATA_PER_DAY = 3");
});

test("el fondo alterna entre jugador y estadio día a día", async () => {
  const { playerDay } = await import("../src/lib/ig-data-cards.server");
  const day = 86_400_000;
  expect(playerDay(0)).toBe(true);
  expect(playerDay(day)).toBe(false);
  expect(playerDay(2 * day + 5)).toBe(true);
});
