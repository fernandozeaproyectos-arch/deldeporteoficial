import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { actions, type Directory, type Desk } from "./bureau";
import { requireAction } from "./editorial-access";
import { articleVideo } from "./article-video";
import { z } from "zod";

export const directory = createServerFn({ method: "GET" }).handler(async (): Promise<Directory> => {
  const { loadBureau } = await import("./bureau.server");
  return loadBureau("public") as Promise<Directory>;
});
export const desk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((s: unknown) => z.boolean().parse(s))
  .handler(async ({ context, data }): Promise<Desk> => {
    const roles = await requireAction(context, data ? "publish" : "submission");
    const { loadBureau } = await import("./bureau.server");
    return loadBureau(
      data ? (roles.includes("admin") ? "admin" : "editor") : "mine",
      context.userId,
    ) as Promise<Desk>;
  });
export const act = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((s: unknown) => actions.parse(s))
  .handler(async ({ context, data }) => {
    const rpc = async (name: string, args: object): Promise<string> => {
      const r = await (context.supabase as any).rpc(name, args);
      if (r.error) throw Error("No se pudo completar. Comprueba permisos, versión y campos.");
      return r.data || "";
    };
    if (data.op === "join") return rpc("join_bureau", { ticket: data.ticket });
    if (data.op === "write") {
      await requireAction(context, "submission");
      const { op, ...args } = data;
      return rpc("write_dispatch", {
        ...args,
        video: data.video ? articleVideo(data.video)?.url : null,
      });
    }
    if (data.op === "review") {
      await requireAction(context, "publish");
      const { op, ...args } = data;
      return rpc("review_dispatch", args);
    }
    await requireAction(context, "roles");
    if (data.op === "access")
      return rpc("bureau_membership", { handle: data.handle, enabled: data.enabled });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    const r =
      data.op === "invite"
        ? await db.from("bureau_invites").insert({ bureau: data.bureau, email: data.email })
        : data.op === "cancel"
          ? await db.from("bureau_invites").delete().eq("id", data.ticket)
          : await db
              .from(data.op === "profile" ? "bureaus" : "bureau_series")
              .upsert(data.value, { onConflict: "slug" });
    if (r.error)
      throw Error(
        "No se pudo guardar. Comprueba si ya hay una invitación o un identificador en uso.",
      );
    return "";
  });

import { streamStates, social } from "./dispatch-media";
export const quick = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        item: z.string().uuid().nullable(),
        version: z.string().nullable(),
        bureau: z.string().min(1),
        project: z.string(),
        topic: z.string().max(120),
        title: z.string().trim().min(3).max(220),
        description: z.string().trim().min(1).max(500),
        kind: z.enum(["Vídeo", "Fotografía", "Artículo", "Directo"]),
        category: z.string(),
        body: z.string().max(100000),
        recorded: z.string().nullable(),
        asset: z.string().uuid().nullable(),
        poster: z.string().uuid().nullable(),
        url: z.string().max(500),
        stream: z.enum(streamStates).nullable(),
        begins: z.string().nullable(),
        ends: z.string().nullable(),
        confirmed: z.boolean(),
        mode: z.enum(["publish", "draft", "review"]),
      })
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    const link = data.url ? social(data.url) : null;
    if (data.url && !link) throw Error("Enlace no compatible");
    if (data.mode === "publish") await requireAction(context, "publish");
    const r = await (context.supabase as any).rpc("quick_dispatch", {
      payload: { ...data, url: link?.url || "" },
    });
    if (r.error) throw Error("Revisa los datos y permisos o actualiza la versión del borrador.");
    return r.data as string;
  });
export const changeLive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({ item: z.string().uuid(), state: z.enum(streamStates), verified: z.boolean() })
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    await requireAction(context, "publish");
    const r = await (context.supabase as any).rpc("set_dispatch_stream", data);
    if (r.error) throw Error("Comprueba la hora y el vencimiento de la transmisión.");
    return true;
  });
