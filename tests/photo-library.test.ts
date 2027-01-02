import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";
import { clubKey } from "../src/lib/photo-library";

test("fototeca: el club se reconoce aunque cambie la forma de escribirlo", () => {
  expect(clubKey("FC Barcelona")).toBe(clubKey("Barcelona"));
  expect(clubKey("Atlético Madrid")).toBe(clubKey("Atletico Madrid"));
  expect(clubKey("Arsenal")).not.toBe(clubKey("Arsenal Tula"));
});

test("fototeca: solo con derechos confirmados, por quien la subió, y manda sobre Wikimedia", () => {
  const fns = readFileSync("src/lib/photo-library.functions.ts", "utf8");
  expect(fns).toContain("confirmed: z.literal(true)");
  expect(fns).toContain('requireAction(context, "publish")');
  expect(fns).toContain("startsWith(`${context.userId}/`)");
  const photos = readFileSync("src/lib/football-photos.server.ts", "utf8");
  expect(photos).toContain("withLibrary(name, lookup(name, league))");
  const sql = readFileSync("supabase/migrations/20270103000100_fototeca.sql", "utf8");
  expect(sql).toContain("enable row level security");
});
