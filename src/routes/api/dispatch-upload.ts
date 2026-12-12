import { createFileRoute } from "@tanstack/react-router";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { inspectMovie, readRange } from "@/lib/movie-range.server";
import { currentLimits } from "@/lib/dispatch-settings.server";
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
        const owner = data.user.id,
          db = supabaseAdmin as any;
        const bucket = supabaseAdmin.storage.from("dispatch-media");
        const photo = request.headers.get("content-type") === "image/jpeg";
        if (!photo && request.headers.get("content-type") !== "application/json") return fail(415);
        const max = photo ? 5242880 : 1024;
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
        let file: Buffer,
          mime = "image/jpeg",
          id: string = crypto.randomUUID();
        if (!photo) {
          let body;
          try {
            body = JSON.parse(Buffer.concat(chunks).toString());
          } catch {
            return fail(400);
          }
          if (body?.op === "limits") {
            try {
              await requireAction(ctx, "roles");
            } catch {
              return fail(403);
            }
            const { mb, seconds } = body;
            if (!Number.isInteger(mb) || !Number.isInteger(seconds)) return fail(400);
            try {
              sizeLimits(mb, seconds);
            } catch {
              return fail(400);
            }
            const saved = await db
              .from("dispatch_limits")
              .update({ mb, seconds })
              .eq("singleton", true)
              .select("mb")
              .single();
            return saved.error ? fail(503) : Response.json({ ok: true });
          }
          const limits = await currentLimits();
          const size = body?.size;
          if (!Number.isSafeInteger(size) || size < 1 || size > limits.bytes) return fail(413);
          if (
            typeof body.id !== "string" ||
            !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(body.id)
          )
            return fail(400);
          id = body.id;
          const path = owner + "/" + id;
          if (body.op === "start") {
            const signed = await bucket.createSignedUploadUrl(path, { upsert: false });
            if (!signed.data) return fail(503);
            return Response.json(
              {
                signature: signed.data.token,
                path,
                endpoint:
                  process.env.SUPABASE_URL!.replace(/\/$/, "") +
                  "/storage/v1/upload/resumable/sign",
              },
              { headers: { "Cache-Control": "no-store" } },
            );
          }
          if (body.op !== "finish") return fail(400);
          const info = await bucket.info(path);
          if (!info.data) return fail(503);
          const meta = info.data;
          if (Number(meta.size ?? meta.metadata?.size) !== size) return fail(413);
          const signed = await bucket.createSignedUrl(path, 120);
          if (!signed.data) return fail(503);
          try {
            const signal = AbortSignal.timeout(20000);
            mime = await inspectMovie(size, limits.seconds, (a, b) =>
              readRange(signed.data.signedUrl, a, b, size, signal),
            );
          } catch (e) {
            return fail(e instanceof TypeError || e instanceof DOMException ? 503 : 415);
          }
          if (mime !== (meta.contentType ?? meta.metadata?.mimetype)) return fail(415);
        } else {
          try {
            file = Buffer.from(cleanPhoto(Buffer.concat(chunks).toString("base64")));
          } catch {
            return fail(415);
          }
          const res = await bucket.upload(owner + "/" + id, file, {
            contentType: mime,
            upsert: false,
          });
          if (res.error) return fail(503);
        }
        const row = await db.from("dispatch_files").insert({ id, owner_id: owner, mime });
        if (row.error) {
          if (row.error.code === "23505" && !photo) {
            const existing = await db
              .from("dispatch_files")
              .select("id")
              .eq("id", id)
              .eq("owner_id", owner)
              .eq("mime", mime)
              .maybeSingle();
            if (existing.data) return Response.json({ id });
          }
          if (photo) await bucket.remove([owner + "/" + id]);
          return fail(503);
        }
        return Response.json({ id });
      },
    },
  },
});
