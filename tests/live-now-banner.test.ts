import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const fn = readFileSync("src/lib/live-now.functions.ts", "utf8");
const banner = readFileSync("src/components/LiveNowBanner.tsx", "utf8");

describe("Aviso de directo en toda la web", () => {
  it("solo muestra directos publicados, aprobados, confirmados y sin vencer", () => {
    for (const f of [
      '.eq("status", "published")',
      '.not("approved_at", "is", null)',
      '.eq("bureau_stories.stream", "En vivo")',
      '.eq("bureau_stories.confirmed", true)',
      '.gt("bureau_stories.ends_at", now)',
      '.eq("visible", true)',
    ])
      expect(fn).toContain(f);
  });
  it("no expone datos internos: solo perfil, nombre, título y si hay YouTube", () => {
    expect(fn.replace(/\s+/g, " ")).toContain(
      "export type LiveNow = { bureau: string; name: string; title: string; youtube: boolean; href?: string; };",
    );
  });
  it("se oculta en el panel y se actualiza cada minuto", () => {
    expect(banner).toContain(
      "/^\\/(admin|studio|estadisticas-redes|mi-redaccion|mis-estadisticas|login|auth)/",
    );
    expect(banner).toContain("refetchInterval: 60_000");
  });
});
