import { expect, test } from "bun:test";
import { filterByLeague } from "../src/lib/football-leagues";

const fixtures = [{ fixture_id: 1, league_id: 262 }, { fixture_id: 2, league_id: 140 }, { fixture_id: 3, league_id: 262 }];

test("sin seleccionar liga conserva todos los partidos y su orden", () => {
  expect(filterByLeague(fixtures, null)).toEqual(fixtures);
});

test("seleccionar Liga MX devuelve exclusivamente sus partidos", () => {
  expect(filterByLeague(fixtures, 262).map((fixture) => fixture.fixture_id)).toEqual([1, 3]);
});

test("una liga sin partidos no mezcla partidos de otras ligas", () => {
  expect(filterByLeague(fixtures, 242)).toEqual([]);
});