import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Originals, RadarGrid, RadarLegend, RadarShorts, SectionTitle } from "@/components/radar/Radar";
import { listOriginalVideos } from "@/lib/articles.functions";
import { CATEGORY_MAP } from "@/lib/categories";
import { FOOTBALL_REGIONS } from "@/lib/football-region";
import { RADAR_SPORTS, RADAR_TOPICS, type RadarCard, type RadarSport, type RadarTopic } from "@/lib/radar";
import { radarFeed } from "@/lib/radar.functions";

const one = <T extends string>(list: readonly T[]) => z.enum(list as unknown as [T, ...T[]]).optional().catch(undefined);
const search = z.object({
  linea: one(["radar", "creadores"] as const),
  deporte: one(RADAR_SPORTS),
  competicion: one(FOOTBALL_REGIONS.map((r) => r.slug)),
  tema: one(Object.keys(RADAR_TOPICS) as RadarTopic[]),
});
type Search = z.infer<typeof search>;
const query = (s: Search) => ({ line: s.linea, sport: s.deporte, competition: s.competicion, topic: s.tema });
const PAGE = 12;
const url = "https://deldeporte.com/radar-deportivo";
const title = "Radar Deportivo: videos del deporte desde sus canales oficiales | DelDeporte";
const description = "Lo más relevante del deporte, desde sus fuentes originales: selección editorial de videos de clubes, ligas, medios y creadores, junto a las producciones propias de DelDeporte.";

export const Route = createFileRoute("/radar-deportivo")({
  validateSearch: search,
  loaderDeps: ({ search: s }) => s,
  loader: async ({ deps }) => {
    const [videos, shorts, originals] = await Promise.all([
      radarFeed({ data: { ...query(deps), shorts: false, limit: PAGE } }),
      radarFeed({ data: { ...query(deps), shorts: true, limit: 6 } }),
      listOriginalVideos({ data: { limit: 5 } }),
    ]);
    return { videos, shorts, originals: originals.articles, filtered: Object.values(deps).some(Boolean) };
  },
  head: ({ loaderData: d }) => ({
    meta: [
      { title },
      { name: "description", content: description },
      // Filters repeat the same cards, and a handful of links is not a page worth indexing.
      ...(!d || d.filtered || d.videos.items.length < 8 || !d.originals.length ? [{ name: "robots", content: "noindex,follow" }] : []),
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:url", content: pageUrl(url) },
    ],
    links: pageLinks(url),
  }),
  component: RadarPage,
});

const chip = (active: boolean) =>
  `inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors ${active ? "border-primary bg-primary text-primary-foreground" : "border-border hover:border-primary hover:text-primary"}`;

function RadarPage() {
  const s = Route.useSearch();
  const data = Route.useLoaderData();
  const { videos, shorts, originals, filtered } = data;
  const [extra, setExtra] = useState<RadarCard[]>([]);
  const [more, setMore] = useState(videos.more);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState(false);
  useEffect(() => { setExtra([]); setMore(videos.more); setProblem(false); }, [videos]);
  const shown = [...videos.items, ...extra.filter((v) => !videos.items.some((x) => x.id === v.id))];
  const football = !s.deporte || s.deporte === "futbol";
  const competitions = FOOTBALL_REGIONS.filter((r) => videos.competitions.includes(r.slug) || r.slug === s.competicion);
  const navigate = Route.useNavigate();
  const set = (patch: Partial<Search>) => navigate({ search: (old) => ({ ...old, ...patch }), resetScroll: false });
  async function load() {
    setBusy(true);
    setProblem(false);
    try {
      const next = await radarFeed({ data: { ...query(s), shorts: false, offset: videos.items.length + extra.length, limit: PAGE } });
      setExtra((old) => [...old, ...next.items]);
      setMore(next.more);
    } catch {
      setProblem(true);
    } finally {
      setBusy(false);
    }
  }
  const empty = !shown.length && !shorts.items.length;
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <header className="border-b-2 border-primary pb-4">
          <p className="text-xs font-bold uppercase tracking-[0.3em] text-primary">{tr("Videos")}</p>
          <h1 className="mt-1 font-display text-5xl md:text-6xl">{tr("Radar Deportivo")}</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">{tr("Lo más relevante del deporte, desde sus fuentes originales.")}</p>
        </header>

        {!filtered && <Originals articles={originals} surface="radar" />}

        {(!empty || filtered) && (
          <section aria-labelledby="radar" className="mt-12">
            <SectionTitle id="radar" kicker={tr("Selección editorial")} title={tr("En sus canales originales")}>{tr("Elegimos videos publicados por clubes, ligas, medios y creadores. Al pulsar uno se abre en YouTube.")}</SectionTitle>
            <nav aria-label={tr("Filtrar por deporte")} className="-mx-4 mt-5 flex gap-2 overflow-x-auto px-4 pb-1">
              <Link to="/radar-deportivo" search={{ linea: s.linea, tema: s.tema }} resetScroll={false} aria-current={!s.deporte ? "true" : undefined} className={chip(!s.deporte)}>{tr("Todos")}</Link>
              {RADAR_SPORTS.filter((x) => videos.sports.includes(x) || x === s.deporte).map((x: RadarSport) => (
                <Link key={x} to="/radar-deportivo" search={{ linea: s.linea, tema: s.tema, deporte: x }} resetScroll={false} aria-current={s.deporte === x ? "true" : undefined} className={chip(s.deporte === x)}>{tr(CATEGORY_MAP[x].short)}</Link>
              ))}
            </nav>
            <div className="mt-3 grid gap-3 sm:flex sm:flex-wrap">
              <Choice label={tr("Fuente")} value={s.linea} onChange={(v) => set({ linea: v as Search["linea"] })} options={[["radar", tr("Medios, clubes y ligas")], ["creadores", tr("Creadores")]]} />
              {football && competitions.length > 0 && <Choice label={tr("Competición o país")} value={s.competicion} onChange={(v) => set({ competicion: v as Search["competicion"] })} options={competitions.map((r) => [r.slug, r.name])} />}
              <Choice label={tr("Tema")} value={s.tema} onChange={(v) => set({ tema: v as Search["tema"] })} options={Object.entries(RADAR_TOPICS).map(([id, name]) => [id, tr(name)] as [string, string])} />
            </div>
            {empty && <p role="status" className="mt-8 rounded-xl border border-border p-8 text-center text-muted-foreground">{tr("No hay videos recientes con estos filtros. ")}<Link to="/radar-deportivo" search={{}} className="font-semibold text-primary underline">{tr("Ver todos")}</Link></p>}
            <RadarGrid videos={shown} surface="radar" />
            {more && (
              <div className="mt-6 text-center">
                <button type="button" onClick={load} disabled={busy} className="min-h-11 rounded-full border border-primary px-6 text-sm font-bold text-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-60">{busy ? "Cargando…" : tr("Ver más videos")}</button>
              </div>
            )}
            {problem && <p role="alert" className="mt-3 text-center text-sm">{tr("No pudimos cargar más videos. Inténtalo de nuevo.")}</p>}
          </section>
        )}
        {shorts.items.length > 0 && (
          <section aria-labelledby="shorts" className="mt-12">
            <SectionTitle id="shorts" kicker={tr("En vertical")} title={tr("Shorts")} />
            <RadarShorts videos={shorts.items} surface="radar" />
          </section>
        )}
        {empty && !filtered && <p className="mt-10 text-center text-muted-foreground">{tr("Estamos preparando la primera selección. Mientras tanto, mira ")}<Link to="/videos" className="font-semibold text-primary underline">{tr("nuestros videos")}</Link>.</p>}
        {!empty && <RadarLegend />}
      </main>
      <SiteFooter />
    </div>
  );
}

function Choice({ label, value, options, onChange }: { label: string; value?: string; options: [string, string][]; onChange: (value?: string) => void }) {
  return (
    <label className="grid gap-1 text-xs font-semibold text-muted-foreground">
      {label}
      <select value={value ?? ""} onChange={(e) => onChange(e.target.value || undefined)} className="min-h-11 w-full rounded-lg border border-border bg-background px-3 text-sm text-foreground sm:w-auto">
        <option value="">{tr("Todo")}</option>
        {options.map(([v, name]) => <option key={v} value={v}>{name}</option>)}
      </select>
    </label>
  );
}
