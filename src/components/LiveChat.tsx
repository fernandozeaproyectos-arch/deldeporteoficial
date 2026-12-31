import { locale, tr } from "@/lib/i18n/core";
import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  MessageCircle, X, Send, Flame, Sticker as StickerIcon, ImagePlay, Search,
  ShieldCheck, Flag, Info, Pin, Trophy,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  getRecentChatMessages,
  getLiveChatTopic,
  getChatLeaderboard,
  postChatMessage,
  reportChatMessage,
} from "@/lib/chat.functions";
import { COMMUNITY_RULES } from "@/lib/chat-moderation";
import { subscribeToChatPresence } from "@/lib/chat-presence";
import { toast } from "sonner";
import {
  STICKERS,
  STICKER_CATEGORIES,
  type StickerCategory,
  type Sticker,
} from "@/lib/stickers";
import { StickerCard, StickerView } from "@/components/StickerView";

type ChatMessage = {
  id: string;
  author_type: "user" | "ai" | "bot";
  author_name: string;
  author_color: string;
  team: string | null;
  content: string;
  media?: {
    type: "sticker" | "gif";
    sticker_id?: string;
    url?: string;
    preview?: string;
    width?: number;
    height?: number;
    title?: string;
  } | null;
  created_at: string;
  is_staff?: boolean;
  pinned?: boolean;
};

type GifResult = {
  id: string;
  title: string;
  preview: string;
  url: string;
  width: number;
  height: number;
};

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit" });
}

function initial(name: string) {
  return name.replace(/[^a-zA-Z0-9]/g, "").slice(0, 2).toUpperCase() || "??";
}

interface Session {
  userId: string | null;
  alias: string | null;
  email: string | null;
}

function useSupabaseSession(): Session {
  const [s, setS] = useState<Session>({ userId: null, alias: null, email: null });
  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const u = data.session?.user;
      setS({
        userId: u?.id ?? null,
        alias: (u?.user_metadata as any)?.alias ?? (u?.user_metadata as any)?.full_name ?? u?.email?.split("@")[0] ?? null,
        email: u?.email ?? null,
      });
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_e, session) => {
      const u = session?.user;
      setS({
        userId: u?.id ?? null,
        alias: (u?.user_metadata as any)?.alias ?? (u?.user_metadata as any)?.full_name ?? u?.email?.split("@")[0] ?? null,
        email: u?.email ?? null,
      });
    });
    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);
  return s;
}

function StickerPanel({ onPick, onClose }: { onPick: (s: Sticker) => void; onClose: () => void }) {
  const [cat, setCat] = useState<StickerCategory>("reacciones");
  const list = useMemo(() => STICKERS.filter((s) => s.category === cat), [cat]);
  return (
    <div className="mb-2 overflow-hidden rounded-lg border border-border bg-secondary/60 animate-fade-in">
      <div className="flex items-center justify-between border-b border-border bg-background px-2 py-1.5">
        <div className="flex flex-wrap gap-1">
          {STICKER_CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCat(c.id)}
              className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest ${
                cat === c.id
                  ? "bg-primary text-primary-foreground"
                  : "bg-muted text-foreground hover:bg-muted/70"
              }`}
            >
              <span className="mr-1">{c.icon}</span>
              {c.label}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={tr("Cerrar")}
          className="rounded-full p-1 text-muted-foreground hover:bg-muted"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="max-h-56 overflow-y-auto p-3">
        <div className="flex flex-wrap items-center justify-center gap-3">
          {list.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => onPick(s)}
              className="rounded-xl outline-none focus:ring-2 focus:ring-primary"
              aria-label={s.text}
            >
              <StickerCard sticker={s} size="sm" interactive />
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

const GIF_SUGGESTIONS = [
  "gol",
  "celebracion",
  "robo",
  "var",
  "rage",
  "shock",
  "messi",
];

function GifPanel({ onPick, onClose }: { onPick: (g: GifResult) => void; onClose: () => void }) {
  const [q, setQ] = useState("");
  const [gifs, setGifs] = useState<GifResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const handle = setTimeout(() => {
      void load(q);
    }, q ? 350 : 0);
    return () => clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  async function load(query: string) {
    setLoading(true);
    try {
      const res = await fetch(`/api/public/gifs/search?q=${encodeURIComponent(query)}&limit=20`);
      const json = (await res.json()) as { gifs?: GifResult[] };
      setGifs(Array.isArray(json.gifs) ? json.gifs : []);
    } catch {
      setGifs([]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mb-2 overflow-hidden rounded-lg border border-border bg-secondary/60 animate-fade-in">
      <div className="flex items-center gap-2 border-b border-border bg-background px-2 py-1.5">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={tr("Buscar GIFs (gol, rage, robo…)")}
            className="w-full rounded-md border border-input bg-background py-1.5 pl-7 pr-2 text-xs outline-none focus:border-primary"
          />
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={tr("Cerrar")}
          className="rounded-full p-1 text-muted-foreground hover:bg-muted"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
      <div className="flex flex-wrap gap-1 border-b border-border bg-background/60 px-2 py-1">
        {GIF_SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setQ(s)}
            className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-foreground hover:bg-primary hover:text-primary-foreground"
          >
            {s}
          </button>
        ))}
      </div>
      <div className="max-h-56 overflow-y-auto p-2">
        {loading && (
          <div className="py-6 text-center text-xs text-muted-foreground">{tr("Buscando…")}</div>
        )}
        {!loading && gifs.length === 0 && (
          <div className="py-6 text-center text-xs text-muted-foreground">{tr("Sin resultados. Probá otra palabra.")}</div>
        )}
        {!loading && gifs.length > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {gifs.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => onPick(g)}
                className="group relative overflow-hidden rounded-md border border-border bg-muted outline-none transition hover:scale-[1.03] focus:ring-2 focus:ring-primary"
                aria-label={g.title || "gif"}
              >
                <img
                  src={g.preview || g.url}
                  alt={g.title || "gif"}
                  loading="lazy"
                  className="block h-24 w-full object-cover"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}


export function LiveChat({
  className = "",
  onSignIn,
  onClose,
}: {
  className?: string;
  onSignIn?: () => void;
  onClose?: () => void;
}) {
  const session = useSupabaseSession();
  const fetchMsgs = useServerFn(getRecentChatMessages);
  const fetchTopic = useServerFn(getLiveChatTopic);
  const fetchTop = useServerFn(getChatLeaderboard);
  const sendMsg = useServerFn(postChatMessage);
  const reportMsg = useServerFn(reportChatMessage);

  const { data: initialData } = useQuery({
    queryKey: ["chat-initial"],
    queryFn: () => fetchMsgs(),
    refetchOnWindowFocus: true,
    refetchInterval: 15_000,
    staleTime: 5_000,
  });
  const { data: topicData } = useQuery({
    queryKey: ["chat-topic-live"],
    queryFn: () => fetchTopic(),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });
  const { data: topData } = useQuery({
    queryKey: ["chat-leaderboard"],
    queryFn: () => fetchTop(),
    refetchInterval: 300_000,
    staleTime: 120_000,
  });

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [online, setOnline] = useState(0);
  const [showRules, setShowRules] = useState(false);
  useEffect(() => {
    if (!initialData?.messages) return;
    const incoming = initialData.messages as ChatMessage[];
    setMessages((prev) => {
      // Merge server data with any locally-added (optimistic or realtime) messages
      // so a refetch never wipes a message the user just sent.
      const byId = new Map<string, ChatMessage>();
      for (const m of incoming) byId.set(m.id, m);
      for (const m of prev) {
        if (m.id.startsWith("tmp-") && !byId.has(m.id)) byId.set(m.id, m);
      }
      return Array.from(byId.values())
        .sort((a, b) => a.created_at.localeCompare(b.created_at))
        .slice(-120);
    });
  }, [initialData]);

  // Mensajes en tiempo real (inserciones y moderación)
  useEffect(() => {
    const channel = supabase
      .channel(`chat_messages_live_${Math.random().toString(36).slice(2)}`)
      .on(
        "postgres_changes" as any,
        { event: "INSERT", schema: "public", table: "chat_messages" },
        (payload: any) => {
          const m = payload.new as ChatMessage;
          if ((m as any).deleted_at) return;
          setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m].slice(-120)));
        },
      )
      .on(
        "postgres_changes" as any,
        { event: "UPDATE", schema: "public", table: "chat_messages" },
        (payload: any) => {
          const m = payload.new as ChatMessage & { deleted_at?: string | null };
          setMessages((prev) =>
            m.deleted_at
              ? prev.filter((x) => x.id !== m.id)
              : prev.map((x) => (x.id === m.id ? { ...x, ...m } : x)),
          );
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  // Una sola conexión compartida evita volver a registrar callbacks después
  // de subscribe() cuando existen varias instancias del chat o React reconecta efectos.
  useEffect(() => {
    return subscribeToChatPresence(setOnline);
  }, []);

  async function handleReport(id: string) {
    if (!session.userId) {
      requireLogin();
      return;
    }
    try {
      await reportMsg({ data: { messageId: id, reason: "inapropiado" } });
      toast.success(tr("Gracias, el equipo revisará este mensaje."));
    } catch (err: any) {
      toast.error(err?.message ?? tr("No se pudo enviar el reporte"));
    }
  }

  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [panel, setPanel] = useState<null | "stickers" | "gifs">(null);

  function requireLogin() {
    onSignIn?.();
    // Use router-less navigation; the parent closes the mobile overlay first.
    setTimeout(() => {
      window.location.href = `/auth?redirect=${encodeURIComponent(window.location.pathname)}`;
    }, 0);
  }

  function pushLocal(m: ChatMessage) {
    setMessages((prev) => (prev.some((x) => x.id === m.id) ? prev : [...prev, m].slice(-120)));
  }

  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    const content = text.trim();
    if (!content) return;
    if (!session.userId) {
      requireLogin();
      return;
    }
    setSending(true);
    const tempId = `tmp-${Date.now()}`;
    const optimistic: ChatMessage = {
      id: tempId,
      author_type: "user",
      author_name: session.alias ?? tr("Tú"),
      author_color: "#1a8a3d",
      team: null,
      content,
      media: null,
      created_at: new Date().toISOString(),
    };
    pushLocal(optimistic);
    setText("");
    try {
      const res: any = await sendMsg({ data: { content } });
      const real = res?.message;
      if (real?.id) {
        setMessages((prev) => prev.map((x) => (x.id === tempId ? (real as ChatMessage) : x)));
      }
    } catch (err: any) {
      setMessages((prev) => prev.filter((x) => x.id !== tempId));
      setText(content);
      toast.error(err?.message ?? tr("No se pudo enviar el mensaje"));
    } finally {
      setSending(false);
    }
  }

  async function sendSticker(s: Sticker) {
    if (!session.userId) {
      requireLogin();
      return;
    }
    setPanel(null);
    const tempId = `tmp-${Date.now()}`;
    pushLocal({
      id: tempId,
      author_type: "user",
      author_name: session.alias ?? tr("Tú"),
      author_color: "#1a8a3d",
      team: null,
      content: "",
      media: { type: "sticker", sticker_id: s.id },
      created_at: new Date().toISOString(),
    });
    try {
      const res: any = await sendMsg({ data: { content: "", media: { type: "sticker", sticker_id: s.id } } });
      const real = res?.message;
      if (real?.id) setMessages((prev) => prev.map((x) => (x.id === tempId ? (real as ChatMessage) : x)));
    } catch (err: any) {
      setMessages((prev) => prev.filter((x) => x.id !== tempId));
      toast.error(err?.message ?? tr("No se pudo enviar el sticker"));
    }
  }

  async function sendGif(g: GifResult) {
    if (!session.userId) {
      requireLogin();
      return;
    }
    setPanel(null);
    const tempId = `tmp-${Date.now()}`;
    const mediaPayload = {
      type: "gif" as const,
      url: g.url,
      preview: g.preview,
      width: g.width,
      height: g.height,
      title: g.title,
    };
    pushLocal({
      id: tempId,
      author_type: "user",
      author_name: session.alias ?? tr("Tú"),
      author_color: "#1a8a3d",
      team: null,
      content: "",
      media: mediaPayload,
      created_at: new Date().toISOString(),
    });
    try {
      const res: any = await sendMsg({ data: { content: "", media: mediaPayload } });
      const real = res?.message;
      if (real?.id) setMessages((prev) => prev.map((x) => (x.id === tempId ? (real as ChatMessage) : x)));
    } catch (err: any) {
      setMessages((prev) => prev.filter((x) => x.id !== tempId));
      toast.error(err?.message ?? tr("No se pudo enviar el GIF"));
    }
  }

  const topic = topicData?.topic;
  const pinned = messages.filter((m) => (m as any).pinned).slice(-1)[0] ?? null;
  const topFan = topData?.top?.[0] ?? null;

  return (
    <div className={`flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card shadow-elegant ${className}`}>
      {/* Header */}
      <div className="shrink-0 border-b border-border bg-[#0E1217] text-white">
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <div className="flex min-w-0 items-center gap-2 font-sans text-xs font-extrabold tracking-[0.16em] uppercase">
            <Flame className="h-4 w-4 shrink-0 text-accent" />
            <span className="truncate">{tr("Chat en vivo")}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowRules((v) => !v)}
              className="inline-flex items-center gap-1 rounded-full bg-background/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest hover:bg-background/25"
            >
              <Info className="h-3 w-3" />{tr(" Reglas")}</button>
            {topic?.live && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest">
                <span className="live-dot" />{tr(" En vivo")}</span>
            )}
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label={tr("Cerrar chat")}
                className="rounded-full bg-background/15 p-1 hover:bg-background/25"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
        <div className="flex items-center justify-between gap-2 px-3 pb-2 text-[11px] text-white/80">
          <span className="tabular-nums">{tr("👥 {0} conectados", [(online + ambientOnline(topicData?.live ?? [])).toLocaleString(locale())])}</span>
          {topFan && (
            <span className="inline-flex items-center gap-1 text-accent">
              <Trophy className="h-3 w-3" />{tr(" Fan del mes: ")}{topFan.author_name}
            </span>
          )}
        </div>
        {topic && (
          <div className="border-t border-white/10 bg-[#0E1217] px-3 py-2 text-[11px] leading-snug">
            <span className="font-bold uppercase tracking-widest text-accent">{tr("Tema del momento")}</span>
            <div className="break-words text-sm font-semibold text-white">{topic.title}</div>
            <div className="text-[11px] text-white/70">{topic.subtitle}</div>
          </div>
        )}
        {showRules && (
          <div className="border-t border-white/10 bg-[#0E1217] px-3 py-2 text-[11px] text-white/85">
            <div className="mb-1 font-bold uppercase tracking-widest text-accent">{tr("Reglas de la comunidad")}</div>
            <ul className="list-disc space-y-0.5 pl-4">
              {COMMUNITY_RULES.map((r) => (
                <li key={r}>{r}</li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {pinned && (
        <div className="flex items-start gap-2 border-b border-border bg-accent/10 px-3 py-2 text-xs">
          <Pin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
          <div>
            <span className="font-bold">{pinned.author_name}: </span>
            <span className="text-foreground">{pinned.content}</span>
          </div>
        </div>
      )}

      {/* Messages */}
      <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain bg-secondary/40 px-3 py-3">
        {messages.length === 0 && (
          <div className="py-12 text-center text-xs text-muted-foreground">{tr("Todavía no hay mensajes. ")}<span className="font-bold text-foreground">{tr("Sé el primero en comentar.")}</span>
          </div>
        )}
        {messages.map((m) => (
          <ChatBubble key={m.id} m={m} onReport={handleReport} />
        ))}
      </div>

      {/* Composer */}
      <form onSubmit={handleSend} className="shrink-0 border-t border-border bg-background p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
        {!session.userId ? (
          <button
            type="button"
            onClick={requireLogin}
            className="block w-full rounded-md bg-primary px-3 py-2.5 text-center text-sm font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90"
          >{tr("Inicia sesión para participar")}</button>
        ) : (
          <>
            <div className="mb-2 flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setPanel(panel === "stickers" ? null : "stickers")}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-widest transition ${
                  panel === "stickers"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-secondary text-foreground hover:bg-muted"
                }`}
              >
                <StickerIcon className="h-3.5 w-3.5" />{tr("Stickers")}</button>
              <button
                type="button"
                onClick={() => setPanel(panel === "gifs" ? null : "gifs")}
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold uppercase tracking-widest transition ${
                  panel === "gifs"
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-secondary text-foreground hover:bg-muted"
                }`}
              >
                <ImagePlay className="h-3.5 w-3.5" />{tr("Gif")}</button>
            </div>
            {panel === "stickers" && (
              <StickerPanel onPick={sendSticker} onClose={() => setPanel(null)} />
            )}
            {panel === "gifs" && (
              <GifPanel onPick={sendGif} onClose={() => setPanel(null)} />
            )}
            <div className="flex items-end gap-2">
              <textarea
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              rows={1}
              maxLength={500}
              placeholder={tr("Hola {0}, ¿qué opinas?", [session.alias ?? ""])}
              className="min-h-[40px] max-h-24 flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground disabled:opacity-40"
              aria-label={tr("Enviar")}
            >
              <Send className="h-4 w-4" />
            </button>
            </div>
          </>
        )}
        <div className="mt-1 flex items-center justify-between px-1 text-[10px] text-muted-foreground">
          <button type="button" onClick={() => setShowRules(true)} className="underline-offset-2 hover:underline">{tr("Respeta las reglas de la comunidad")}</button>
          <span className="tabular-nums">{text.length}/500</span>
        </div>
      </form>
    </div>
  );
}

function ChatBubble({ m, onReport }: { m: ChatMessage; onReport: (id: string) => void }) {
  const isStaff = !!(m as any).is_staff;
  const media = m.media ?? null;
  return (
    <div className="group flex gap-2.5">
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
        style={{ backgroundColor: m.author_color || "#1a8a3d" }}
      >
        {isStaff ? <ShieldCheck className="h-4 w-4" /> : initial(m.author_name)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-1.5">
          <span
            className={`text-xs font-bold ${isStaff ? "text-primary" : ""}`}
            style={!isStaff ? { color: m.author_color } : undefined}
          >
            {m.author_name}
          </span>
          {isStaff && (
            <span className="rounded bg-primary/10 px-1 text-[10px] font-bold uppercase tracking-widest text-primary">{tr("Staff")}</span>
          )}
          <span className="ml-auto flex items-center gap-1.5">
            {!m.id.startsWith("tmp-") && (
              <button
                type="button"
                onClick={() => onReport(m.id)}
                title={tr("Reportar mensaje")}
                aria-label={tr("Reportar mensaje")}
                className="opacity-0 transition group-hover:opacity-100 focus:opacity-100 text-muted-foreground hover:text-primary"
              >
                <Flag className="h-3 w-3" />
              </button>
            )}
            <span className="text-[10px] tabular-nums text-muted-foreground">
              {formatTime(m.created_at)}
            </span>
          </span>
        </div>
        {m.content && (
          <div className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-snug text-foreground">
            {m.content}
          </div>
        )}
        {media?.type === "sticker" && media.sticker_id && (
          <div className="mt-1 animate-scale-in">
            <StickerView id={media.sticker_id} size="md" />
          </div>
        )}
        {media?.type === "gif" && media.url && (
          <div className="mt-1 inline-block overflow-hidden rounded-lg border border-border bg-muted animate-fade-in">
            <img
              src={media.url}
              alt={media.title ?? "gif"}
              loading="lazy"
              className="block max-h-56 w-auto max-w-[260px]"
            />
          </div>
        )}
      </div>
    </div>
  );
}

/** Mobile floating launcher + bottom sheet wrapper */
export function LiveChatMobileLauncher() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-bold uppercase tracking-widest text-primary-foreground shadow-red lg:hidden"
      >
        <MessageCircle className="h-5 w-5" />{tr("Chat")}<span className="ml-1 inline-flex h-2 w-2 rounded-full bg-white animate-pulse" />
      </button>
      {open && (
        <Modal onClose={() => setOpen(false)}>
          <LiveChat className="h-full rounded-none border-0" onSignIn={() => setOpen(false)} />
        </Modal>
      )}
    </>
  );
}

function Modal({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-black/60" onClick={onClose} />
      <div className="absolute inset-x-0 bottom-0 top-[max(3rem,env(safe-area-inset-top))] flex flex-col overflow-hidden rounded-t-2xl bg-card">
        <button
          onClick={onClose}
          aria-label={tr("Cerrar")}
          className="absolute right-2 top-2 z-10 rounded-full bg-background/80 p-1.5 hover:bg-background"
        >
          <X className="h-4 w-4" />
        </button>
        {children}
      </div>
    </div>
  );
}

// also export useful helpers
export { useSupabaseSession };

/** Participantes de ambientación: 20–80 en calma, más con partidos en vivo de equipos estelares. */
function ambientOnline(live: { title: string; leagueName?: string }[]) {
  const bucket = Math.floor(Date.now() / 300_000);
  const wave = (Math.sin(bucket * 0.7) + Math.sin(bucket * 0.23)) / 2;
  let n = 50 + wave * 30;
  if (live.length) n += 40;
  if (live.some((e) => /am[eé]rica|chivas|guadalajara|real madrid|barcelona|champions/i.test(`${e.title} ${e.leagueName ?? ""}`))) n += 90;
  return Math.round(n);
}
