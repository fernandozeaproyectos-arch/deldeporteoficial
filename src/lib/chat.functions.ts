import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { moderateMessage, RATE_LIMIT } from "@/lib/chat-moderation";

const COLOR_PALETTE = [
  "#1a8a3d", "#c8102e", "#1e3a8a", "#f59e0b", "#7c3aed",
  "#0ea5e9", "#e35305", "#16a34a", "#db2777", "#0f766e",
];

function colorFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return COLOR_PALETTE[Math.abs(h) % COLOR_PALETTE.length]!;
}

const MESSAGE_FIELDS =
  "id, author_type, author_name, author_color, team, content, media, created_at, user_id, is_staff, pinned";

async function assertModerator(context: any) {
  const { data } = await context.supabase
    .from("user_roles")
    .select("role")
    .eq("user_id", context.userId);
  const roles = (data ?? []).map((r: any) => r.role as string);
  if (!roles.includes("admin") && !roles.includes("editor")) throw new Error("Forbidden");
  return roles;
}

export const getRecentChatMessages = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("chat_messages" as never)
    .select(MESSAGE_FIELDS)
    .is("deleted_at", null)
    .order("created_at", { ascending: false })
    .limit(80);
  if (error) {
    console.error("getRecentChatMessages", error);
    return { messages: [] as any[], pinned: null as any };
  }
  const messages = ((data as any[]) ?? []).reverse();
  const pinned = messages.filter((m) => m.pinned).slice(-1)[0] ?? null;
  return { messages, pinned };
});

/** Tema del momento derivado de eventos deportivos reales en curso. */
export const getLiveChatTopic = createServerFn({ method: "GET" }).handler(async () => {
  const { getLiveSnapshot } = await import("@/lib/live-events.server");
  const snap = await getLiveSnapshot();
  return {
    topic: snap.topic,
    live: snap.live.map((e) => ({ id: e.id, title: e.title, leagueName: e.leagueName, detail: e.detail })),
    next: snap.next ? { title: snap.next.title, leagueName: snap.next.leagueName, date: snap.next.date } : null,
  };
});

/** "Fan del mes": participantes más activos de los últimos 30 días. */
export const getChatLeaderboard = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin.rpc("chat_leaderboard" as never, {
    _days: 30,
    _limit: 5,
  } as never);
  if (error) {
    console.error("getChatLeaderboard", error);
    return { top: [] as any[] };
  }
  return { top: (data as any[]) ?? [] };
});

export const getMyChatStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("chat_bans")
      .select("reason, banned_until")
      .eq("user_id", context.userId)
      .maybeSingle();
    const ban = data as any;
    const active = !!ban && (!ban.banned_until || new Date(ban.banned_until) > new Date());
    return { banned: active, reason: ban?.reason ?? null, until: ban?.banned_until ?? null };
  });

export const postChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: {
    content?: string;
    alias?: string;
    team?: string;
    media?: {
      type: "sticker" | "gif";
      sticker_id?: string;
      url?: string;
      preview?: string;
      width?: number;
      height?: number;
      title?: string;
    } | null;
  }) => {
    const content = String(d.content ?? "").trim().slice(0, 500);
    let media = d.media ?? null;
    if (media) {
      if (media.type !== "sticker" && media.type !== "gif") throw new Error("Bad media type");
      if (media.type === "sticker") {
        const sid = String(media.sticker_id ?? "").slice(0, 16);
        if (!sid) throw new Error("Missing sticker id");
        media = { type: "sticker", sticker_id: sid };
      } else {
        const url = String(media.url ?? "");
        if (!/^https:\/\/(media\d?\.giphy\.com|i\.giphy\.com|media\.tenor\.com|c\.tenor\.com)\//.test(url)) {
          throw new Error("Invalid GIF URL");
        }
        media = {
          type: "gif",
          url: url.slice(0, 500),
          preview: media.preview ? String(media.preview).slice(0, 500) : undefined,
          width: Number(media.width) || undefined,
          height: Number(media.height) || undefined,
          title: media.title ? String(media.title).slice(0, 120) : undefined,
        };
      }
    }
    if (!content && !media) throw new Error("Empty");
    if (content) {
      const verdict = moderateMessage(content);
      if (!verdict.ok) throw new Error(verdict.reason ?? "Mensaje no permitido");
    }
    return {
      content,
      media,
      alias: d.alias?.toString().slice(0, 32) || undefined,
      team: d.team?.toString().slice(0, 32) || undefined,
    };
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context as any;

    // Anti-flood: máximo N mensajes por ventana.
    const since = new Date(Date.now() - RATE_LIMIT.windowSeconds * 1000).toISOString();
    const { count } = await supabase
      .from("chat_messages")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .gte("created_at", since);
    if ((count ?? 0) >= RATE_LIMIT.messages) {
      throw new Error(
        `Vas muy rápido: máximo ${RATE_LIMIT.messages} mensajes por minuto.`,
      );
    }

    const meta = (claims?.user_metadata ?? {}) as Record<string, any>;
    const { data: roleRows } = await supabase.from("user_roles").select("role").eq("user_id", userId);
    const roles = (roleRows ?? []).map((r: any) => r.role as string);
    const isStaff = roles.includes("admin") || roles.includes("editor") || roles.includes("redactor");

    const fallbackName =
      data.alias ||
      meta.alias ||
      meta.full_name ||
      meta.name ||
      (claims?.email ? String(claims.email).split("@")[0] : "Aficionado");
    const author_name = isStaff ? "DelDeporte Staff" : String(fallbackName).slice(0, 32);
    const author_color = isStaff ? "#c8102e" : meta.color || colorFor(userId);
    const team = data.team || meta.favorite_team || null;

    const { data: inserted, error } = await supabase
      .from("chat_messages")
      .insert({
        user_id: userId,
        author_type: "user",
        author_name,
        author_color,
        team,
        content: data.content,
        media: data.media,
        is_staff: isStaff,
      } as never)
      .select(MESSAGE_FIELDS)
      .single();
    if (error) {
      if (/row-level security/i.test(error.message)) {
        throw new Error("Tu cuenta está suspendida temporalmente del chat.");
      }
      throw new Error(error.message);
    }
    return { message: inserted };
  });

export const reportChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { messageId: string; reason?: string }) => ({
    messageId: String(d.messageId),
    reason: String(d.reason ?? "otro").slice(0, 60),
  }))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase.from("chat_reports").insert({
      message_id: data.messageId,
      reporter_id: context.userId,
      reason: data.reason,
    } as never);
    if (error && !/duplicate key/i.test(error.message)) throw new Error(error.message);
    return { ok: true };
  });

/* ───────────────── Moderación (staff) ───────────────── */

export const listChatModeration = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertModerator(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [reports, messages, bans] = await Promise.all([
      supabaseAdmin
        .from("chat_reports" as never)
        .select("id, message_id, reporter_id, reason, status, created_at")
        .eq("status", "pending")
        .order("created_at", { ascending: false })
        .limit(50),
      supabaseAdmin
        .from("chat_messages" as never)
        .select(`${MESSAGE_FIELDS}, deleted_at`)
        .order("created_at", { ascending: false })
        .limit(60),
      supabaseAdmin
        .from("chat_bans" as never)
        .select("user_id, reason, banned_until, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    return {
      reports: (reports.data as any[]) ?? [],
      messages: (messages.data as any[]) ?? [],
      bans: (bans.data as any[]) ?? [],
    };
  });

export const moderateChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { messageId: string; action: "delete" | "restore" | "pin" | "unpin" }) => d)
  .handler(async ({ data, context }) => {
    await assertModerator(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const patch: Record<string, unknown> =
      data.action === "delete"
        ? { deleted_at: new Date().toISOString(), deleted_by: context.userId, pinned: false }
        : data.action === "restore"
          ? { deleted_at: null, deleted_by: null }
          : { pinned: data.action === "pin" };
    if (data.action === "pin") {
      await supabaseAdmin.from("chat_messages" as never).update({ pinned: false } as never).eq("pinned", true);
    }
    const { error } = await supabaseAdmin
      .from("chat_messages" as never)
      .update(patch as never)
      .eq("id", data.messageId);
    if (error) throw new Error(error.message);
    await supabaseAdmin
      .from("chat_reports" as never)
      .update({ status: "resolved", resolved_by: context.userId } as never)
      .eq("message_id", data.messageId);
    return { ok: true };
  });

export const setChatBan = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { userId: string; hours?: number | null; reason?: string; remove?: boolean }) => d)
  .handler(async ({ data, context }) => {
    await assertModerator(context);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.remove) {
      const { error } = await supabaseAdmin.from("chat_bans" as never).delete().eq("user_id", data.userId);
      if (error) throw new Error(error.message);
      return { ok: true };
    }
    const until =
      data.hours && data.hours > 0
        ? new Date(Date.now() + data.hours * 3600_000).toISOString()
        : null;
    const { error } = await supabaseAdmin.from("chat_bans" as never).upsert(
      {
        user_id: data.userId,
        reason: (data.reason ?? "Incumplimiento de las reglas").slice(0, 200),
        banned_until: until,
        created_by: context.userId,
      } as never,
      { onConflict: "user_id" } as never,
    );
    if (error) throw new Error(error.message);
    return { ok: true };
  });
