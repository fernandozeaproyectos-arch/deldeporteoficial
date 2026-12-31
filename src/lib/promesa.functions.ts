// Funciones de servidor de la promesa de Kelbys: lectura pública, apuesta y gestión desde el admin.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAction } from "./editorial-access";

export const getPromesa = createServerFn({ method: "GET" }).handler(async () => {
  const { promesaState } = await import("./promesa.server");
  return promesaState();
});

/** Una apuesta por navegador (id aleatorio guardado en el propio navegador). Se puede cambiar. */
export const votePromesa = createServerFn({ method: "POST" })
  .validator((d: unknown) =>
    z.object({ voter: z.string().regex(/^[a-z0-9-]{16,80}$/), pick: z.string().regex(/^(\d{1,12}|later)$/) }).parse(d),
  )
  .handler(async ({ data }) => {
    const { promesaState } = await import("./promesa.server");
    const before = await promesaState();
    if (before.done) throw new Error("La promesa ya se cumplió");
    if (!before.votes.some((v) => v.pick === data.pick)) throw new Error("Ese partido ya no se puede apostar");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tabla sin tipos generados
    const { error } = await (supabaseAdmin as any)
      .from("cr7_votes")
      .upsert({ voter: data.voter, pick: data.pick, month: null, created_at: new Date().toISOString() }, { onConflict: "voter" });
    if (error) throw new Error("No se pudo guardar tu apuesta");
    const s = await promesaState();
    return { votes: s.votes, totalVotes: s.totalVotes };
  });

async function adminDb(context: { supabase: unknown; userId: string | null | undefined }) {
  await requireAction(context as never, "cms");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tablas sin tipos generados
  return supabaseAdmin as any;
}
const fail = (error: { message: string } | null) => {
  if (error) throw new Error(error.message);
};

export const adminPromesa = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await adminDb(context);
    const { promesaState } = await import("./promesa.server");
    return promesaState({ admin: true });
  });

export const savePromesaSettings = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z
      .object({
        goal: z.number().int().min(1).max(5000),
        base_count: z.number().int().min(0).max(5000),
        promise_date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        auto_sync: z.boolean(),
        auto_instagram: z.boolean(),
        final_video_url: z.string().url().max(500).nullable(),
        hero_image_url: z.string().url().max(800).nullable(),
        hero_credit: z.string().max(200).nullable(),
        highlight_video_url: z.string().url().max(500).nullable(),
      })
      .strict()
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const db = await adminDb(context);
    fail((await db.from("cr7_promise").update({ ...data, updated_at: new Date().toISOString() }).eq("id", 1)).error);
    return { ok: true };
  });

const goalInput = z
  .object({
    scored_at: z.string().datetime({ offset: true }),
    minute: z.number().int().min(0).max(130).nullable(),
    team: z.string().min(1).max(60),
    opponent: z.string().max(80).nullable(),
    competition: z.string().max(80).nullable(),
    penalty: z.boolean(),
  })
  .strict();

export const addPromesaGoal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => goalInput.parse(d))
  .handler(async ({ context, data }) => {
    const db = await adminDb(context);
    // Un gol añadido a mano no se publica solo en Instagram (ya se marca como publicado).
    fail((await db.from("cr7_goals").insert({ ...data, source: "manual", ig_posted_at: new Date().toISOString() })).error);
    return { ok: true };
  });

/** Ocultar (no cuenta) o volver a mostrar un gol; borrar solo los añadidos a mano. */
export const changePromesaGoal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z.object({ id: z.string().uuid(), action: z.enum(["hide", "show", "delete"]) }).strict().parse(d),
  )
  .handler(async ({ context, data }) => {
    const db = await adminDb(context);
    if (data.action === "delete")
      fail((await db.from("cr7_goals").delete().eq("id", data.id).eq("source", "manual")).error);
    else fail((await db.from("cr7_goals").update({ hidden: data.action === "hide" }).eq("id", data.id)).error);
    return { ok: true };
  });

export const addHairPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) =>
    z
      .object({
        taken_on: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        image_url: z.string().url().max(800),
        caption: z.string().max(200).nullable(),
      })
      .strict()
      .parse(d),
  )
  .handler(async ({ context, data }) => {
    const db = await adminDb(context);
    fail((await db.from("cr7_hair_photos").insert(data)).error);
    return { ok: true };
  });

export const deleteHairPhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d: unknown) => z.string().uuid().parse(d))
  .handler(async ({ context, data }) => {
    const db = await adminDb(context);
    fail((await db.from("cr7_hair_photos").delete().eq("id", data)).error);
    return { ok: true };
  });

/** Botón «Comprobar ahora»: agenda y goles sin esperar los intervalos. */
export const syncPromesaNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await adminDb(context);
    const { syncPromesa } = await import("./promesa.server");
    return syncPromesa(true);
  });
