import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAction } from "./editorial-access";

import { settings, emailSchema, application, states, field } from "./talent";
import { getCookie, setCookie } from "@tanstack/react-start/server";
const browser = "__Host-talent";
export const challengeTalent = createServerFn({ method: "POST" })
  .validator((v: unknown) => emailSchema.parse(v))
  .handler(async ({ data }) => {
    const { issueProof } = await import("./talent-proof.server");
    let id = getCookie(browser);
    if (!id || !z.string().uuid().safeParse(id).success) {
      id = crypto.randomUUID();
      setCookie(browser, id, {
        secure: true,
        httpOnly: true,
        sameSite: "strict",
        path: "/",
        maxAge: 3600,
      });
    }
    return issueProof(data, id);
  });
async function db() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  return supabaseAdmin;
}
export const getTalentSettings = createServerFn({ method: "GET" }).handler(async () => {
  const { data, error } = await (await db())
    .from("talent_settings")
    .select("enabled,headline,placements,closes_on")
    .eq("id", 1)
    .single();
  if (error || !data) return { enabled: false, headline: "", placements: [], closes_on: null };
  return {
    ...data,
    enabled:
      data.enabled && (!data.closes_on || data.closes_on >= new Date().toISOString().slice(0, 10)),
  } as z.infer<typeof settings>;
});
export const submitTalent = createServerFn({ method: "POST" })
  .validator((v: unknown) =>
    application
      .extend({ token: z.string().max(128), counter: z.number().int().min(0).max(262143) })
      .parse(v),
  )
  .handler(async ({ data }) => {
    const { verifyProof } = await import("./talent-proof.server");
    const { website, token, counter, ...record } = data;
    const proof = verifyProof(data.email, getCookie(browser) || "", token, counter);
    if (!proof) throw new Error("Verificación caducada");
    const client = await db();
    const { data: config, error: configError } = await client
      .from("talent_settings")
      .select("enabled,closes_on")
      .eq("id", 1)
      .single();
    if (
      configError ||
      !config?.enabled ||
      (config.closes_on && config.closes_on < new Date().toISOString().slice(0, 10))
    )
      throw new Error("Convocatoria no disponible");

    const { data: accepted, error } = await client.rpc("submit_talent_application", {
      payload: { ...record, ...proof },
    });
    if (error || !accepted) throw new Error("No se pudo registrar la solicitud");
    return { ok: true };
  });
export const listTalent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "roles");
    const client = await db();
    const [a, b] = await Promise.all([
      client
        .from("talent_applications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500),
      client
        .from("talent_settings")
        .select("enabled,headline,placements,closes_on")
        .eq("id", 1)
        .single(),
    ]);
    if (a.error || b.error) throw new Error("No se pudo cargar Talento");
    return { rows: a.data, settings: settings.parse(b.data) };
  });
export const updateTalent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z.object({ id: z.string().uuid(), status: z.enum(states), notes: field(4000) }).parse(v),
  )
  .handler(async ({ context, data }) => {
    await requireAction(context, "roles");
    const { id, ...patch } = data;
    const { error } = await (await db())
      .from("talent_applications")
      .update(patch)
      .eq("id", id)
      .select("id")
      .single();
    if (error) throw new Error("No se pudo guardar");
    return { ok: true };
  });
export const saveTalentSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => settings.parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context, "roles");
    const { error } = await (await db()).from("talent_settings").update(data).eq("id", 1);
    if (error) throw new Error("No se pudo guardar");
    return { ok: true };
  });
