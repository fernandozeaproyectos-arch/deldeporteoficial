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
