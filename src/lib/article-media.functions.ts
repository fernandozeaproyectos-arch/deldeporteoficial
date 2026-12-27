// Subida de vídeos al cuerpo de una noticia desde el editor del panel.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAction } from "./editorial-access";

const BUCKET = "article-videos";

/** Firma de subida reanudable al bucket público article-videos (quien puede guardar noticias). */
export const articleVideoUploadGrant = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        size: z.number().int().positive().max(1_073_741_824),
        ext: z.enum(["mp4", "mov", "webm"]),
        path: z.string().max(200).optional(),
      })
      .strict()
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- contexto del middleware
    await requireAction(context as any, "save");
    const prefix = `${context.userId}/`;
    const path =
      data.path &&
      data.path.startsWith(prefix) &&
      new RegExp(`^[0-9a-f-]{36}/[0-9a-f-]{36}\\.${data.ext}$`).test(data.path)
        ? data.path
        : `${prefix}${crypto.randomUUID()}.${data.ext}`;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const signed = await supabaseAdmin.storage
      .from(BUCKET)
      .createSignedUploadUrl(path, { upsert: true });
    if (!signed.data) {
      if (/bucket/i.test(signed.error?.message ?? ""))
        throw Error(
          "Falta aplicar en Supabase la migración supabase/migrations/20261227000100_article_videos.sql",
        );
      throw Error("No se pudo preparar la subida del vídeo");
    }
    const base = process.env.SUPABASE_URL!.replace(/\/$/, "");
    return {
      signature: signed.data.token as string,
      path,
      endpoint: base + "/storage/v1/upload/resumable/sign",
      url: `${base}/storage/v1/object/public/${BUCKET}/${path}`,
    };
  });
