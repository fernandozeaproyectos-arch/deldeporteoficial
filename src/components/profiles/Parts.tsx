import { lp } from "@/lib/i18n/paths";
import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import { useId, useState, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ArticleCard } from "@/components/ArticleCard";
import { RadarGrid, RadarLegend } from "@/components/radar/Radar";
import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { TeamCrest } from "@/components/analytics/Club";
import { kickoffTime, day } from "@/lib/analytics/format";
import { matchSlug } from "@/lib/analytics/match-link";
import type { ProfileStory } from "@/lib/profiles/profiles.server";
import type { RadarCard } from "@/lib/radar";

export const panel = "mt-5 min-w-0 rounded-2xl border border-analytics-line bg-analytics-panel p-4 sm:p-6";
export const heading = "font-sans text-xl font-extrabold tracking-tight sm:text-2xl";
export const link = "font-semibold text-analytics-signal underline underline-offset-2";
export const plural = (n: number, one: string, many: string) => `${n} ${tr(n === 1 ? one : many)}`;

export function Frame({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="min-w-0 bg-analytics-bg text-analytics-ink">
        <div className="mx-auto max-w-5xl px-3 py-4 sm:px-6 sm:py-7">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
export function Notice({ title }: { title: string }) {
  return (
    <Frame>
      <section className={panel}>
        <h1 className="font-display text-4xl font-normal tracking-wide">{title}</h1>
        <p className="mt-4 flex flex-wrap gap-4 text-sm">
          <Link to="/clubes" className={link}>{tr("Ver los clubes")}</Link>
          <Link to="/analytics" className={link}>{tr("Ir a Analytics")}</Link>
        </p>
      </section>
    </Frame>
  );
}
export function Crumbs({ items }: { items: { name: string; to?: string }[] }) {
  return (
    <nav aria-label={tr("Ruta")} className="flex flex-wrap gap-x-2 text-xs text-analytics-muted">
      {items.map((x, i) => (
        <span key={x.name} className="flex gap-x-2">
          {i > 0 && <span aria-hidden="true">›</span>}
          {x.to ? <a href={lp(x.to)} className={link}>{x.name}</a> : <span aria-current="page">{x.name}</span>}
        </span>
      ))}
    </nav>
  );
}

/** One thing at a time on the phone. Every tab is in the HTML, so search engines read them all. */
export function Tabs({ tabs }: { tabs: { id: string; name: string; body: ReactNode }[] }) {
  const [at, setAt] = useState(tabs[0]!.id);
  const base = useId();
  const move = (e: React.KeyboardEvent, i: number) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = tabs[(i + step + tabs.length) % tabs.length]!;
    setAt(next.id);
    document.getElementById(`${base}-t-${next.id}`)?.focus();
  };
  return (
    <>
      <div role="tablist" aria-label={tr("Secciones del perfil")} className="mt-4 grid gap-1 rounded-xl border border-analytics-line bg-analytics-panel-strong p-1" style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, 1fr))` }}>
        {tabs.map((t, i) => (
          <button key={t.id} type="button" role="tab" id={`${base}-t-${t.id}`} aria-controls={`${base}-p-${t.id}`} aria-selected={at === t.id} tabIndex={at === t.id ? 0 : -1}
            onClick={() => setAt(t.id)} onKeyDown={(e) => move(e, i)}
            className={`min-h-11 min-w-0 rounded-lg px-1 text-[13px] font-bold transition-colors focus-visible:outline-2 focus-visible:outline-analytics-signal max-[359px]:text-xs sm:text-sm ${at === t.id ? "bg-analytics-signal text-analytics-signal-ink" : "text-analytics-ink hover:bg-analytics-panel"}`}>
            {t.name}
          </button>
        ))}
      </div>
      {tabs.map((t) => <div key={t.id} role="tabpanel" id={`${base}-p-${t.id}`} aria-labelledby={`${base}-t-${t.id}`} hidden={at !== t.id}>{t.body}</div>)}
    </>
  );
}

export function Figure({ value, label, note }: { value: ReactNode; label: string; note?: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-analytics-line bg-analytics-panel-strong p-3">
      <dt className="text-xs text-analytics-muted">{label}</dt>
      <dd className="mt-1 font-display text-3xl leading-none tabular-nums sm:text-4xl">{value}</dd>
      {note && <dd className="mt-1 text-xs text-analytics-muted">{note}</dd>}
    </div>
  );
}
/** One measure, one colour; the figure is always written. */
export function Bars({ rows, unit }: { rows: { name: string; count: number }[]; unit: string }) {
  const top = Math.max(...rows.map((r) => r.count), 1);
  return (
    <ul className="mt-3 grid gap-2">
      {rows.map((r) => (
        <li key={r.name} className="grid grid-cols-[6.5rem_minmax(0,1fr)_2rem] items-center gap-2 text-sm sm:grid-cols-[9rem_minmax(0,1fr)_2rem]">
          <span className="min-w-0 break-words">{r.name}</span>
          <span aria-hidden="true" className="h-2.5"><span className="analytics-grow block h-full rounded-r bg-analytics-signal" style={{ width: `${(100 * r.count) / top}%` }} /></span>
          <strong className="text-right tabular-nums" aria-label={`${r.count} ${unit}`}>{r.count}</strong>
        </li>
      ))}
    </ul>
  );
}
export function NextMatches({ matches }: { matches: { id: number; home: string; away: string; kickoff: string; league: string }[] }) {
  return (
    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
      {matches.map((m) => (
        <li key={m.id} className="min-w-0">
          <Link to="/analytics/partido/$slug" params={{ slug: matchSlug(m.home, m.away, m.id) }}
            className="flex min-h-16 items-center gap-3 rounded-xl border border-analytics-line bg-analytics-panel-strong p-3 text-sm font-bold hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal">
            <span className="flex shrink-0 -space-x-1.5"><TeamCrest name={m.home} className="size-8" /><TeamCrest name={m.away} className="size-8" /></span>
            <span className="min-w-0">{tr("{0} vs. {1}", [m.home, m.away])}<span className="block text-xs font-normal text-analytics-muted">{m.league} · {kickoffTime(m.kickoff)}</span></span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
export function Stories({ stories, title }: { stories: ProfileStory[]; title: string }) {
  if (!stories.length) return null;
  return (
    <section className={panel} data-profile-news>
      <h2 className={heading}>{title}</h2>
      <div className="mt-4 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {stories.map((s) => <ArticleCard key={s.id} article={s as unknown as Parameters<typeof ArticleCard>[0]["article"]} size="md" />)}
      </div>
    </section>
  );
}
export function Videos({ videos, title }: { videos: RadarCard[]; title: string }) {
  if (!videos.length) return null;
  return (
    <section className={panel} data-profile-videos>
      <h2 className={heading}>{title}</h2>
      <RadarGrid videos={videos} surface="videos" />
      <RadarLegend short />
    </section>
  );
}
export function Sources({ retrieved, squadDate, results }: { retrieved: string; squadDate: string | null; results?: { source: string; last: string | null } | null }) {
  return (
    <details className="mt-5 rounded-xl border border-analytics-line p-4 text-xs leading-relaxed text-analytics-muted">
      <summary className="cursor-pointer font-bold text-analytics-ink">{tr("Fuentes y fechas")}</summary>
      <p className="mt-2">{tr("Datos personales, trayectorias y datos del club: ")}<a className="underline" href="https://www.wikidata.org/" target="_blank" rel="noopener noreferrer">{tr("Wikidata")}</a>{tr(" (dominio público), consultado el {0}.", [day(retrieved + "T12:00:00Z")])}{squadDate && <>{tr(" Plantilla, dorsales y posiciones: ")}<a className="underline" href="https://en.wikipedia.org/" target="_blank" rel="noopener noreferrer">{tr("Wikipedia")}</a> (<a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/deed.es" target="_blank" rel="noopener noreferrer">{tr("CC BY-SA 4.0")}</a>{tr("), con cambios hasta el {0}.", [day(squadDate + "T12:00:00Z")])}</>}
        {results && <>{tr(" Resultados hasta el {0}. {1}", [day(results.last), results.source])}</>}
      </p>
      <p className="mt-2">{tr("Lo que no podemos comprobar no se muestra. Los escudos son marcas de cada club y solo lo identifican. ¿Ves un error? ")}<a className="underline" href="mailto:contacto@deldeporte.com?subject=Correcci%C3%B3n%20de%20un%20perfil">{tr("Escríbenos")}</a>.</p>
    </details>
  );
}
const BASE = "https://deldeporte.com";
export function profileHead({ title, description, path, indexable, graph }: { title: string; description: string; path: string; indexable: boolean; graph: object[] }) {
  const url = BASE + path, image = `${BASE}/analytics-og.jpg`;
  return {
    meta: [
      { title }, { name: "description", content: description },
      ...(indexable ? [] : [{ name: "robots", content: "noindex, follow" }]),
      { property: "og:title", content: title }, { property: "og:description", content: description }, { property: "og:url", content: pageUrl(url) }, { property: "og:type", content: "website" },
      { property: "og:image", content: image }, { property: "og:image:secure_url", content: image }, { property: "og:image:type", content: "image/jpeg" }, { property: "og:image:width", content: "1200" }, { property: "og:image:height", content: "675" },
      { property: "og:image:alt", content: tr("DelDeporte Analytics: estadísticas, tendencias y análisis deportivo.") },
      { name: "twitter:card", content: "summary_large_image" }, { name: "twitter:title", content: title }, { name: "twitter:description", content: description }, { name: "twitter:image", content: image },
    ],
    links: pageLinks(url),
    scripts: [{ type: "application/ld+json", children: JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replace(/</g, "\\u003c") }],
  };
}
export const crumbGraph = (items: [string, string][]) => ({ "@type": "BreadcrumbList", itemListElement: items.map(([name, path], i) => ({ "@type": "ListItem", position: i + 1, name, item: pageUrl(BASE + path) })) });
