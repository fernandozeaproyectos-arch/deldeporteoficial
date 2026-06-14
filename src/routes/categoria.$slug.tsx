import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { listArticles } from "@/lib/articles.functions";
import { CATEGORY_MAP, type CategorySlug } from "@/lib/categories";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";
import { LiveScores } from "@/components/LiveScores";

const LIVE_TABS: Record<string, "mundial-2026" | "futbol" | "formula-1"> = {
  "mundial-2026": "mundial-2026",
  futbol: "futbol",
  "formula-1": "formula-1",
};

const VALID = ["mundial-2026", "futbol", "formula-1", "nba", "tenis", "nfl", "motogp", "historias"] as const;

const catQuery = (slug: CategorySlug) =>
  queryOptions({
    queryKey: ["category", slug],
    queryFn: () => listArticles({ data: { category: slug, limit: 60 } }),
  });

export const Route = createFileRoute("/categoria/$slug")({
  beforeLoad: ({ params }) => {
    if (!VALID.includes(params.slug as CategorySlug)) throw notFound();
  },
  loader: ({ context, params }) =>
    context.queryClient.ensureQueryData(catQuery(params.slug as CategorySlug)),
  head: ({ params }) => {
    const c = CATEGORY_MAP[params.slug as CategorySlug];
    const url = `https://deldeporte.com/categoria/${params.slug}`;
    return {
      meta: [
        { title: `${c?.name ?? "Categoría"} — DelDeporte.com` },
        { name: "description", content: c?.description ?? "Noticias deportivas" },
        { property: "og:title", content: `${c?.name} — DelDeporte.com` },
        { property: "og:description", content: c?.description ?? "" },
        { property: "og:url", content: url },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [{
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Inicio", item: "https://deldeporte.com/" },
            { "@type": "ListItem", position: 2, name: c?.name ?? params.slug, item: url },
          ],
        }),
      }],
    };
  },
  notFoundComponent: () => (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h1 className="font-display text-5xl">Categoría no encontrada</h1>
        <Link to="/" className="mt-4 inline-block text-primary underline">Volver al inicio</Link>
      </div>
    </div>
  ),
  errorComponent: ({ error, reset }) => (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl">No pudimos cargar esta categoría</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>
        <button onClick={reset} className="mt-4 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          Reintentar
        </button>
      </div>
    </div>
  ),
  component: CategoryPage,
});

function CategoryPage() {
  const { slug } = Route.useParams();
  const cat = CATEGORY_MAP[slug as CategorySlug];
  const { data } = useSuspenseQuery(catQuery(slug as CategorySlug));
  const articles = data.articles;
  const featured = articles[0];
  const rest = articles.slice(1);
  const liveTab = LIVE_TABS[slug];

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <header className="border-b-2 border-primary pb-4">
          <div className="text-xs font-bold uppercase tracking-[0.3em] text-primary">Sección</div>
          <h1 className="mt-1 font-display text-5xl md:text-6xl">{cat?.name}</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">{cat?.description}</p>
        </header>

        {liveTab && (
          <div className="mt-8">
            <LiveScores variant="full" tabs={[liveTab]} defaultTab={liveTab} />
          </div>
        )}

        {articles.length === 0 ? (
          <div className="mt-12 rounded border border-border bg-card p-10 text-center text-muted-foreground">
            Aún no hay noticias en esta sección. Vuelve pronto.
          </div>
        ) : (
          <>
            {featured && (
              <div className="mt-8">
                <ArticleCard article={featured} size="hero" />
              </div>
            )}
            <div className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {rest.map((a) => (
                <ArticleCard key={a.id} article={a} size="md" />
              ))}
            </div>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
