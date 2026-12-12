import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { checkMovie } from "@/lib/dispatch-check.server";
import { cleanPhoto } from "@/lib/private-photo.server";
import { sizeLimits } from "@/lib/dispatch-media";
import { requireAction } from "@/lib/editorial-access";
export const Route = createFileRoute("/api/dispatch-upload")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const fail = (status: number) => new Response(null, { status });
        const authorization = request.headers.get("authorization");
        if (!authorization?.startsWith("Bearer ")) return fail(401);
        const user = createClient(
          process.env.SUPABASE_URL!,
          process.env.SUPABASE_PUBLISHABLE_KEY!,
          {
            global: { headers: { Authorization: authorization } },
            auth: { persistSession: false, autoRefreshToken: false },
          },
        );
        const { data } = await user.auth.getUser(authorization.slice(7));
        if (!data.user) return fail(401);
        const ctx = { supabase: user, userId: data.user.id };
        try {
          await requireAction(ctx, "submission");
        } catch {
          try {
            await requireAction(ctx, "publish");
          } catch {
            return fail(403);
          }
        }
        const limits = sizeLimits(
          Number(process.env.DISPATCH_MIB),
          Number(process.env.DISPATCH_SECONDS),
        );
        const photo = request.headers.get("content-type") === "image/jpeg";
        const max = photo ? 5242880 : limits.bytes;
        if (!request.body || Number(request.headers.get("content-length")) > max) return fail(413);
        const reader = request.body.getReader(),
          chunks: Uint8Array[] = [];
        let bytes = 0;
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          bytes += value.length;
          if (bytes > max) {
            await reader.cancel();
            return fail(413);
          }
          chunks.push(value);
        }
        let file = Buffer.concat(chunks),
          mime: string;
        try {
          if (photo) {
            file = Buffer.from(cleanPhoto(file.toString("base64")));
            mime = "image/jpeg";
          } else mime = checkMovie(file, limits.seconds);
        } catch {
          return fail(415);
        }
        const id = crypto.randomUUID(),
          path = data.user.id + "/" + id;
        const bucket = supabaseAdmin.storage.from("dispatch-media");
        const res = await bucket.upload(path, file, { contentType: mime, upsert: false });
        if (res.error) return fail(503);
        const row = await (supabaseAdmin as any)
          .from("dispatch_files")
          .insert({ id, owner_id: data.user.id, mime });
        if (row.error) {
          await bucket.remove([path]);
          return fail(503);
        }
        return Response.json({ id });
      },
    },
  },
});
