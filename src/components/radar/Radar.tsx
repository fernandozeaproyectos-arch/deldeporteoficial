import { lp } from "@/lib/i18n/paths";
import { locale, tr } from "@/lib/i18n/core";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Clapperboard } from "lucide-react";
import { ArticleCard } from "@/components/ArticleCard";
import type { ArticleRow } from "@/lib/articles.functions";
import { CATEGORY_MAP } from "@/lib/categories";
import { clock, competitionName, RADAR_LEGEND, RADAR_TOPICS, watchUrl, type RadarCard as Card } from "@/lib/radar";
import { radarTrack } from "@/lib/radar.functions";

type Surface = "radar" | "videos";
const queue = new Map<string, { item: string; click: boolean }>();
let timer: ReturnType<typeof setTimeout> | undefined;
let place: Surface = "radar";
function send() {
  clearTimeout(timer);
  timer = undefined;
  const events = [...queue.values()].slice(0, 60);
  queue.clear();
  if (events.length) radarTrack({ data: { surface: place, events } }).catch(() => {});
}
/** Anonymous sums only, and none at all for readers who ask not to be measured. */
const shown = new Set<string>();
function note(item: string, click: boolean, surface: Surface) {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (n.globalPrivacyControl || n.doNotTrack === "1") return;
  // The carousel draws each card twice to loop: a view counts once per page.
  if (!click) { if (shown.has(surface + item)) return; shown.add(surface + item); }
  if (place !== surface) send();
  place = surface;
  queue.set(item + click, { item, click });
  if (click) send();
  else timer ??= setTimeout(send, 2500);
}
/** Counts a card once per page view, when at least half of it has been on screen for a second. */
function Seen({ item, surface, className, children }: { item: string; surface: Surface; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useRef(false);
  const see = () => {
    if (seen.current) return;
    seen.current = true;
    note(item, false, surface);
  };
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return;
    let wait: ReturnType<typeof setTimeout> | undefined;
    const watcher = new IntersectionObserver(([entry]) => {
      clearTimeout(wait);
      if (entry?.isIntersecting) wait = setTimeout(() => { watcher.disconnect(); see(); }, 1000);
    }, { threshold: 0.5 });
    watcher.observe(el);
    return () => { clearTimeout(wait); watcher.disconnect(); };
  }, [item, surface]);
  const click = (event: React.MouseEvent) => {
    if ((event.target as HTMLElement).closest("a")) {
      // A quick click is also a card that was seen.
      see();
      note(item, true, surface);
    }
  };
  return <div ref={ref} className={className} onClickCapture={click} onAuxClickCapture={(e) => e.button === 1 && click(e)}>{children}</div>;
}

export function YouTubeIcon({ className = "h-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 17" className={className + " w-auto shrink-0"} aria-hidden="true">
      <path fill="#FF0000" d="M23.498 2.641A3.016 3.016 0 0 0 21.376.505C19.505 0 12 0 12 0S4.495 0 2.623.505A3.017 3.017 0 0 0 .502 2.641C0 4.525 0 8.455 0 8.455s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 12.385 24 8.455 24 8.455s0-3.93-.502-5.814z" />
      <path fill="#fff" d="M9.545 12.023V4.887l6.273 3.568z" />
    </svg>
  );
}

const date = (iso: string) => new Intl.DateTimeFormat(locale(), { day: "numeric", month: "short", year: "numeric", timeZone: "America/Mexico_City" }).format(new Date(iso));
const dateTime = (iso: string) => new Intl.DateTimeFormat(locale(), { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }).format(new Date(iso));

function state(v: Card): string | null {
  if (v.kind === "live") return tr("En vivo en YouTube");
  if (v.kind === "upcoming") return v.startsAt ? tr("Próximo: ") + dateTime(v.startsAt) + " (CDMX)" : tr("Próximo directo");
  return null;
}

/** A card about somebody else's video. The whole of it opens the original on YouTube. */
export function RadarCard({ video: v, surface, compact = false, tile = false, hidden = false }: { video: Card; surface: Surface; compact?: boolean; tile?: boolean; hidden?: boolean }) {
  const [broken, setBroken] = useState(false);
  const status = state(v);
  const label = [tr(competitionName(v.competition) ?? CATEGORY_MAP[v.sport]?.short), tr(RADAR_TOPICS[v.topic])].filter(Boolean).join(" · ");
  return (
    <Seen item={v.id} surface={surface} className={tile ? "w-64 shrink-0 sm:w-72" : compact ? "w-44 shrink-0 snap-start sm:w-auto" : "min-w-0"}>
      <a
        data-radar-card={v.kind}
        {...(hidden ? { tabIndex: -1, "aria-hidden": true } : {})}
        href={watchUrl(v.id)}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={tr("{0}. {1}. Ver en YouTube, se abre en otra pestaña", [v.title, v.channel])}
        className={`group flex h-full overflow-hidden rounded-xl border border-border bg-card transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${compact || tile ? "flex-col" : "sm:flex-col"}`}
      >
        <span className={`flex shrink-0 items-center justify-center overflow-hidden bg-[#0E1217] ${compact ? "aspect-square w-full" : tile ? "aspect-video w-full" : "w-[40%] sm:aspect-video sm:w-full"}`}>
          {broken ? <Clapperboard className="size-8 text-white/60" aria-hidden="true" /> : (
            <img src={v.thumb} alt="" width={320} height={180} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setBroken(true)} className="aspect-video w-full object-contain" />
          )}
        </span>
        <span className="flex min-w-0 flex-1 flex-col p-3">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-semibold text-muted-foreground">
            <span className="inline-flex items-center gap-1.5 text-foreground"><YouTubeIcon className="h-3.5" />{v.kind === "short" ? tr("Short") : "YouTube"}</span>
            {v.duration ? <span aria-label={tr("Duración ") + clock(v.duration)}>{clock(v.duration)}</span> : null}
            {status && <span className={v.kind === "live" ? "rounded bg-[#E60000] px-1.5 py-0.5 text-white" : "rounded bg-secondary px-1.5 py-0.5 text-foreground"}>{status}</span>}
          </span>
          <span className={`mt-2 font-bold leading-snug tracking-tight [overflow-wrap:anywhere] group-hover:text-primary ${compact ? "line-clamp-4 text-sm" : "line-clamp-3 text-sm sm:text-[15px]"}`}>{v.title}</span>
          <span className="mt-1.5 text-xs text-muted-foreground"><span className="font-semibold text-foreground">{v.channel}</span> · <time dateTime={v.publishedAt}>{date(v.publishedAt)}</time></span>
          {v.restricted && <span className="mt-1 text-[11px] text-muted-foreground">{tr("Puede no estar disponible en tu país.")}</span>}
          <span className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-3 text-xs">
            {!compact && !tile && <span className="hidden font-semibold text-primary sm:inline" title={tr("Etiqueta asignada por DelDeporte")}>{label}</span>}
            <span className="inline-flex items-center gap-1 font-bold underline-offset-4 group-hover:underline">{tr("Ver en YouTube ")}<ArrowUpRight className="size-3.5" aria-hidden="true" /></span>
          </span>
        </span>
      </a>
    </Seen>
  );
}

export const RadarGrid = ({ videos, surface }: { videos: Card[]; surface: Surface }) => (
  <div className="mt-5 grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3 xl:grid-cols-4">
    {videos.map((v) => <RadarCard key={v.id} video={v} surface={surface} />)}
  </div>
);
/**
 * A slow, endless line of videos. It stops while the reader points at it, touches it or moves through it
 * with the keyboard, and for readers who ask for less motion it is a plain row they scroll themselves.
 */
export function RadarCarousel({ videos, surface }: { videos: Card[]; surface: Surface }) {
  const [held, setHeld] = useState(false);
  const resume = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const hold = () => { clearTimeout(resume.current); setHeld(true); };
  const release = (after = 0) => { clearTimeout(resume.current); resume.current = setTimeout(() => setHeld(false), after); };
  useEffect(() => () => clearTimeout(resume.current), []);
  return (
    <div
      className="radar-marquee group/marquee relative -mx-4 mt-5 overflow-hidden px-4 motion-reduce:overflow-x-auto"
      role="region"
      aria-label={tr("Videos del Radar Deportivo")}
      onMouseEnter={hold}
      onMouseLeave={() => release()}
      onFocus={hold}
      onBlur={() => release()}
      onTouchStart={hold}
      onTouchEnd={() => release(4000)}
      data-held={held || undefined}
    >
      <div className="radar-marquee__track flex w-max gap-4" style={{ animationDuration: `${videos.length * 8}s` }}>
        {videos.map((v) => <RadarCard key={v.id} video={v} surface={surface} tile />)}
        {videos.map((v) => <RadarCard key={"again-" + v.id} video={v} surface={surface} tile hidden />)}
      </div>
    </div>
  );
}
/** Shorts keep their own upright, narrow cards; the picture is shown whole. */
export const RadarShorts = ({ videos, surface }: { videos: Card[]; surface: Surface }) => (
  <div className="mt-4 flex snap-x gap-3 overflow-x-auto pb-2 sm:grid sm:grid-cols-4 lg:grid-cols-6" role="group" aria-label={tr("Shorts")}>
    {videos.map((v) => <RadarCard key={v.id} video={v} surface={surface} compact />)}
  </div>
);

export function SectionTitle({ kicker, title, children, id }: { kicker: string; title: string; children?: ReactNode; id?: string }) {
  return (
    <div>
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-primary">{kicker}</p>
      <h2 id={id} className="mt-1 font-display text-3xl sm:text-4xl">{title}</h2>
      {children && <p className="mt-1 max-w-2xl text-sm text-muted-foreground">{children}</p>}
    </div>
  );
}

/** Our own production always goes first and larger. */
export function Originals({ articles, surface, kicker = tr("Producción propia"), title = tr("DelDeporte Originals"), action = tr("Desde Madrid con EL KELBYS"), children = tr("Entrevistas, coberturas y reportajes de nuestros corresponsales.") }: {
  articles: Parameters<typeof ArticleCard>[0]["article"][]; surface: Surface; kicker?: string; title?: string; action?: string; children?: ReactNode;
}) {
  if (!articles.length) return null;
  const [first, ...rest] = articles;
  return (
    <section data-originals aria-labelledby="originals" className="mt-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle id="originals" kicker={kicker} title={title}>{children}</SectionTitle>
        <a href={lp("/corresponsales/el-kelbys")} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground hover:brightness-110">
          {action} <ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
      </div>
      <div className="mt-5 grid gap-6 lg:grid-cols-[1.7fr_1fr]">
        <Seen item={first!.id} surface={surface}><ArticleCard article={first!} size="lg" /></Seen>
        <div className="grid content-start gap-4">
          {rest.slice(0, 4).map((a) => <Seen key={a.id} item={a.id} surface={surface}><ArticleCard article={a} size="sm" /></Seen>)}
        </div>
      </div>
    </section>
  );
}

export function RadarLegend({ short = false }: { short?: boolean }) {
  if (short) return (
    <p data-radar-legend className="mt-4 text-xs leading-relaxed text-muted-foreground">
      {tr(RADAR_LEGEND)}{" "}
      <Link className="underline" to="/politica-de-privacidad" hash="youtube">{tr("Uso de los servicios de YouTube")}</Link>{" · "}
      <a className="underline" href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">{tr("Condiciones de YouTube")}</a>
    </p>
  );
  return (
    <aside data-radar-legend aria-label={tr("Aviso sobre los videos de terceros")} className="mt-10 border-t border-border pt-4 text-xs leading-relaxed text-muted-foreground">
      <p>{tr(RADAR_LEGEND)}</p>
      <p className="mt-2">{tr("La selección, el orden y las etiquetas de deporte y tema son de DelDeporte, no de YouTube, y no implican relación comercial con los canales. Esta sección usa los servicios de API de YouTube: ")}<a className="underline" href="https://www.youtube.com/t/terms" target="_blank" rel="noopener noreferrer">{tr("Condiciones de YouTube")}</a>,{" "}
        <a className="underline" href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer">{tr("Privacidad de Google")}</a> y{" "}
        <Link className="underline" to="/politica-de-privacidad" hash="youtube">{tr("nuestra política de privacidad")}</Link>.
      </p>
      <p className="mt-2">{tr("¿Eres titular de un contenido y quieres que lo retiremos? ")}<a className="font-semibold underline" href="mailto:contacto@deldeporte.com?subject=Radar%20Deportivo%3A%20solicitud%20de%20retirada&body=Enlace%20del%20video%3A%0ATitular%20de%20los%20derechos%3A%0AMotivo%3A%0ADatos%20de%20contacto%3A">{tr("Solicitar retirada")}</a>.
      </p>
    </aside>
  );
}
