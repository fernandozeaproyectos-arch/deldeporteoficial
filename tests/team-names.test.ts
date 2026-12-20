import { expect, test } from "bun:test";
import { shortTeamName } from "../src/lib/team-names";

test("abrevia solo la aclaración entre paréntesis", () => {
  expect(shortTeamName("Central Córdoba (Santiago del Estero)", ["Boca Juniors"])).toBe("Central Córdoba");
  expect(shortTeamName("Borussia Mönchengladbach", [])).toBe("Borussia Mönchengladbach");
});

test("no abrevia si dejaría dos equipos con el mismo nombre", () => {
  const all = ["Central Córdoba (Santiago del Estero)", "Central Córdoba (Rosario)"];
  expect(shortTeamName(all[0]!, all)).toBe(all[0]!);
  expect(shortTeamName("Estudiantes (LP)", ["Estudiantes"])).toBe("Estudiantes (LP)");
});
