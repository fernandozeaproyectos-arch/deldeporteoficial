import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { listByType } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";
import { RadarGrid, RadarLegend, SectionTitle } from "@/components/radar/Radar";
import { radarFeed } from "@/lib/radar.functions";

const q = queryOptions({
  queryKey: ["type", "video"],
  queryFn: () => listByType({ data: { type: "video", limit: 60 } }),
});

const radar = queryOptions({
  queryKey: ["radar", "videos"],
  queryFn: async () => {
    const [selection, creators] = await Promise.all([
      radarFeed({ data: { line: "radar", shorts: false, limit: 4 } }),
      radarFeed({ data: { line: "creadores", shorts: false, limit: 4 } }),
    ]);
    return { selection: selection.items, creators: creators.items };
  },
  staleTime: 60_000,
});

export const Route = createFileRoute("/videos")({
  loader: async ({ context }) => {
    const [own] = await Promise.all([context.queryClient.ensureQueryData(q), context.queryClient.ensureQueryData(radar).catch(() => null)]);
    return own;
  },
  head: ({loaderData}) => {
    const url = "https://deldeporte.com/videos";
    return {
      meta: [
        ...(!loaderData?.articles.length?[{name:"robots",content:"noindex,follow"}]:[]),
        { title: tr("Videos deportivos | DelDeporte.com") },
        { name: "description", content: tr("Highlights, goles, jugadas y entrevistas en video.") },
        { property: "og:title", content: tr("Videos — DelDeporte.com") },
        { property: "og:description", content: tr("Highlights y los mejores momentos en video.") },
        { property: "og:url", content: pageUrl(url) },
      ],
      links: pageLinks(url),
    };
  },
  notFoundComponent: () => <div className="p-10 text-center"><Link to="/">{tr("Volver")}</Link></div>,
  errorComponent: ({ error, reset }) => (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl">{tr("No pudimos cargar los videos")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{(error as Error).message}</p>
        <button onClick={reset} className="mt-4 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{tr("Reintentar")}</button>
      </div>
    </div>
  ),
  component: VideosPage,
});

function VideosPage() {
  const { data } = useSuspenseQuery(q);
  const { data: others } = useQuery(radar);
  const external = !!others && others.selection.length + others.creators.length > 0;
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="font-display text-4xl md:text-5xl border-b-2 border-primary pb-3">{tr("Videos")}</h1>
        <p className="mt-3 text-muted-foreground">{tr("Highlights, goles y los mejores momentos.")}</p>
        {data.articles.length === 0 ? (
          <p className="mt-10 text-center text-muted-foreground">{tr("Pronto publicaremos nuevos videos.")}</p>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {data.articles.map((a) => <ArticleCard key={a.id} article={a} size="md" />)}
          </div>
        )}
        {external && (
          <div data-radar-preview className="mt-14">
            {others.selection.length > 0 && (
              <section aria-labelledby="radar">
                <SectionTitle id="radar" kicker={tr("Selección editorial")} title={tr("Radar Deportivo")}>{tr("Lo más relevante del deporte, desde sus fuentes originales.")}</SectionTitle>
                <RadarGrid videos={others.selection} surface="videos" />
              </section>
            )}
            {others.creators.length > 0 && (
              <section aria-labelledby="creadores" className="mt-12">
                <SectionTitle id="creadores" kicker={tr("Voces independientes")} title={tr("Creadores Deportivos")}>{tr("Periodistas, analistas y creadores, en sus propios canales.")}</SectionTitle>
                <RadarGrid videos={others.creators} surface="videos" />
              </section>
            )}
            <Link to="/radar-deportivo" search={{}} className="mt-6 inline-flex min-h-11 items-center rounded-full border border-primary px-6 text-sm font-bold text-primary hover:bg-primary hover:text-primary-foreground">{tr("Ver todo el Radar Deportivo")}</Link>
            <RadarLegend />
          </div>
        )}
      </div>
      <SiteFooter />
    </div>
  );
}