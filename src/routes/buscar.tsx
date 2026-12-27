import { tr } from "@/lib/i18n/core";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { searchArticles } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";
import { PeopleResults } from "@/components/PeopleResults";
import { ProfileResults } from "@/components/profiles/Finder";

export const Route = createFileRoute("/buscar")({
  validateSearch: (s: Record<string, unknown>) => ({
    q: typeof s.q === "string" ? s.q : "",
  }),
  head: ({ match }) => {
    const q = (match.search as { q?: string }).q ?? "";
    return {
      meta: [
        { title: q ? tr("Resultados para \"{0}\" — DelDeporte.com", [q]) : tr("Buscar — DelDeporte.com") },
        { name: "description", content: tr("Buscador de noticias deportivas en DelDeporte.com.") },
        { name: "robots", content: "noindex,follow" },
      ],
    };
  },
  component: SearchPage,
});

function SearchPage() {
  const { q } = Route.useSearch();
  const search = useServerFn(searchArticles);
  const { data, isLoading } = useQuery({
    queryKey: ["search", q],
    queryFn: () => search({ data: { q } }),
    enabled: q.length > 0,
  });

  const results = data?.articles ?? [];

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="font-display text-3xl md:text-4xl">
          {q ? <>{tr("Resultados para ")}<span className="text-primary">"{q}"</span></> : tr("Buscar noticias")}
        </h1>
        {!q && (
          <p className="mt-2 text-sm text-muted-foreground">{tr("Escribe en el buscador del encabezado para empezar.")}</p>
        )}
        <PeopleResults people={data?.people ?? []} className="mt-6 max-w-2xl rounded-xl border border-border bg-card p-3" />
        <ProfileResults text={q} className="mt-6 max-w-2xl rounded-xl border border-border bg-card p-3" />
        {q && isLoading && (
          <p className="mt-6 text-sm text-muted-foreground">{tr("Buscando…")}</p>
        )}
        {q && !isLoading && results.length === 0 && (
          <div className="mt-8 rounded-lg border border-border bg-card p-8 text-center text-muted-foreground">{tr("No encontramos noticias para esa búsqueda.")}<div className="mt-3">
              <Link to="/" className="text-primary underline text-sm">{tr("Volver al inicio")}</Link>
            </div>
          </div>
        )}
        {results.length > 0 && (
          <div className="mt-8 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
            {results.map((a) => (
              <ArticleCard key={a.id} article={a} size="md" />
            ))}
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
