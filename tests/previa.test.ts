import { describe, expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { describeMatch } from "../src/lib/analytics/match.server";
import { archiveSnapshot } from "../src/lib/analytics/football.server";
import { buildPrevia } from "../src/lib/previa";
import { reviewPublication } from "../src/lib/content-quality";
import { cardSvg } from "../src/lib/ig-cards";

const now = Date.parse("2027-01-02T10:00:00Z");
const fixture = (home: string, away: string, kickoff = "2027-01-03T20:00:00Z") =>
  ({
    fixture_id: 9900001,
    league_id: 140,
    season: 2026,
    round: "Regular Season - 19",
    venue: null,
    kickoff_at: kickoff,
    status_short: "NS",
    status_long: "Not Started",
    home_team_name: home,
    away_team_name: away,
    home_score: null,
    away_score: null,
  }) as never;
const center = (home: string, away: string, kickoff?: string) =>
  describeMatch(
    fixture(home, away, kickoff),
    { rows: archiveSnapshot(140).rows, latest: new Set(), open: true, upcoming: [] },
    now,
  );

describe("previas con datos de Analytics", () => {
  const p = buildPrevia(center("Real Madrid", "Barcelona"))!;
  test("se escribe con datos reales y pasa la revisión de calidad", () => {
    expect(p).not.toBeNull();
    expect(p.slug).toStartWith("previa-");
    expect(p.content).toContain("ESP 21:00 · L.A. 12:00 · CDMX 14:00 · NY 15:00 · Bs As 17:00");
    expect(p.content).toContain(
      "21:00 en España, 12:00 en Los Ángeles, 14:00 en Ciudad de México, 15:00 en Nueva York y 17:00 en Buenos Aires",
    );
    const review = reviewPublication({
      title: p.title,
      excerpt: p.excerpt,
      content: p.content,
      category: "futbol",
      preserveHeadline: true,
    });
    expect(review.ok).toBe(true);
  });
  test("sin lenguaje de apuestas ni datos que no tenemos", () => {
    expect(p.content).not.toMatch(/apuesta|cuota|pron[oó]stico|alineaci[oó]n probable|lesionad/i);
    expect(p.content).toContain("no incluye alineaciones ni bajas");
  });
  test("enlaza el análisis del partido y las fichas de los clubes", () => {
    expect(p.content).toContain('href="https://deldeporte.com/analytics/partido/');
    expect(p.content).toContain('href="https://deldeporte.com/clubes/real-madrid"');
  });
  test("no hay previa de un partido ya jugado", () => {
    expect(buildPrevia(center("Real Madrid", "Barcelona", "2027-01-01T20:00:00Z"))).toBeNull();
  });
});

test("portada horizontal 16:9 para la nota", () => {
  const svg = cardSvg(
    {
      kind: "duelo",
      league: { id: 140, name: "LaLiga" },
      kickoff: "2027-01-03T20:00:00Z",
      a: {
        name: "Real Madrid",
        short: "RM",
        power: 71.2,
        rank: 2,
        gf: 3.1,
        ga: 0.8,
        win: 90,
        over: 80,
        form: [],
      },
      b: {
        name: "Barcelona",
        short: "B",
        power: 78.5,
        rank: 1,
        gf: 3.6,
        ga: 1.1,
        win: 80,
        over: 90,
        form: [],
      },
      h2h: null,
      sample: 10,
      photo: null,
    },
    "wide",
    "data:image/jpeg;base64,AA",
  );
  expect(svg).toContain('viewBox="0 0 1200 675"');
  expect(svg).toContain("03/01");
  expect(svg).toContain(">BS AS<");
});

test("las previas no se mandan solas a Instagram como noticia (ya salen como Duelo)", () => {
  expect(readFileSync("src/lib/ig-auto.server.ts", "utf8")).toContain(
    '.not("slug", "like", "previa-%")',
  );
});
