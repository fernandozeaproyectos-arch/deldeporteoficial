import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { listByType } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";

const q = queryOptions({
  queryKey: ["type", "podcast"],
  queryFn: () => listByType({ data: { type: "podcast", limit: 60 } }),
});

export const Route = createFileRoute("/podcasts")({
  loader: ({ context }) => context.queryClient.ensureQueryData(q),
  head: () => {
    const url = "https://deldeporte.com/podcasts";
    return {
      meta: [
        { title: tr("Podcasts deportivos | DelDeporte.com") },
        { name: "description", content: tr("Análisis, entrevistas y debates deportivos en audio.") },
        { property: "og:title", content: tr("Podcasts — DelDeporte.com") },
        { property: "og:description", content: tr("Escucha nuestros programas y análisis.") },
        { property: "og:url", content: pageUrl(url) },
      ],
      links: pageLinks(url),
    };
  },
  notFoundComponent: () => <div className="p-10 text-center"><Link to="/">{tr("Volver")}</Link></div>,
  errorComponent: ({ error, reset }) => (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl">{tr("No pudimos cargar los podcasts")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{(error as Error).message}</p>
        <button onClick={reset} className="mt-4 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{tr("Reintentar")}</button>
      </div>
    </div>
  ),
  component: PodcastsPage,
});

function PodcastsPage() {
  const { data } = useSuspenseQuery(q);
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-5xl px-4 py-8">
        <h1 className="font-display text-4xl md:text-5xl border-b-2 border-primary pb-3">{tr("Podcasts")}</h1>
        <p className="mt-3 text-muted-foreground">{tr("Análisis, entrevistas y debates en audio.")}</p>
        {data.articles.length === 0 ? (
          <p className="mt-10 text-center text-muted-foreground">{tr("Pronto publicaremos nuevos episodios.")}</p>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-2">
            {data.articles.map((a) => <ArticleCard key={a.id} article={a} size="md" />)}
          </div>
        )}
      </div>
      <SiteFooter />
    </div>
  );
}