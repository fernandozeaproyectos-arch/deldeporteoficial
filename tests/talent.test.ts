import { test, expect } from "bun:test";
import { settings, application, csvCell, solveProof, places } from "../src/lib/talent";
import { issueProof, verifyProof } from "../src/lib/talent-proof.server";
import { requireAction } from "../src/lib/editorial-access";
import { readFileSync } from "node:fs";
test("solo administración puede acceder a candidaturas, exportación y configuración", async () => {
  const code = readFileSync("src/lib/talent.functions.ts", "utf8");
  for (const name of ["listTalent", "updateTalent", "saveTalentSettings"]) {
    const block = code.split("export const " + name + " =")[1].split("export const")[0];
    expect(block).toContain(".middleware([requireSupabaseAuth])");
    expect(block).toContain('await requireAction(context, "roles")');
  }
  for (const role of ["", "anon", "editor", "redactor", "fotografo", "contributor", "admin"]) {
    const query = { from: () => query, select: () => query, eq: () => ({ data: [{ role }] }) };
    const action = requireAction({ userId: role || null, supabase: query }, "roles");
    if (role === "admin") expect(await action).toEqual(["admin"]);
    else await expect(action).rejects.toThrow("Forbidden");
  }
});
test("campos, consentimiento, portafolio, correo y trampa", () => {
  const valid = {
    name: "Prueba local",
    email: "A@example.org",
    phone: "",
    country: "España",
    city: "Madrid",
    university: "",
    career: "",
    academic: "",
    sports: "",
    availability: "",
    portfolio: "https://example.org",
    area: "Periodismo",
    modality: "Remota",
    motivation: "Prueba del formulario de talento",
    origin: "directo",
    consent: true,
    website: "",
  };
  expect(application.parse(valid).email).toBe("a@example.org");
  for (const bad of [
    { website: "spam" },
    { email: "abc" },
    { consent: false },
    { status: "seleccionado" },
    { motivation: " " },
    { area: "x" },
    { portfolio: "https://user@example.org" },
    { portfolio: "http://example.org" },
    { portfolio: "https://" },
  ])
    expect(application.safeParse({ ...valid, ...bad }).success).toBe(false);
});
test("ubicaciones y fechas", () => {
  const valid = {
    enabled: true,
    headline: "Programa",
    placements: places,
    closes_on: "2028-02-29",
  };
  for (const p of places)
    expect(settings.parse({ ...valid, placements: [p] }).placements).toEqual([p]);
  for (const bad of [
    { placements: ["directo"] },
    { placements: ["footer", "footer"] },
    { closes_on: "2027-02-29" },
  ])
    expect(settings.safeParse({ ...valid, ...bad }).success).toBe(false);
});
test("CSV neutraliza fórmulas y escapa comillas", () => {
  for (const value of ["=1", "\r\n+1", " -1", "\u200B@formula", "＝2"])
    expect(csvCell(value).startsWith("\"'")).toBe(true);
  expect(csvCell('a",b')).toBe('"a"",b"');
});
test("prueba ligada al correo y cookie, con caducidad", async () => {
  const old = process.env.SUPABASE_SERVICE_ROLE_KEY;
  process.env.SUPABASE_SERVICE_ROLE_KEY = crypto.randomUUID();
  try {
    const token = issueProof("a", "session"),
      n = await solveProof(token);
    expect(verifyProof("a", "session", token, n)).toBeTruthy();
    expect(verifyProof("b", "session", token, n)).toBeNull();
    expect(verifyProof("a", "other", token, n)).toBeNull();
    expect(verifyProof("a", "session", token + "0", n)).toBeNull();
    const real = Date.now;
    try {
      Date.now = () => real() + 600001;
      expect(verifyProof("a", "session", token, n)).toBeNull();
    } finally {
      Date.now = real;
    }
  } finally {
    if (old === undefined) delete process.env.SUPABASE_SERVICE_ROLE_KEY;
    else process.env.SUPABASE_SERVICE_ROLE_KEY = old;
  }
});
