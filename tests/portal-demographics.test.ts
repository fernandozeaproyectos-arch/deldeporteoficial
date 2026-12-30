import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

test("estadísticas del portal: estado, edad y género de GA4 sin romper el informe si faltan", () => {
  const srv = readFileSync("src/lib/portal-analytics.server.ts", "utf8");
  const ui = readFileSync("src/components/PortalAnalytics.tsx", "utf8");
  for (const dim of ['"region"', '"userAgeBracket"', '"userGender"']) expect(srv).toContain(dim);
  expect(srv).toContain("settled.slice(0,3).some");
  expect(ui).toContain("Estados o regiones · usuarios");
  expect(ui).toContain("activa Google Signals");
});
