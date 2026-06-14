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
    .select("id, author_type, author_name, author_color, team, content, media, created_at, persona_id, user_id")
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

/**
 * Realistic "online" counter:
 * - Base 15-80 in calm periods
 * - 80-250 with an active live match
 * - 150-400 surge in the 90s after a goal/penal/red/var event
 * - Drifts smoothly (no round numbers, slight up/down jitter, deterministic
 *   per ~6s window so consecutive polls don't whiplash)
 */
export const getChatStats = createServerFn({ method: "GET" }).handler(async () => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const oneMinAgo = new Date(Date.now() - 60_000).toISOString();
  const ninetySecAgo = new Date(Date.now() - 90_000).toISOString();

  const [msgs, liveMatches, recentEvents] = await Promise.all([
    supabaseAdmin
      .from("chat_messages" as never)
      .select("id", { count: "exact", head: true })
      .gte("created_at", oneMinAgo),
    supabaseAdmin
      .from("match_state" as never)
      .select("home_name,away_name,state")
      .eq("state", "in"),
    supabaseAdmin
      .from("match_events" as never)
      .select("event_type,created_at")
      .gte("created_at", ninetySecAgo)
      .order("created_at", { ascending: false })
      .limit(5),
  ]);

  const msgsPerMin = msgs.count ?? 0;
  const liveCount = ((liveMatches.data as any[]) ?? []).length;
  const events = (recentEvents.data as any[]) ?? [];

  // Big-name selections that draw a bigger audience.
  const BIG_TEAMS = ["Argentina", "Brasil", "España", "France", "Francia", "Inglaterra", "England", "Alemania", "Germany", "Portugal", "México", "Mexico", "USA", "Uruguay", "Colombia"];
  const isBigMatch = ((liveMatches.data as any[]) ?? []).some((m) =>
    BIG_TEAMS.some((t) => (m.home_name ?? "").includes(t) || (m.away_name ?? "").includes(t)),
  );

  // Seed slot — changes every ~6s so the number drifts smoothly between polls
  const slot = Math.floor(Date.now() / 6000);
  const rand = (n: number) => {
    // tiny seeded PRNG so the same slot returns same number
    let x = (slot * 9301 + n * 49297) % 233280;
    return (x / 233280);
  };

  // Base by context
  let base: number;
  if (liveCount === 0) {
    base = 18 + Math.floor(rand(1) * 55); // 18..72
  } else if (isBigMatch) {
    base = 95 + Math.floor(rand(2) * 140); // 95..234
  } else {
    base = 38 + Math.floor(rand(3) * 95); // 38..132
  }

  // Recent-event surge (goal > penalty > red > var)
  const weights: Record<string, number> = { goal: 1, penalty: 0.7, red_card: 0.55, var: 0.4 };
  let surge = 0;
  for (const ev of events) {
    const ageSec = (Date.now() - new Date(ev.created_at).getTime()) / 1000;
    if (ageSec > 90) continue;
    const decay = Math.max(0, 1 - ageSec / 90);
    const w = weights[ev.event_type] ?? 0.3;
    surge += Math.floor((90 + rand(10 + ageSec) * 110) * w * decay);
  }

  // Chat activity nudge (more msg/min → a few more onlookers)
  const chatNudge = Math.min(40, Math.floor(msgsPerMin * 2.5));

  let online = base + surge + chatNudge;

  // Clamp to spec
  online = Math.max(15, Math.min(400, online));

  // Avoid suspiciously round numbers (100, 200, 250, 300, 400, etc.)
  if (online % 50 === 0 || online % 100 === 0) {
    online += Math.floor(rand(99) * 7) - 3; // ±3 jitter
  }
  // Final tiny jitter so consecutive polls look organic
  online += Math.floor(rand(50) * 5) - 2;
  online = Math.max(15, Math.min(400, online));

  return { msgsPerMin, online };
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
    return {
      content,
      media,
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
        media: data.media,
      } as never)
      .select()
      .single();
    if (error) throw new Error(error.message);
    return { message: inserted };
  });
