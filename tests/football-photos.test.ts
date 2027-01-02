import { expect, test } from "bun:test";
import { photoFitsClub, nameVariants } from "../src/lib/football-photos.server";
import { plain } from "../src/lib/ig-selection";

const names = (n: string) => nameVariants(n).map((v) => plain(v).replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim());

test("foto con la camiseta de la selección: no vale para el club", () => {
  expect(photoFitsClub(plain("Kylian Mbappé France national football team 2026 Real Madrid"), names("Real Madrid"))).toBe(false);
  expect(photoFitsClub(plain("Cristiano Ronaldo Portugal vs Spain 2018 FIFA World Cup"), names("Real Madrid"))).toBe(false);
  expect(photoFitsClub(plain("Vinicius Junior Seleção Brasileira"), names("Real Madrid"))).toBe(false);
});

test("foto sin el club en el archivo: no vale", () => {
  expect(photoFitsClub(plain("Jude Bellingham 2023.jpg Footballers from Birmingham"), names("Real Madrid"))).toBe(false);
});

test("foto del jugador con su club: vale", () => {
  expect(photoFitsClub(plain("Jude Bellingham Real Madrid 2024.jpg Real Madrid CF players"), names("Real Madrid"))).toBe(true);
  expect(photoFitsClub(plain("Lamine Yamal FC Barcelona vs Girona 2025"), names("Barcelona"))).toBe(true);
});

test("el estadio preferido es con público en día de partido", async () => {
  const { CROWD_RX } = await import("../src/lib/football-photos.server");
  expect(CROWD_RX.test("Emirates Stadium crowd Arsenal vs Chelsea.jpg")).toBe(true);
  expect(CROWD_RX.test("Anfield matchday 2024.jpg")).toBe(true);
  expect(CROWD_RX.test("Emirates Stadium exterior 2010.jpg")).toBe(false);
});

test("solo retratos del jugador, no panorámicas de grada", async () => {
  const { isPortrait, aboutPlayer } = await import("../src/lib/football-photos.server");
  expect(isPortrait({ w: 3000, h: 2000 })).toBe(false);
  expect(isPortrait({ w: 2000, h: 3000 })).toBe(true);
  expect(aboutPlayer({ cats: "erling haaland manchester city f c players in 2024" }, "Erling Haaland")).toBe(true);
  expect(aboutPlayer({ cats: "etihad stadium crowds" }, "Erling Haaland")).toBe(false);
});

test("estadio: panorámica interior en día de partido, nunca exteriores ni obras", async () => {
  const { stadiumShot, stadiumScore } = await import("../src/lib/football-photos.server");
  expect(stadiumShot("emirates stadium 2009 (arsenal vs stoke)", { w: 3968, h: 2232 })).toBe(true);
  expect(stadiumShot("outside arsenal's emirates stadium", { w: 4989, h: 3721 })).toBe(false);
  expect(stadiumShot("emirates stadium construction site", { w: 2048, h: 1536 })).toBe(false);
  expect(stadiumShot("camp nou interior", { w: 1500, h: 1125 })).toBe(false);
  expect(stadiumScore("arsenal vs stoke")).toBeGreaterThan(stadiumScore("east stand club level"));
});
