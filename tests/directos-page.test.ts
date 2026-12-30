import { expect, test } from "bun:test";
import { readFileSync } from "node:fs";

test("página pública Directos: enlace en el menú y solo datos públicos", () => {
  const srv = readFileSync("src/lib/restream.server.ts", "utf8");
  const header = readFileSync("src/components/SiteHeader.tsx", "utf8");
  const fn = srv.slice(srv.indexOf("export async function liveDirectory"), srv.indexOf("/** Servidor de entrada de Restream"));
  expect(fn).toContain('.eq("visible", true)');
  expect(fn).not.toMatch(/streamKey|webchat|access_token|account/);
  expect(header).toContain('{ to: "/directos", label: tr("DIRECTOS")');
});
