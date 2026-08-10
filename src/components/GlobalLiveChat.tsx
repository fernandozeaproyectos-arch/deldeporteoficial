import { useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { MessageCircle, X, Minus } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { LiveChat } from "./LiveChat";
import { getLiveChatTopic } from "@/lib/chat.functions";

const STORAGE_KEY = "dd_chat_open";
const NOTIFIED_KEY = "dd_chat_notified_events";

export function GlobalLiveChat() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mounted, setMounted] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const v = localStorage.getItem(STORAGE_KEY);
      if (v === "1") setOpen(true);
    } catch {}
  }, []);

  useEffect(() => {
    if (!mounted) return;
    try {
      localStorage.setItem(STORAGE_KEY, open ? "1" : "0");
    } catch {}
  }, [open, mounted]);

  // Aviso en sitio cuando arranca un evento en vivo relevante.
  const fetchTopic = useServerFn(getLiveChatTopic);
  const { data: topicData } = useQuery({
    queryKey: ["chat-topic-live"],
    queryFn: () => fetchTopic(),
    refetchInterval: 60_000,
    staleTime: 30_000,
    enabled: mounted,
  });
  const notified = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!mounted || open) return;
    const live = topicData?.live ?? [];
    if (live.length === 0) return;
    let seen: string[] = [];
    try {
      seen = JSON.parse(sessionStorage.getItem(NOTIFIED_KEY) ?? "[]");
    } catch {}
    const fresh = live.find((e) => !seen.includes(e.id) && !notified.current.has(e.id));
    if (!fresh) return;
    notified.current.add(fresh.id);
    try {
      sessionStorage.setItem(NOTIFIED_KEY, JSON.stringify([...seen, fresh.id].slice(-40)));
    } catch {}
    toast(`En vivo: ${fresh.title}`, {
      description: `${fresh.leagueName} · únete al chat y comenta el partido`,
      action: { label: "Entrar al chat", onClick: () => setOpen(true) },
      duration: 10_000,
    });
  }, [topicData, mounted, open]);

  // Mantiene el panel dentro del área visible, debajo del encabezado fijo.
  const [maxH, setMaxH] = useState<number | null>(null);
  useEffect(() => {
    if (!mounted || !open) return;
    const compute = () => {
      const header = document.querySelector("header");
      const bottom = header ? Math.max(0, header.getBoundingClientRect().bottom) : 0;
      setMaxH(Math.max(320, window.innerHeight - bottom - 24));
    };
    compute();
    window.addEventListener("resize", compute);
    window.addEventListener("scroll", compute, { passive: true });
    return () => {
      window.removeEventListener("resize", compute);
      window.removeEventListener("scroll", compute);
    };
  }, [mounted, open]);

  // Evita que el widget flotante se encime con el chat de la página /chat.
  if (!mounted || pathname === "/chat" || pathname.startsWith("/chat/")) return null;

  return (
    <>
      {/* Floating launcher */}
      {!open && (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Abrir chat en vivo"
          className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-3 text-sm font-bold uppercase tracking-widest text-primary-foreground shadow-red hover:bg-primary/90"
        >
          <MessageCircle className="h-5 w-5" />
          <span className="hidden sm:inline">Chat en vivo</span>
          <span className="ml-1 inline-flex h-2 w-2 rounded-full bg-white animate-pulse" />
        </button>
      )}

      {/* Desktop docked panel */}
      {open && (
        <div className="fixed bottom-4 right-4 z-50 hidden lg:flex h-[600px] w-[min(380px,calc(100vw-2rem))] flex-col"
          style={{ maxHeight: maxH ? `${maxH}px` : "calc(100dvh - 5rem)" }}
        >
          <div className="relative flex h-full flex-col overflow-hidden rounded-lg shadow-elegant">
            <div className="absolute right-2 top-2 z-20 flex gap-1">
              <button
                onClick={() => setOpen(false)}
                aria-label="Minimizar chat"
                className="rounded-full bg-background/80 p-1.5 text-foreground hover:bg-background"
                title="Minimizar"
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                onClick={() => setOpen(false)}
                aria-label="Cerrar chat"
                className="rounded-full bg-background/80 p-1.5 text-foreground hover:bg-background"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <LiveChat className="h-full" />
          </div>
        </div>
      )}

      {/* Mobile full sheet */}
      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 bottom-0 top-[max(3rem,env(safe-area-inset-top))] flex flex-col overflow-hidden rounded-t-2xl bg-card">
            <button
              onClick={() => setOpen(false)}
              aria-label="Cerrar"
              className="absolute right-2 top-2 z-10 rounded-full bg-background/80 p-1.5 hover:bg-background"
            >
              <X className="h-4 w-4" />
            </button>
            <LiveChat className="h-full rounded-none border-0" onSignIn={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
}
