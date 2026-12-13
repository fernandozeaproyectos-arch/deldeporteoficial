// bun tests/talent-handlers.local.ts — separate process so module doubles never affect other suites.
import { mock } from "bun:test";
import assert from "node:assert/strict";
import { solveProof } from "../src/lib/talent";
process.env.SUPABASE_SERVICE_ROLE_KEY = crypto.randomUUID();
let cookie = "",
  calls = 0,
  received;
const config = {
  enabled: true,
  headline: "Programa local",
  placements: ["footer"],
  closes_on: null,
};
const db = {
  from: (table) => {
    calls++;
    const q = {
      update: () => q,
      eq: () => q,
      select: () => q,
      order: () => q,
      limit: () => ({ data: [] }),
      single: () => ({ data: table === "talent_settings" ? config : { id: "test" } }),
    };
    return q;
  },
  rpc: (name, args) => {
    assert.equal(name, "submit_talent_application");
    received = args.payload;
    return { data: true };
  },
};
mock.module("@tanstack/react-start", () => ({
  createServerFn() {
    let validate = (v) => v;
    const chain = {
      middleware: () => chain,
      validator: (fn) => {
        validate = fn;
        return chain;
      },
      handler:
        (fn) =>
        async ({ context, data }) =>
          fn({ context, data: validate(data) }),
    };
    return chain;
  },
}));
mock.module("@tanstack/react-start/server", () => ({
  getCookie: () => cookie,
  setCookie: (k, v, o) => {
    assert(o.secure && o.httpOnly && o.sameSite === "strict");
    cookie = v;
  },
}));
mock.module("../src/integrations/supabase/auth-middleware", () => ({ requireSupabaseAuth: {} }));
mock.module("../src/integrations/supabase/client.server", () => ({ supabaseAdmin: db }));
const f = await import("../src/lib/talent.functions");
const evaluation = { id: crypto.randomUUID(), status: "seleccionado", notes: "" };
for (const role of ["", "anon", "contributor", "editor", "fotografo", "redactor", "admin"]) {
  const q = { from: () => q, select: () => q, eq: () => ({ data: [{ role }] }) };
  const context = { userId: role || null, supabase: q };
  for (const [fn, data] of [
    [f.listTalent, undefined],
    [f.saveTalentSettings, config],
    [f.updateTalent, evaluation],
  ]) {
    if (role === "admin") await fn({ data, context });
    else {
      await assert.rejects(fn({ data, context }), /Forbidden/);
      assert.equal(calls, 0);
    }
  }
}
const email = "test@example.org";
const token = await f.challengeTalent({ data: email });
const data = {
  email,
  name: "Prueba",
  phone: "",
  country: "España",
  city: "Madrid",
  university: "",
  career: "",
  academic: "",
  area: "Periodismo",
  sports: "",
  availability: "",
  modality: "Remota",
  portfolio: "",
  motivation: "Prueba del recorrido de la candidatura",
  origin: "footer",
  consent: true,
  website: "",
  token,
  counter: await solveProof(token),
};
await f.submitTalent({ data });
assert(
  received.proof && received.client_hash && !("token" in received) && !("website" in received),
);
await assert.rejects(f.submitTalent({ data: { ...data, email: "other@example.org" } }));
console.log("PASS server handlers, access matrix, challenge and submission");
