import { expect, test, spyOn } from "bun:test";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { authorizedRssRequest } from "../src/lib/rss-cycle-auth.server";

test("el migrador de Lovable descubre las funciones de publicación y el arranque inmediato", () => {
  const migrations = readMigrationFiles({ migrationsFolder: "./drizzle/migrations" });
  const sql = migrations.flatMap((migration) => migration.sql).join("\n");
  const unlimited = migrations.find((migration) =>
    migration.sql.join("\n").includes("CREATE OR REPLACE FUNCTION public.acquire_owned_rss_cycle"),
  );
  expect(unlimited).toBeDefined();
  if (!unlimited) throw new Error("Falta la migración RSS sin cupos");
  expect(unlimited.sql.join("\n")).toContain("DROP TRIGGER IF EXISTS guard_rss_editorial_publication");
  expect(unlimited.sql.join("\n")).toContain("acquire_owned_rss_cycle");
  expect(sql).toContain("claim_rss_editorial_slot");
  expect(sql).toContain("guard_rss_editorial_publication");
  expect(sql).toContain("EXECUTE kickoff");
  expect(sql).toContain("IF kickoff ILIKE '%bearer%'");
  expect(sql).toContain("TO service_role");
});

test("el publicador no admite llamadas sin la credencial privada ni sólo con apikey", async () => {
  const spy = spyOn(globalThis, "fetch").mockImplementation(async () => {
    throw new Error("No debe acceder a la base sin credencial privada");
  });
  try {
    expect(
      await authorizedRssRequest(new Request("https://example.org/publish", { method: "POST" })),
    ).toBe(false);
    expect(
      await authorizedRssRequest(
        new Request("https://example.org/publish", {
          method: "POST",
          headers: { apikey: "public-key" },
        }),
      ),
    ).toBe(false);
    expect(
      await authorizedRssRequest(
        new Request("https://example.org/publish", {
          method: "POST",
          headers: { authorization: "Basic public-key" },
        }),
      ),
    ).toBe(false);
    expect(spy).not.toHaveBeenCalled();
  } finally {
    spy.mockRestore();
  }
});
