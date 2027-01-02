import { expect, test } from "bun:test";
import { withStudioCredit } from "../src/lib/social/core";

test("carga masiva: los reels mencionan a @elkelbys y lo invitan como colaborador", () => {
  const r = withStudioCredit("reel", "Valverde sale de Valdebebas", { shareToFeed: true } as { collaborators?: string[]; shareToFeed?: boolean });
  expect(r.caption).toContain("@elkelbys");
  expect(r.options.collaborators).toEqual(["elkelbys"]);
  expect(r.options.shareToFeed).toBe(true);
});

test("sin duplicar la mención ni el colaborador, y respetando otros colaboradores", () => {
  const r = withStudioCredit("reel", "Hola @ElKelbys", { collaborators: ["@elkelbys", "otro"] });
  expect(r.caption.match(/@elkelbys/gi)?.length).toBe(1);
  expect(r.options.collaborators).toEqual(["elkelbys", "otro"]);
});

test("historias y TikTok no cambian", () => {
  expect(withStudioCredit("story", "", {}).options.collaborators).toBeUndefined();
  expect(withStudioCredit("tiktok_video", "texto", {}).caption).toBe("texto");
});
