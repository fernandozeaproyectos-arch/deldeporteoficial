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

test("acceso directo a Google Analytics desde el panel", async () => {
  const { gaReportUrl } = await import("../src/lib/ga-links");
  expect(gaReportUrl("123456789", "realtime/overview")).toBe("https://analytics.google.com/analytics/web/#/p123456789/realtime/overview");
  expect(gaReportUrl("", "realtime/overview")).toBe("https://analytics.google.com/analytics/web/");
  expect(gaReportUrl("p1;evil", "x")).toBe("https://analytics.google.com/analytics/web/");
  const nav = readFileSync("src/routes/_authenticated/admin.tsx", "utf8");
  expect(nav).toContain('modulo="portal" icon={<Activity className="h-4 w-4" />}>Google Analytics');
});
