import { expect, test } from "bun:test";
import { mergeLives } from "../src/lib/restream.server";
import { readFileSync as readSrc } from "node:fs";

test("varias cuentas de Restream: el perfil sale una sola vez con YouTube de una y TikTok de otra", () => {
  const out = mergeLives([
    { bureau: "el-kelbys", title: "", youtube_url: null, tiktok_url: "https://www.tiktok.com/@k/live", started_at: "2026-12-29T20:01:00Z" },
    { bureau: "el-kelbys", title: "Valdebebas", youtube_url: "https://www.youtube.com/watch?v=abcdefghijk", tiktok_url: null, started_at: "2026-12-29T20:00:00Z" },
    { bureau: "otro", title: "X", youtube_url: null, tiktok_url: null, started_at: "2026-12-29T19:00:00Z" },
  ]);
  expect(out).toHaveLength(2);
  const k = out.find((l) => l.bureau === "el-kelbys")!;
  expect(k.title).toBe("Valdebebas");
  expect(k.youtube_url).toContain("youtube.com");
  expect(k.tiktok_url).toContain("tiktok.com");
});

test("hasta 3 cuentas por perfil, con migración reversible", () => {
  const sql = readSrc("supabase/migrations/20261229000200_restream_slots.sql", "utf8");
  expect(sql).toContain("check (slot between 1 and 3)");
  expect(sql).toContain("primary key (bureau, slot)");
  expect(sql).toContain("-- Reversión");
});
