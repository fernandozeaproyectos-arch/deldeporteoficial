import { tr } from "@/lib/i18n/core";
import { useEffect, useRef, useState, type RefObject } from "react";
import { ArrowRight, GitCompareArrows, TrendingUp } from "lucide-react";

export type AnalyticsView = "compare" | "trends";

const VIEWS = [
  { id: "trends", name: "Radar Analytics", Icon: TrendingUp, text: "Descubre quién llega mejor y quién va por el título o el descenso." },
  { id: "compare", name: "Comparador", Icon: GitCompareArrows, text: "Enfrenta a dos equipos: 17 mercados y calculadora de cuotas." },
] as const;

const SEEN = "dd-analytics-views";

/** Views this browser has already opened. Until it is read nothing is highlighted. */
function useUnseen(view: AnalyticsView) {
  const [unseen, setUnseen] = useState<AnalyticsView | null>(null);
  useEffect(() => {
    try {
      const seen = new Set((localStorage.getItem(SEEN) ?? "").split(",").filter(Boolean)).add(view);
      localStorage.setItem(SEEN, [...seen].join(","));
      setUnseen(VIEWS.find((v) => !seen.has(v.id))?.id ?? null);
    } catch {
      // Private browsing: the cards still work without the highlight.
    }
  }, [view]);
  return unseen;
}

/** The two halves of Analytics as large cards; the one still closed carries the gold accent. */
export function ViewCards({ view, onChange, ref }: { view: AnalyticsView; onChange: (view: AnalyticsView) => void; ref?: RefObject<HTMLDivElement | null> }) {
  const unseen = useUnseen(view);
  return (
    <div ref={ref} role="group" aria-label={tr("Vista de análisis")} className="mt-3 grid grid-cols-2 gap-2 sm:gap-3">
      {VIEWS.map(({ id, name, Icon, text }) => {
        const active = view === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            aria-label={tr(name)}
            aria-describedby={`view-${id}`}
            data-unseen={unseen === id || undefined}
            onClick={() => onChange(id)}
            className={`group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border-2 p-3 text-left max-[359px]:p-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal motion-safe:transition-transform sm:p-4 ${active ? "border-analytics-signal bg-analytics-signal text-white" : "analytics-console border-analytics-gold motion-safe:hover:-translate-y-1"} ${unseen === id ? "analytics-beckon" : ""}`}
          >
            <span className="flex items-center gap-2">
              <Icon className={`size-5 shrink-0 ${active ? "" : "text-analytics-gold"}`} aria-hidden="true" />
              <span className="min-w-0 font-display text-xl leading-none tracking-wide sm:text-3xl">{tr(name)}</span>
            </span>
            <span id={`view-${id}`} className={`mt-1.5 text-xs leading-snug max-[359px]:hidden sm:text-sm ${active ? "" : "text-analytics-muted"}`}>{tr(text)}</span>
            <span className={`mt-auto inline-flex items-center gap-1.5 pt-2 max-[359px]:pt-1 text-xs font-extrabold ${active ? "" : "text-analytics-gold"}`}>
              {active ? tr("Estás aquí") : <>{tr("Abrir ")}<ArrowRight className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-1" aria-hidden="true" /></>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Slim switch that stays at hand after the cards scroll away. It leaves room for the chat button. */
export function ViewBar({ view, onChange, after, until }: { view: AnalyticsView; onChange: (view: AnalyticsView) => void; after: RefObject<HTMLElement | null>; until: RefObject<HTMLElement | null> }) {
  const [shown, setShown] = useState(false);
  const frame = useRef(0);
  useEffect(() => {
    const check = () => {
      frame.current = 0;
      const top = after.current?.getBoundingClientRect().bottom ?? Infinity;
      const end = until.current?.getBoundingClientRect().top ?? Infinity;
      setShown(top < 120 && end > window.innerHeight - 80);
    };
    const queue = () => { frame.current ||= requestAnimationFrame(check); };
    check();
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(frame.current);
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, [after, until]);
  if (!shown) return null;
  return (
    <div data-view-bar role="group" aria-label={tr("Cambiar de vista")} className="analytics-rise fixed bottom-4 inset-x-3 z-40 grid grid-cols-2 gap-1 rounded-full border border-[#2C353F] bg-[#0E1217] p-1 shadow-xl sm:left-1/2 sm:right-auto sm:w-96 sm:-translate-x-1/2">
      {VIEWS.map(({ id, name, Icon }) => (
        <button
          key={id}
          type="button"
          aria-pressed={view === id}
          onClick={() => onChange(id)}
          className={`flex min-h-10 min-w-0 items-center justify-center gap-1.5 rounded-full px-2 text-xs font-bold focus-visible:outline-2 focus-visible:outline-analytics-gold sm:text-sm ${view === id ? "bg-analytics-signal text-white" : "text-analytics-gold hover:bg-[#171D24]"}`}
        >
          <Icon className="size-4 shrink-0" aria-hidden="true" />
          {id === "trends" ? <span>{tr("Radar")}<span className="sr-only">{tr(" Analytics")}</span></span> : name}
        </button>
      ))}
    </div>
  );
}

/** Closing invitation of each view to continue in the other one. */
export function ViewInvite({ title, text, action, onClick }: { title: string; text: string; action: string; onClick: () => void }) {
  return (
    <section data-view-invite className="analytics-console relative mt-5 overflow-hidden rounded-2xl border-2 border-analytics-gold p-4 sm:p-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="font-display text-3xl font-normal leading-none tracking-wide">{title}</h2>
          <p className="mt-1.5 text-sm text-analytics-muted">{tr(text)}</p>
        </div>
        <button type="button" onClick={onClick} className="group inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full bg-analytics-gold px-5 text-sm font-extrabold text-[#0E1217] hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
          {action} <ArrowRight className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-1" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
