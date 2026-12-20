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
  .validator((s: unknown) =>
    z.union([z.boolean(), z.string().regex(/^[a-z0-9][a-z0-9-]{1,79}$/)]).parse(s),
  )
  .handler(async ({ context, data }): Promise<Desk> => {
    const roles = await requireAction(
      context,
      typeof data === "string" ? "roles" : data ? "publish" : "submission",
    );
    const { loadBureau } = await import("./bureau.server");
    return loadBureau(
      data ? (roles.includes("admin") ? "admin" : "editor") : "mine",
      context.userId,
      typeof data === "string" ? data : undefined,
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
    if (data.op === "live-access")
      return rpc("configure_live", { handle: data.handle, permission: data.permission });
    if (data.op === "withdraw") return rpc("withdraw_dispatch", { item: data.item });
    if (data.op === "access")
      return rpc("bureau_membership", { handle: data.handle, enabled: data.enabled });
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const db = supabaseAdmin as any;
    if (data.op === "profile" || data.op === "series") {
      const { saveArtwork } = await import("./bureau-artwork.server");
      await saveArtwork(db, data);
      return "";
    }
    const r =
      data.op === "invite"
        ? await db.from("bureau_invites").insert({ bureau: data.bureau, email: data.email })
        : await db.from("bureau_invites").delete().eq("id", data.ticket);
    if (r.error)
      throw Error(
        "No se pudo guardar. Comprueba si ya hay una invitación o un identificador en uso.",
      );
    return "";
  });

import { sourceKey } from "./creator";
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
        title: z.string().trim().max(220),
        description: z.string().trim().max(500),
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
        liveSource: z.enum(["tt", "tt-team", "yt", "yt-team"]).optional(),
        simulcast: z.string().max(500).optional(),
        teamMirror: z.boolean().optional(),
        mode: z.enum(["publish", "draft", "review", "direct", "schedule"]),
        delegated: z.boolean().optional(),
        authorized: z.boolean().optional(),
        requestId: z.string().uuid().optional(),
        scheduledAt: z.string().datetime().optional(),
        gallery: z.array(z.string().uuid()).max(11).optional(),
      })
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    let failure = "";
    try {
      if (data.delegated) {
        await requireAction(context, "roles");
        if (
          !data.authorized ||
          !data.requestId ||
          !["draft", "schedule", "publish"].includes(data.mode)
        )
          throw Error("Confirma la autoría o la autorización del material.");
        if (
          data.mode === "schedule" &&
          (!data.scheduledAt || Date.parse(data.scheduledAt) <= Date.now())
        )
          throw Error("Elige una fecha futura.");
      } else if (data.mode === "schedule" || data.gallery) throw Error("Forbidden");
      const link = data.url ? social(data.url) : null;
      if (data.url && !link) throw Error("Enlace no compatible");
      if (data.mode === "direct") await requireAction(context, "submission");
      if (data.mode === "publish") await requireAction(context, "publish");
      if (link && data.kind === "Vídeo" && data.mode !== "publish") {
        const roles = await context.supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", context.userId);
        if (roles.error) throw Error("No se pudo verificar tu sesión.");
        if (roles.data.some((r) => String(r.role) === "contributor")) {
          await requireAction(context, "submission");
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const key = sourceKey(link.url);
          if (!key) throw Error("Usa En vivo para una transmisión.");
          const suffix = key.split("/").pop();
          const { data: prior, error } = await (supabaseAdmin as any)
            .from("articles")
            .select("id,video_url,bureau_stories(kind)")
            .eq("author_id", context.userId)
            .eq("content_origin", "correspondent")
            .like("video_url", "%" + (suffix || link.url));
          if (error) throw Error("No se pudo comprobar el enlace. Inténtalo de nuevo.");
          if (
            prior.some(
              (x: any) =>
                x.id !== data.item &&
                x.bureau_stories?.kind !== "Directo" &&
                sourceKey(x.video_url) === key,
            )
          )
            throw Error("Ya tienes esta publicación en Mi redacción.");
        }
      }
      if (data.kind === "Directo" && (data.mode === "direct" || data.delegated)) {
        const yt = data.simulcast ? social(data.simulcast) : link?.name === "YouTube" ? link : null;
        if (data.simulcast && (!yt || yt.name !== "YouTube" || yt.vertical))
          throw Error("Revisa el enlace simultáneo de YouTube.");
        if (yt) {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          try {
            const res = await fetch(
              "https://www.youtube.com/oembed?format=json&url=" + encodeURIComponent(yt.url),
              { redirect: "error", signal: AbortSignal.timeout(6000) },
            );
            if (!res.ok) throw Error();
            const owner = new URL((await res.json()).author_url);
            if (
              owner.protocol !== "https:" ||
              !["youtube.com", "www.youtube.com"].includes(owner.hostname)
            )
              throw Error();
            const channel = "https://www.youtube.com" + owner.pathname.replace(/\/$/, "");
            const { error } = await (supabaseAdmin as any)
              .from("live_channels")
              .upsert({ video: yt.url, channel, checked: new Date().toISOString() });
            if (error) throw Error();
          } catch {
            throw Error(
              "No se pudo verificar el canal de YouTube. Comprueba la visibilidad o usa solo TikTok LIVE.",
            );
          }
          if (data.simulcast) data.simulcast = yt.url;
        }
      }
      const r = await (context.supabase as any).rpc("quick_dispatch", {
        payload: { ...data, url: link?.url || "" },
      });
      if (r.error?.message === "Duplicate link")
        throw Error("Ese enlace ya está registrado para este corresponsal.");
      if (r.error && data.kind === "Directo") {
        failure = r.error.message;
        throw Error("Comprueba el canal autorizado y si hay una cobertura activa o suspendida.");
      }
      if (r.error) throw Error("Revisa los datos y permisos o actualiza la versión del borrador.");
      if (data.kind === "Vídeo" && (link?.name === "YouTube" || link?.name === "TikTok") && r.data) {
        // A missing remote image must not roll back a successful publication.
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { storeCorrespondentThumbnail } = await import("./correspondent-thumbnail.server");
          await storeCorrespondentThumbnail(supabaseAdmin, r.data as string);
        } catch {
          console.warn("[correspondents] Thumbnail deferred; the video was saved.");
        }
      }
      return r.data as string;
    } catch (err) {
      if (data.kind === "Directo" && context.userId) {
        try {
          const { recordFailure } = await import("./live-failure.server");
          await recordFailure(
            context.userId,
            "Activar",
            failure || (err instanceof Error ? err.message : ""),
          );
        } catch {
          console.error("[live] registro no disponible");
        }
      }
      throw err;
    }
  });
export const changeLive = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) =>
    z
      .object({
        item: z.string().uuid(),
        state: z.enum([...streamStates, "Ampliar"]),
        verified: z.boolean(),
      })
      .parse(v),
  )
  .handler(async ({ context, data }) => {
    let failure = "";
    try {
      if (!["Finalizada", "Ampliar"].includes(data.state)) await requireAction(context, "publish");
      const r = await (context.supabase as any).rpc("set_dispatch_stream", data);
      if (r.error) failure = r.error.message;
      if (r.error) throw Error("Comprueba la hora y el vencimiento de la transmisión.");
      return true;
    } catch (err) {
      if (context.userId) {
        try {
          const { recordFailure } = await import("./live-failure.server");
          await recordFailure(
            context.userId,
            data.state,
            failure || (err instanceof Error ? err.message : ""),
          );
        } catch {
          console.error("[live] registro no disponible");
        }
      }
      throw err;
    }
  });

// Public oEmbed metadata only. Personal imports never access the newsroom's social credentials.
export const importDetails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.string().max(500).parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context, "socialImport");
    const source = social(data);
    if (!source || !["TikTok", "YouTube"].includes(source.name)) return null;
    const endpoint =
      source.name === "YouTube"
        ? "https://www.youtube.com/oembed"
        : "https://www.tiktok.com/oembed";
    try {
      const res = await fetch(endpoint + "?format=json&url=" + encodeURIComponent(source.url), {
        signal: AbortSignal.timeout(4500),
        redirect: "error",
      });
      if (!res.ok) return null;
      const meta = (await res.json()) as Record<string, unknown>;
      const title = typeof meta.title === "string" ? meta.title.trim().slice(0, 220) : "";
      const author =
        typeof meta.author_name === "string" ? meta.author_name.trim().slice(0, 100) : "";
      const thumbnail =
        typeof meta.thumbnail_url === "string" &&
        /^https:\/\/(i\.ytimg\.com|[a-z0-9.-]+\.tiktokcdn\.com)\//i.test(meta.thumbnail_url)
          ? meta.thumbnail_url
          : "";
      return { title, author, thumbnail };
    } catch {
      return null;
    }
  });

export const resolveTikTok = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.string().max(2048).parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context, "socialImport");
    const { expandTikTok } = await import("./tiktok-link");
    return expandTikTok(data);
  });

// Administrative recovery of already published videos; no public write endpoint.
export const recoverThumbnails = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "roles");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { recoverCorrespondentThumbnails } = await import("./correspondent-thumbnail.server");
    return recoverCorrespondentThumbnails(supabaseAdmin);
  });
