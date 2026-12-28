import { expect, test } from "bun:test";
import { crestUrl } from "../src/lib/analytics/crests";
import { ANALYTICS_LEAGUES, PROVIDER_LEAGUES } from "../src/lib/analytics/football";
import { archiveSnapshot } from "../src/lib/analytics/football.server";
import { LINKED_CLUBS, newsLink } from "../src/lib/analytics/news-link";
import { clubIdentity } from "../src/lib/analytics/provider.server";
import { footballLabel } from "../src/lib/football-region";

const link = (title: string, excerpt = "") => {
  const story = { title, excerpt, category: "futbol" };
  const found = newsLink(story, footballLabel(story));
  return found && [found.league, ...found.clubs.map((c) => c.name)];
};
test("every linked club exists with that same address in its competition", () => {
  expect(Object.keys(LINKED_CLUBS).map(Number).sort()).toEqual(ANALYTICS_LEAGUES.map((l) => l.id).sort() as number[]);
  for (const [id, clubs] of Object.entries(LINKED_CLUBS)) {
    const league = Number(id);
    if (PROVIDER_LEAGUES.has(league)) for (const [club, name] of clubs) expect([name, clubIdentity(league)(name)!.id]).toEqual([name, club]);
    else {
      const current = archiveSnapshot(league).rows.filter((r) => r.season === 2026).flatMap((r) => [[r.home_team_id, r.home_team_name], [r.away_team_id, r.away_team_name]] as const);
      expect(new Map(clubs.map(([club, name]) => [club, name]))).toEqual(new Map([...new Map(current)].sort()) as Map<number, string>);
    }
    for (const [, name] of clubs) expect([name, crestUrl(name) !== null]).toEqual([name, true]);
  }
});
test("real headlines lead to the clubs they name", () => {
  expect(link("Triunfo fácil del Real Madrid ante Osasuna")).toEqual([140, "Real Madrid", "CA Osasuna"]);
  expect(link("Tropiezo a tropiezo el Atlético desata la crisis en el Metropolitano tras empatar con el Valencia")).toEqual([140, "Club Atlético de Madrid", "Valencia"]);
  expect(link("Chivas vs Cruz Azul: ¿dónde es la Final de la Liga MX?")).toEqual([262, "Deportivo Guadalajara", "Cruz Azul"]);
  expect(link("Boca Juniors vs. Independiente Rivadavia por la Liga Profesional")).toEqual([128, "Boca Juniors", "Independiente Rivadavia"]);
  expect(link("Barcelona vs. Manchester City, por la Champions League: hora y formaciones")).toEqual([2, "FC Barcelona", "Manchester City"]);
  expect(link("¿Se termina el reinado de Inglaterra en la Champions League?")).toEqual([2]);
});
test("the new competitions link to the right club", () => {
  expect(link("El golazo de Palmeiras en Brasil")).toEqual([71, "Palmeiras"]);
  expect(link("Cristiano Ronaldo marca un doblete con el Al-Nassr en la Saudi Pro League")).toEqual([307, "Al-Nassr"]);
  expect(link("Palmeiras vence a Estudiantes y gana la Copa Libertadores")?.[0]).toBe(13);
  expect(link("Boca Juniors, campeón de la Copa Sudamericana")?.[0]).toBe(11);
  expect(link("Santos Laguna cae ante Toluca en la Liga MX")?.includes("Santos")).toBeFalsy();
});
test("no link when the statistics would be of another team, another match or out of place", () => {
  for (const title of [
    "Dónde ver América vs Pumas de la Liga MX Femenil",
    "La transformación de la Reserva de Boca",
    "Murió el hermano de Bochini: los mensajes de apoyo para el ídolo de Independiente",
    "Un ex Celta y Valencia entró en la cárcel para cumplir cuatro años de prisión por abuso sexual",
    "Asaltaron la casa de Ionut Radu, arquero del Celta",
    "Málaga - Barcelona, el partido de LaLiga en directo | Flick repite el once de Champions ante el Manchester City",
    "España buscará la clasificación para la Eurocopa 2028",
  ])
    expect([title, link(title)]).toEqual([title, null]);
});

test("Colombian stories keep their link although the country has no label", () => {
  expect(newsLink({ title: "Atlético Nacional ganó la Liga BetPlay" }, "internacional")?.league).toBe(239);
  expect(newsLink({ title: "Peñarol, campeón de Uruguay" }, "internacional")).toBeNull();
});
