import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { listByType } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";

const q = queryOptions({
  queryKey: ["type", "video"],
  queryFn: () => listByType({ data: { type: "video", limit: 60 } }),
});

export const Route = createFileRoute("/videos")({
  loader: ({ context }) => context.queryClient.ensureQueryData(q),
  head: ({loaderData}) => {
    const url = "https://deldeporte.com/videos";
    return {
      meta: [
        ...(!loaderData?.articles.length?[{name:"robots",content:"noindex,follow"}]:[]),
        { title: "Videos deportivos | DelDeporte.com" },
        { name: "description", content: "Highlights, goles, jugadas y entrevistas en video." },
        { property: "og:title", content: "Videos — DelDeporte.com" },
        { property: "og:description", content: "Highlights y los mejores momentos en video." },
        { property: "og:url", content: url },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  notFoundComponent: () => <div className="p-10 text-center"><Link to="/">Volver</Link></div>,
  errorComponent: ({ error, reset }) => (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl">No pudimos cargar los videos</h1>
        <p className="mt-2 text-sm text-muted-foreground">{(error as Error).message}</p>
        <button onClick={reset} className="mt-4 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Reintentar</button>
      </div>
    </div>
  ),
  component: VideosPage,
});

function VideosPage() {
  const { data } = useSuspenseQuery(q);
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="font-display text-4xl md:text-5xl border-b-2 border-primary pb-3">Videos</h1>
        <p className="mt-3 text-muted-foreground">Highlights, goles y los mejores momentos.</p>
        {data.articles.length === 0 ? (
          <p className="mt-10 text-center text-muted-foreground">Pronto publicaremos nuevos videos.</p>
        ) : (
          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
            {data.articles.map((a) => <ArticleCard key={a.id} article={a} size="md" />)}
          </div>
        )}
      </div>
      <SiteFooter />
    </div>
  );
}