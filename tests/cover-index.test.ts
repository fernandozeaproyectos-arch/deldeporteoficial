import { expect, test } from "bun:test";
import { CoverRegistry, type CoverClaim } from "../src/lib/cover-registry.server";
import { visualDistance, visuallyRepeated } from "../src/lib/cover-fingerprint.server";

let seed = 11;
const random = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const hex = (n: number) => Array.from({ length: n }, () => Math.floor(random() * 16).toString(16)).join("");
const flip = (hash: string, bits: number) => {
  let value = BigInt(`0x${hash}`);
  for (let i = 0; i < bits; i++) value ^= 1n << BigInt(Math.floor(random() * 64));
  return value.toString(16).padStart(16, "0");
};
const cover = (i: number, visual: string[]): CoverClaim => ({
  id: `c${i}`, image_url: `https://fotos.example/${i}.jpg`, image_original_url: null, image_source_url: null,
  source_url: null, category: "futbol", title: `Nota ${i}`, status: "published",
  created_at: new Date(1.7e12 + i * 1000).toISOString(), fingerprint: { sha256: hex(64), visual },
});

test("el índice encuentra las mismas fotos repetidas que comparar con todo el archivo", () => {
  const covers: CoverClaim[] = [];
  for (let i = 0; i < 400; i++)
    covers.push(cover(i, [i && random() < 0.4 ? flip(covers[Math.floor(random() * i)]!.fingerprint!.visual[0]!, Math.floor(random() * 10)) : hex(16)]));
  const expected = covers.filter((c, i) => covers.slice(0, i).some((p) => visuallyRepeated(c.fingerprint!, p.fingerprint!)));
  expect(expected.length).toBeGreaterThan(50);
  expect(new CoverRegistry(covers).repairTargets().map((c) => c.id)).toEqual(expected.map((c) => c.id));
});
test("la distancia cuenta los bits distintos en las dos mitades", () => {
  expect(visualDistance("0".repeat(16), "f".repeat(16))).toBe(64);
  expect(visualDistance("8000000000000001", "0000000000000000")).toBe(2);
  expect(visualDistance("corta", "0".repeat(16))).toBe(64);
});
test("revisar un archivo de 40.000 portadas cabe en una carga", () => {
  const many = Array.from({ length: 40_000 }, (_, i) => ({ ...cover(i, [hex(16)]), fingerprint: i % 6 ? undefined : { sha256: hex(64), visual: [hex(16)] }, status: i % 11 ? "archived" : "published" }));
  const started = performance.now();
  expect(new CoverRegistry(many).repairTargets()).toHaveLength(0);
  expect(performance.now() - started).toBeLessThan(20_000);
});
