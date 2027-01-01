import { expect, test } from "bun:test";
import { THEME_SCRIPT } from "../src/lib/theme";

const run = (saved: string | null | Error, deviceDark: boolean) => {
  let dark = false;
  new Function("localStorage", "matchMedia", "document", THEME_SCRIPT)(
    { getItem: () => { if (saved instanceof Error) throw saved; return saved; } },
    () => ({ matches: deviceDark }),
    { documentElement: { classList: { toggle: (_: string, on: boolean) => { dark = on; } } } },
  );
  return dark;
};
test("the first paint uses the saved theme; a first visit starts dark; «Sistema» follows the device", () => {
  for (const device of [true, false]) {
    expect(run("dark", device)).toBe(true);
    expect(run("light", device)).toBe(false);
    expect(run("system", device)).toBe(device);
    for (const other of [null, "???", new Error("blocked")]) expect(run(other, device)).toBe(true);
  }
});
