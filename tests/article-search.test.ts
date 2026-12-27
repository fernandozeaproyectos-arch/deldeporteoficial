import { expect, test } from "bun:test";
import { namedPeople, searchFilter, searchTerm } from "../src/lib/article-search";

const people = [{ name: "EL KELBYS" }, { name: "Ángela Núñez" }];
const names = (text: string) => namedPeople(people, text).map((p) => p.name);

test("encuentra al corresponsal con mayúsculas, acentos o nombre parcial", () => {
  for (const text of ["El Kelbys", "kelbys", "elkelbys", "  EL   KELBYS ", "notas de El Kelbys"]) expect(names(text)).toEqual(["EL KELBYS"]);
  expect(names("angela nunez")).toEqual(["Ángela Núñez"]);
});
test("una búsqueda corta o de otro tema no trae corresponsales", () => {
  for (const text of ["el", "kel", "Real Madrid", "Redacción DelDeporte", ""]) expect(names(text)).toEqual([]);
});
test("el texto del lector no puede alterar el filtro", () => {
  const term = searchTerm('gol",status.eq.draft,(x%_)*\\');
  expect(term).toBe("gol status.eq.draft x");
  expect(searchFilter(term, [])).toBe('title.ilike."%gol status.eq.draft x%",excerpt.ilike."%gol status.eq.draft x%"');
  expect(searchFilter("kelbys", [people[0]!])).toEndWith(',author.ilike."EL KELBYS"');
});
