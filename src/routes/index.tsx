import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { getHomeFeed } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";
import { LiveScores } from "@/components/LiveScores";
import { CATEGORIES, CATEGORY_MAP } from "@/lib/categories";
import { Link } from "@tanstack/react-router";

const feedQuery = queryOptions({
  queryKey: ["home-feed"],
  queryFn: () => getHomeFeed(),
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DelDeporte.com — Noticias deportivas, Mundial 2026, Champions y F1" },
      {
        name: "description",
        content:
          "Portal de noticias deportivas con cobertura 24/7 del Mundial 2026, la Champions League, fútbol mundial y Fórmula 1. Actualizado cada pocas horas.",
      },
      { property: "og:title", content: "DelDeporte.com — Tu portal deportivo" },
      {
        property: "og:description",
        content: "Cobertura completa del Mundial 2026, Champions League, fútbol global y Fórmula 1.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(feedQuery),
  component: Home,
});

function Home() {
  const { data } = useSuspenseQuery(feedQuery);
  const articles = data.articles;

  const hero = articles[0];
  const sub = articles.slice(1, 5);
  const mundial = articles.filter((a) => a.category === "mundial-2026").slice(0, 6);
  const champions = articles.filter((a) => a.category === "champions").slice(0, 4);
  const futbol = articles.filter((a) => a.category === "futbol").slice(0, 4);
  const f1 = articles.filter((a) => a.category === "formula-1").slice(0, 3);
  const historias = articles.filter((a) => a.category === "historias").slice(0, 3);
  const sidebar = articles.slice(5, 11);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        {/* Hero */}
        <section className="mx-auto max-w-7xl px-4 pt-6">
          {hero ? (
            <div className="grid gap-5 lg:grid-cols-3">
              <div className="lg:col-span-2">
                <ArticleCard article={hero} size="hero" />
              </div>
              <aside className="flex flex-col gap-5">
                {sub.map((a) => (
                  <ArticleCard key={a.id} article={a} size="sm" />
                ))}
              </aside>
            </div>
          ) : (
            <EmptyState />
          )}
        </section>

        {/* Mundial 2026 — destacada */}
        {mundial.length > 0 && (
          <SectionBlock title="Especial Mundial 2026" slug="mundial-2026" accent>
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {mundial.map((a, i) => (
                <ArticleCard key={a.id} article={a} size={i === 0 ? "lg" : "md"} />
              ))}
            </div>
          </SectionBlock>
        )}

        {/* Champions */}
        {champions.length > 0 && (
          <SectionBlock title="UEFA Champions League" slug="champions">
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {champions.map((a) => (
                <ArticleCard key={a.id} article={a} size="md" />
              ))}
            </div>
          </SectionBlock>
        )}

        {/* Two-column: Fútbol + Live scores sidebar */}
        {(futbol.length > 0 || sidebar.length > 0) && (
          <section className="mx-auto max-w-7xl px-4 mt-16 grid gap-10 lg:grid-cols-3">
            {futbol.length > 0 && (
              <div className="lg:col-span-2">
                <SectionTitle title="Fútbol mundial" slug="futbol" />
                <div className="mt-6 grid gap-6 md:grid-cols-2">
                  {futbol.map((a) => (
                    <ArticleCard key={a.id} article={a} size="md" />
                  ))}
                </div>
              </div>
            )}
            <aside className="lg:col-span-1 space-y-8">
              <LiveScores variant="compact" />
              {sidebar.length > 0 && (
                <div>
                  <SectionTitle title="Lo más reciente" />
                  <div className="mt-6 space-y-4">
                    {sidebar.map((a) => (
                      <ArticleCard key={a.id} article={a} size="sm" />
                    ))}
                  </div>
                </div>
              )}
            </aside>
          </section>
        )}

        {/* F1 */}
        {f1.length > 0 && (
          <SectionBlock title="Fórmula 1" slug="formula-1">
            <div className="grid gap-6 md:grid-cols-3">
              {f1.map((a) => (
                <ArticleCard key={a.id} article={a} size="md" />
              ))}
            </div>
          </SectionBlock>
        )}

        {/* Historias */}
        {historias.length > 0 && (
          <SectionBlock title="Historias del deporte" slug="historias">
            <div className="grid gap-6 md:grid-cols-3">
              {historias.map((a) => (
                <ArticleCard key={a.id} article={a} size="md" />
              ))}
            </div>
          </SectionBlock>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

function SectionTitle({ title, slug }: { title: string; slug?: string }) {
  return (
    <div className="flex items-end justify-between gap-3 border-b-2 border-primary pb-2">
      <h2 className="font-display text-3xl md:text-4xl">{title}</h2>
      {slug && (
        <Link
          to="/categoria/$slug"
          params={{ slug }}
          className="text-xs font-bold uppercase tracking-widest text-primary hover:underline"
        >
          Ver todo →
        </Link>
      )}
    </div>
  );
}

function SectionBlock({
  title,
  slug,
  accent,
  children,
}: {
  title: string;
  slug: string;
  accent?: boolean;
  children: React.ReactNode;
}) {
  return (
    <section className={`mx-auto max-w-7xl px-4 mt-16 ${accent ? "relative" : ""}`}>
      {accent && <div className="absolute inset-x-0 -top-8 h-px bg-gradient-to-r from-transparent via-primary to-transparent" />}
      <SectionTitle title={title} slug={slug} />
      <div className="mt-6">{children}</div>
    </section>
  );
}

function EmptyState() {
  return (
    <div className="rounded-lg border border-border bg-card p-12 text-center">
      <h1 className="font-display text-4xl">Preparando la redacción…</h1>
      <p className="mt-3 text-muted-foreground">
        Estamos generando las primeras noticias. Vuelve en unos segundos o recarga la página.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {CATEGORIES.map((c) => (
          <Link
            key={c.slug}
            to="/categoria/$slug"
            params={{ slug: c.slug }}
            className="rounded border border-border px-3 py-1.5 text-xs font-semibold uppercase tracking-widest hover:bg-secondary"
          >
            {CATEGORY_MAP[c.slug].short}
          </Link>
        ))}
      </div>
    </div>
  );
}
