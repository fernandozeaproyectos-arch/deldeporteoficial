import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const COLOR_PALETTE = [
  "#1a8a3d", "#c8102e", "#1e3a8a", "#f59e0b", "#7c3aed",
  "#0ea5e9", "#e35305", "#16a34a", "#db2777", "#0f766e",
];

function colorFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) | 0;
  return COLOR_PALETTE[Math.abs(h) % COLOR_PALETTE.length]!;
}

export const getRecentChatMessages = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data, error } = await supabaseAdmin
    .from("chat_messages" as never)
    .select("id, author_type, author_name, author_color, team, content, created_at, persona_id, user_id")
    .order("created_at", { ascending: false })
    .limit(80);
  if (error) {
    console.error("getRecentChatMessages", error);
    return { messages: [] as any[] };
  }
  return { messages: ((data as any[]) ?? []).reverse() };
});

export const getActiveChatTopic = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data } = await supabaseAdmin
    .from("chat_topics" as never)
    .select("id, title, category, article_slug, created_at")
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  return { topic: (data as any) ?? null };
});

export const getChatStats = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const oneMinAgo = new Date(Date.now() - 60_000).toISOString();
  const { count } = await supabaseAdmin
    .from("chat_messages" as never)
    .select("id", { count: "exact", head: true })
    .gte("created_at", oneMinAgo);
  // simulated "online" — varies during the day around ~1.2-3.4k
  const base = 1200 + Math.floor(Math.random() * 2200);
  return { msgsPerMin: count ?? 0, online: base };
});

export const postChatMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { content: string; alias?: string; team?: string }) => {
    const content = String(d.content ?? "").trim();
    if (!content) throw new Error("Empty");
    if (content.length > 500) throw new Error("Too long");
    return {
      content: content.slice(0, 500),
      alias: d.alias?.toString().slice(0, 32) || undefined,
      team: d.team?.toString().slice(0, 32) || undefined,
    };
  })
  .handler(async ({ data, context }) => {
    const { supabase, userId, claims } = context as any;
    const meta = (claims?.user_metadata ?? {}) as Record<string, any>;
    const fallbackName =
      data.alias ||
      meta.alias ||
      meta.full_name ||
      meta.name ||
      (claims?.email ? String(claims.email).split("@")[0] : "Aficionado");
    const author_name = String(fallbackName).slice(0, 32);
    const author_color = meta.color || colorFor(userId);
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
      } as never)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { message: inserted };
  });
