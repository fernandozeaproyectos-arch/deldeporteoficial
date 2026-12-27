import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

test("marcadores y posiciones no dependen de la sesión del visitante", () => {
  for (const file of ["../src/components/FootballFixtures.tsx", "../src/routes/posiciones.tsx"]) {
    const source = readFileSync(new URL(file, import.meta.url), "utf8");
    expect(source).toContain("publicDb()");
    expect(source).not.toContain("integrations/supabase/client");
  }
});
