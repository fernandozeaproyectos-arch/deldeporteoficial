import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAction } from "./editorial-access";
import { z } from "zod";

export const assignedMaterial = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.string().uuid().parse(input))
  .handler(async ({ context, data }) => {
    await requireAction(context, "photoAssignments");
    // A second staff role must not expand this particular projection.
    const grant = await context.supabase.from("article_photo_access").select("article_id")
      .eq("photographer_id", context.userId).eq("article_id", data).maybeSingle();
    if (!grant.data) throw new Error("Forbidden");
    const row = await context.supabase.from("articles").select("id,title,excerpt,status").eq("id", data).single();
    if (!row.data) throw new Error("Forbidden");
    return row.data;
  });

export const uploadPrivatePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.object({
    articleId: z.string().uuid().nullable(), base64: z.string().min(8).max(6990508),
  }).strict().parse(input))
  .handler(async ({ context, data }) => {
    const roles = await requireAction(context, "privatePhoto");
    if (!data.articleId && !roles.includes("fotografo")) throw new Error("Falta el borrador");
    if (data.articleId) {
      // Reject invalid attempts before decoding or allocating storage. The SQL
      // function rechecks ownership, assignment and state under a row lock.
      const draft = await context.supabase.from("articles").select("id")
        .eq("id", data.articleId).eq("status", "draft").maybeSingle();
      if (!draft.data) throw new Error("Forbidden");
      if (roles.includes("fotografo")) {
        const grant = await context.supabase.from("article_photo_access").select("article_id")
          .eq("article_id", data.articleId).eq("photographer_id", context.userId).maybeSingle();
        if (!grant.data) throw new Error("Forbidden");
      }
    }
    const { savePrivatePhoto } = await import("./private-photo.server");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    return savePrivatePhoto(context.supabase, supabaseAdmin, context.userId, data.articleId, data.base64);
  });

export const removePrivatePhoto = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => z.string().uuid().parse(input))
  .handler(async ({ context, data }) => {
    await requireAction(context, "privatePhoto");
    const { error } = await context.supabase.rpc("change_editorial_photo", {
      p_photo: data, p_article: null as unknown as string, p_remove: true,
    });
    if (error) throw new Error("Forbidden");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const result = await supabaseAdmin.storage.from("editorial-private").remove([context.userId + "/" + data + ".jpg"]);
    if (result.error) throw new Error("Foto desvinculada, eliminación física pendiente");
    return { ok: true };
  });
