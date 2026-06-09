import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { MessageCircle, X, Send, Flame, Bot } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  getRecentChatMessages,
  getActiveChatTopic,
  getChatStats,
  postChatMessage,
} from "@/lib/chat.functions";
import { toast } from "sonner";

type ChatMessage = {
  id: string;
  author_type: "user" | "ai" | "bot";
  author_name: string;
  author_color: string;
  team: string | null;
  content: string;
  created_at: string;
};

function formatTime(iso: string) {
  const d = new Date(iso);
  return d.toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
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

export function LiveChat({ className = "" }: { className?: string }) {
  const session = useSupabaseSession();
  const fetchMsgs = useServerFn(getRecentChatMessages);
  const fetchTopic = useServerFn(getActiveChatTopic);
  const fetchStats = useServerFn(getChatStats);
  const sendMsg = useServerFn(postChatMessage);

  const { data: initialData } = useQuery({
    queryKey: ["chat-initial"],
    queryFn: () => fetchMsgs(),
    refetchOnWindowFocus: false,
    staleTime: 30_000,
  });
  const { data: topicData } = useQuery({
    queryKey: ["chat-topic"],
    queryFn: () => fetchTopic(),
    refetchInterval: 60_000,
  });
  const { data: statsData } = useQuery({
    queryKey: ["chat-stats"],
    queryFn: () => fetchStats(),
    refetchInterval: 25_000,
  });

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [typing, setTyping] = useState<string | null>(null);
  useEffect(() => {
    if (initialData?.messages) setMessages(initialData.messages as ChatMessage[]);
  }, [initialData]);

  useEffect(() => {
    const channelName = `chat_messages_live_${Math.random().toString(36).slice(2)}`;
    const channel = supabase
      .channel(channelName)
      .on(
        "postgres_changes" as any,
        { event: "INSERT", schema: "public", table: "chat_messages" },
        (payload: any) => {
          const m = payload.new as ChatMessage;
          setMessages((prev) => {
            if (prev.some((x) => x.id === m.id)) return prev;
            const next = [...prev, m].slice(-120);
            return next;
          });
          if (m.author_type !== "user") {
            setTyping(m.author_name);
            setTimeout(() => setTyping(null), 1800);
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  const listRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
  }, [messages.length]);

  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  async function handleSend(e?: React.FormEvent) {
    e?.preventDefault();
    const content = text.trim();
    if (!content) return;
    if (!session.userId) {
      window.location.href = `/auth?redirect=${encodeURIComponent(window.location.pathname)}`;
      return;
    }
    setSending(true);
    try {
      await sendMsg({ data: { content } });
      setText("");
    } catch (err: any) {
      toast.error(err?.message ?? "No se pudo enviar el mensaje");
    } finally {
      setSending(false);
    }
  }

  const topic = topicData?.topic;
  const online = statsData?.online ?? 0;
  const mpm = statsData?.msgsPerMin ?? 0;

  return (
    <div className={`flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card shadow-elegant ${className}`}>
      {/* Header */}
      <div className="border-b border-border bg-foreground text-background">
        <div className="flex items-center justify-between px-3 py-2">
          <div className="flex items-center gap-2 font-display text-sm tracking-widest uppercase">
            <Flame className="h-4 w-4 text-accent" />
            Chat en vivo
          </div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest">
            <span className="live-dot" /> En vivo
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 px-3 pb-2 text-[11px] text-background/80">
          <span className="tabular-nums">👥 {online.toLocaleString("es-ES")} conectados</span>
          <span className="tabular-nums">💬 {mpm}/min</span>
        </div>
        {topic && (
          <Link
            to={topic.article_slug ? "/noticia/$slug" : "/"}
            params={topic.article_slug ? { slug: topic.article_slug } : undefined as any}
            className="block border-t border-background/10 bg-foreground/95 px-3 py-2 text-[11px] leading-snug hover:bg-foreground"
          >
            <span className="font-bold uppercase tracking-widest text-accent">Tema del momento</span>
            <div className="line-clamp-2 text-sm font-semibold text-background">{topic.title}</div>
          </Link>
        )}
      </div>

      {/* Messages */}
      <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto bg-secondary/40 px-3 py-3">
        {messages.length === 0 && (
          <div className="py-12 text-center text-xs text-muted-foreground">
            Conectando al chat…
          </div>
        )}
        {messages.map((m) => (
          <ChatBubble key={m.id} m={m} />
        ))}
        {typing && (
          <div className="text-[11px] italic text-muted-foreground">{typing} está escribiendo…</div>
        )}
      </div>

      {/* Composer */}
      <form onSubmit={handleSend} className="border-t border-border bg-background p-2">
        {!session.userId ? (
          <Link
            to="/auth"
            search={{ redirect: typeof window !== "undefined" ? window.location.pathname : "/" } as any}
            className="block w-full rounded-md bg-primary px-3 py-2.5 text-center text-sm font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90"
          >
            Inicia sesión para participar
          </Link>
        ) : (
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
              placeholder={`Hola ${session.alias ?? ""}, ¿qué opinas?`}
              className="min-h-[40px] max-h-24 flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-sm outline-none focus:border-primary"
            />
            <button
              type="submit"
              disabled={sending || !text.trim()}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-primary text-primary-foreground disabled:opacity-40"
              aria-label="Enviar"
            >
              <Send className="h-4 w-4" />
            </button>
          </div>
        )}
        <div className="mt-1 flex items-center justify-between px-1 text-[10px] text-muted-foreground">
          <span>Sé respetuoso · evita insultos personales</span>
          <span className="tabular-nums">{text.length}/500</span>
        </div>
      </form>
    </div>
  );
}

function ChatBubble({ m }: { m: ChatMessage }) {
  const isBot = m.author_type === "bot";
  const isAi = m.author_type === "ai";
  return (
    <div className="flex gap-2.5">
      <div
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[11px] font-bold text-white"
        style={{ backgroundColor: m.author_color || "#1a8a3d" }}
      >
        {isBot ? <Bot className="h-4 w-4" /> : initial(m.author_name)}
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-baseline gap-1.5">
          <span
            className={`text-xs font-bold ${isBot ? "text-primary" : ""}`}
            style={!isBot ? { color: m.author_color } : undefined}
          >
            {m.author_name}
          </span>
          {isBot && (
            <span className="rounded bg-primary/10 px-1 text-[9px] font-bold uppercase tracking-widest text-primary">
              MOD
            </span>
          )}
          {isAi && m.team && (
            <span className="rounded bg-muted px-1 text-[9px] font-bold uppercase tracking-widest text-muted-foreground">
              {m.team}
            </span>
          )}
          <span className="ml-auto text-[10px] tabular-nums text-muted-foreground">
            {formatTime(m.created_at)}
          </span>
        </div>
        <div className="mt-0.5 whitespace-pre-wrap break-words text-sm leading-snug text-foreground">
          {m.content}
        </div>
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
        <MessageCircle className="h-5 w-5" />
        Chat
        <span className="ml-1 inline-flex h-2 w-2 rounded-full bg-white animate-pulse" />
      </button>
      {open && (
        <Modal onClose={() => setOpen(false)}>
          <LiveChat className="h-full rounded-none border-0" />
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
      <div className="absolute inset-x-0 bottom-0 top-12 flex flex-col overflow-hidden rounded-t-2xl bg-card">
        <button
          onClick={onClose}
          aria-label="Cerrar"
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
