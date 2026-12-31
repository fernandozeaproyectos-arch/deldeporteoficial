import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";

const fns = readFileSync("src/lib/social-studio.functions.ts", "utf8");
const body = (name: string) => fns.slice(fns.indexOf(`export const ${name} =`), fns.indexOf("export const", fns.indexOf(`export const ${name} =`) + 10) >>> 0 || undefined);

describe("Acceso: cada corresponsal solo ve y programa lo suyo", () => {
  it("las estadísticas de un no administrador usan siempre su propio perfil", () => {
    const b = body("socialAnalytics");
    expect(b).toContain('if (roles.includes("admin")) bureau = data.bureau ?? null;');
    expect(b).toContain("const own = await ownBureau(context.userId!);");
    expect(b).toContain("bureau = own.slug;");
    // El corresponsal no ve el total interno de la cuenta.
    expect(b).toContain("account: null");
  });
  it("el perfil propio se resuelve por la cuenta, no por un parámetro", () => {
    expect(fns).toMatch(/async function ownBureau\(userId: string\)[\s\S]{0,200}\.eq\("account", userId\)/);
  });
  it("el Studio fuerza el perfil del corresponsal y sus propios archivos", () => {
    const b = body("studioSchedule");
    expect(b).toContain("bureau: a.full ? data.bureau : a.bureau,");
    expect(b).toContain('it.media.path.startsWith(context.userId + "/")');
    expect(b).toContain("batchBureau(data.batchId)) !== a.bureau");
  });
  it("las acciones del Studio comprueban la propiedad; el corresponsal publica ya solo lo suyo", () => {
    const b = body("studioAction");
    expect(b).not.toContain('if (data.action === "now") throw Error');
    expect(b).toMatch(/data\.action === "now"\) &&\s*!\(await s\.groupsBelong\(\[data\.groupId\], a\.bureau\)\)/);
    expect(b).toContain("groupsBelong(data.groupIds, a.bureau)");
  });
  it("fijar la fecha base es solo de administración", () => {
    expect(body("saveSocialBaseline")).toContain('requireAction(context as any, "correspondentStats")');
  });
  it("vincular publicaciones solo acepta las que existen de verdad en la cuenta", () => {
    expect(body("socialClaim")).toContain("real.has(i.id)");
  });
});
