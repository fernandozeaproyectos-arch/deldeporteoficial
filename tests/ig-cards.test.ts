import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import {
  cardCaption,
  cardSvg,
  kickoffLabel,
  leagueActive,
  matchTeam,
  popularity,
  teamFacts,
  type DuelPayload,
} from "../src/lib/ig-cards";

const NOW = Date.parse("2026-12-29T12:00:00Z");
const day = 86_400_000;

describe("ligas activas", () => {
  test("una liga de vacaciones no genera piezas", () => {
    // Liga MX: último partido el 11/12, vuelve en enero.
    expect(leagueActive("2026-12-11T02:00:00Z", "2027-01-10T01:00:00Z", NOW)).toBe(false);
  });
  test("activa si jugó hace poco o vuelve en los próximos 5 días", () => {
    expect(leagueActive(new Date(NOW - 3 * day).toISOString(), null, NOW)).toBe(true);
    expect(leagueActive(null, new Date(NOW + 2 * day).toISOString(), NOW)).toBe(true);
    expect(leagueActive(null, new Date(NOW + 8 * day).toISOString(), NOW)).toBe(false);
  });
});

test("empareja nombres de partidos con los de Analytics", () => {
  const teams = [
    { name: "FC Barcelona" },
    { name: "Real Madrid" },
    { name: "Club Atlético de Madrid" },
    { name: "Rayo Vallecano de Madrid" },
    { name: "RCD Espanyol de Barcelona" },
  ];
  expect(matchTeam("Barcelona", teams)?.name).toBe("FC Barcelona");
  expect(matchTeam("Atletico Madrid", teams)?.name).toBe("Club Atlético de Madrid");
  expect(matchTeam("Real Madrid", teams)?.name).toBe("Real Madrid");
  expect(matchTeam("Sevilla", teams)).toBeNull();
});

test("la popularidad prioriza a los grandes", () => {
  expect(popularity("Real Madrid")).toBeGreaterThan(popularity("Getafe"));
  expect(popularity("CF América")).toBeGreaterThan(0);
});

test("solo datos ciertos en la Ficha", () => {
  const facts = teamFacts(
    {
      winStreak: 8,
      unbeatenStreak: 8,
      gfAvg: 3.7,
      gaAvg: 1.1,
      winRate: 90,
      cleanSheetRate: 20,
      sample: 10,
      powerRank: 1,
      powerMove: 0,
      attackRank: 1,
      defenceRank: 4,
      title: 92.5,
      points: 51,
      played: 18,
    },
    "LaLiga",
  );
  const labels = facts.map((f) => f.label).join(" | ");
  expect(facts[0]!.big).toBe("92,5%");
  expect(labels).toContain("victorias seguidas");
  expect(labels).toContain("mejor ataque");
  expect(labels).not.toContain("mejor defensa");
  expect(labels).not.toContain("portería a cero");
});

test("hora en España, L.A., CDMX, NY y Buenos Aires", () => {
  expect(kickoffLabel("2026-12-29T20:00:00Z", NOW)).toBe(
    "HOY · ESP 21:00 · L.A. 12:00 · CDMX 14:00 · NY 15:00 · BS AS 17:00",
  );
  // Partido de madrugada en España: en América cae el día anterior.
  expect(kickoffLabel("2026-12-30T02:30:00Z", NOW)).toContain("L.A. 18:30 (-1)");
});

test("logotipos de clubes y competición en la pieza", () => {
  const svg = cardSvg(
    {
      ...duel,
      league: { ...duel.league, logo: "data:image/png;base64,LIGA" },
      a: { ...duel.a, crest: "data:image/png;base64,RM" },
    },
    "post",
    "x",
  );
  expect(svg).toContain("data:image/png;base64,LIGA");
  expect(svg).toContain("data:image/png;base64,RM");
  expect(svg).toContain("BS AS");
});

const duel: DuelPayload = {
  kind: "duelo",
  league: { id: 2, name: "Champions League" },
  kickoff: "2026-12-29T20:00:00Z",
  a: {
    name: "Real Madrid",
    short: "RM",
    power: 71.2,
    rank: 2,
    gf: 2.8,
    ga: 0.6,
    win: 80,
    over: 90,
    form: ["G", "G", "E", "G", "P"],
  },
  b: {
    name: "Barcelona",
    short: "B",
    power: 78.5,
    rank: 1,
    gf: 3.7,
    ga: 1.1,
    win: 90,
    over: 100,
    form: ["G", "G", "G", "G", "G"],
  },
  h2h: "Últimos 3 duelos: Real Madrid 2 · Barcelona 1",
  sample: 10,
  photo: null,
};

test("post 4:5 e historia 9:16 con zonas libres", () => {
  const post = cardSvg(duel, "post", "data:image/jpeg;base64,AA");
  const story = cardSvg(duel, "story", "data:image/jpeg;base64,AA");
  expect(post).toContain('viewBox="0 0 1080 1350"');
  expect(story).toContain('viewBox="0 0 1080 1920"');
  // En la historia nada importante en los 250 px de arriba ni de abajo.
  const ys = [...story.matchAll(/<text x="[\d.]+" y="([\d.]+)"/g)].map((m) => Number(m[1]));
  expect(Math.min(...ys)).toBeGreaterThanOrEqual(250);
  expect(Math.max(...ys)).toBeLessThanOrEqual(1920 - 250);
});

test("sin lenguaje de apuestas", () => {
  // Las imágenes incrustadas (base64) pueden contener cualquier combinación de letras: no son texto.
  const all = cardCaption(duel) + cardSvg(duel, "post", "x").replace(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]+/g, "");
  expect(all).not.toMatch(/apuesta|cuota|pron[oó]stico|bet/i);
});

test("la ruta de la imagen solo sirve datos públicos de la tabla de piezas", () => {
  const route = readFileSync("src/routes/api/public/ig-card/$id.ts", "utf8");
  expect(route.replace(/\s+/g, "")).toContain('.from("ig_card_posts").select("payload")');
});
