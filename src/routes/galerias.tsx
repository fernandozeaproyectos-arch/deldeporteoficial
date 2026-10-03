import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { listByType } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";

const q = queryOptions({
  queryKey: ["type", "galeria"],
  queryFn: () => listByType({ data: { type: "galeria", limit: 60 } }),
});

export const Route = createFileRoute("/galerias")({
  loader: ({ context }) => context.queryClient.ensureQueryData(q),
  head: () => {
    const url = "https://deldeporte.com/galerias";
    return {
      meta: [
        { title: "Galerías de fotos deportivas | DelDeporte.com" },
        { name: "description", content: "Las mejores imágenes del deporte: partidos, celebraciones, conferencias y más." },
        { property: "og:title", content: "Galerías — DelDeporte.com" },
        { property: "og:description", content: "Las mejores imágenes del deporte." },
        { property: "og:url", content: url },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  notFoundComponent: () => <div className="p-10 text-center"><Link to="/">Volver</Link></div>,
  errorComponent: ({ error, reset }) => (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl">No pudimos cargar las galerías</h1>
        <p className="mt-2 text-sm text-muted-foreground">{(error as Error).message}</p>
        <button onClick={reset} className="mt-4 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Reintentar</button>
      </div>
    </div>
  ),
  component: GaleriasPage,
});

function GaleriasPage() {
  const { data } = useSuspenseQuery(q);
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="font-display text-4xl md:text-5xl border-b-2 border-primary pb-3">Galerías</h1>
        <p className="mt-3 text-muted-foreground">Las mejores imágenes del deporte.</p>
        {data.articles.length === 0 ? (
          <p className="mt-10 text-center text-muted-foreground">Pronto publicaremos nuevas galerías.</p>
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