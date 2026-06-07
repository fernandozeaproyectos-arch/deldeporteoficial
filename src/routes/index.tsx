import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { getHomeFeed } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";
import { LiveScores } from "@/components/LiveScores";
import { CATEGORIES, CATEGORY_MAP } from "@/lib/categories";

const feedQuery = queryOptions({
  queryKey: ["home-feed"],
  queryFn: () => getHomeFeed(),
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DelDeporte.com — Mundial 2026, fútbol y Fórmula 1" },
      {
        name: "description",
        content:
          "Portal de noticias deportivas con cobertura 24/7: Mundial 2026, fútbol global y Fórmula 1. Marcadores en vivo, relatos minuto a minuto y análisis al instante.",
      },
      { property: "og:title", content: "DelDeporte.com — Tu portal deportivo" },
      {
        property: "og:description",
        content:
          "Cobertura completa del Mundial 2026, fútbol global y Fórmula 1, con marcadores en vivo.",
      },
      { property: "og:url", content: "https://deldeporte.lovable.app/" },
    ],
    links: [{ rel: "canonical", href: "https://deldeporte.lovable.app/" }],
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
  const futbol = articles.filter((a) => a.category === "futbol").slice(0, 6);
  const f1 = articles.filter((a) => a.category === "formula-1").slice(0, 4);
  const historias = articles.filter((a) => a.category === "historias").slice(0, 3);
  const sidebar = articles.slice(5, 12);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="pb-12">
        {articles.length === 0 ? (
          <section className="mx-auto max-w-[1400px] px-4 pt-8">
            <EmptyState />
          </section>
        ) : (
          <>
            {/* HERO + side rail */}
            <section className="mx-auto max-w-[1400px] px-4 pt-6">
              <div className="grid gap-5 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  {hero && <ArticleCard article={hero} size="hero" />}
                </div>
                <aside className="lg:col-span-4 flex flex-col gap-4">
                  <div className="rounded-lg border border-border bg-card p-4">
                    <h3 className="mb-3 border-b border-border pb-2 font-display text-lg font-bold uppercase tracking-wider text-primary">
                      Lo más leído
                    </h3>
                    <ol className="space-y-3">
                      {sub.map((a, i) => (
                        <li key={a.id} className="flex gap-3">
                          <span className="font-display text-2xl font-black text-primary/30 tabular-nums leading-none">
                            {i + 1}
                          </span>
                          <Link
                            to="/noticia/$slug"
                            params={{ slug: a.slug }}
                            className="text-sm font-semibold leading-snug hover:text-primary line-clamp-3"
                          >
                            {a.title}
                          </Link>
                        </li>
                      ))}
                    </ol>
                  </div>
                </aside>
              </div>
            </section>

            {/* Mundial 2026 — flagship */}
            {mundial.length > 0 && (
              <SectionBlock title="Mundial 2026" slug="mundial-2026" subtitle="Camino a USA · México · Canadá">
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                  {mundial.map((a, i) => (
                    <ArticleCard key={a.id} article={a} size={i === 0 ? "lg" : "md"} />
                  ))}
                </div>
              </SectionBlock>
            )}

            {/* Fútbol + live sidebar */}
            <section className="mx-auto max-w-[1400px] px-4 mt-12 grid gap-8 lg:grid-cols-12">
              <div className="lg:col-span-8">
                {futbol.length > 0 && (
                  <>
                    <SectionTitle title="Fútbol" slug="futbol" />
                    <div className="mt-5 grid gap-6 md:grid-cols-2">
                      {futbol.map((a) => (
                        <ArticleCard key={a.id} article={a} size="md" />
                      ))}
                    </div>
                  </>
                )}
              </div>
              <aside className="lg:col-span-4 space-y-6">
                <LiveScores variant="compact" />
                {sidebar.length > 0 && (
                  <div className="rounded-lg border border-border bg-card p-4">
                    <h3 className="mb-3 border-b border-border pb-2 font-display text-base font-bold uppercase tracking-wider">
                      Última hora
                    </h3>
                    <div className="space-y-4">
                      {sidebar.map((a) => (
                        <ArticleCard key={a.id} article={a} size="sm" />
                      ))}
                    </div>
                  </div>
                )}
              </aside>
            </section>

            {/* F1 */}
            {f1.length > 0 && (
              <SectionBlock title="Fórmula 1" slug="formula-1" subtitle="Pilotos, escuderías y Grandes Premios">
                <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
                  {f1.map((a) => (
                    <ArticleCard key={a.id} article={a} size="md" />
                  ))}
                </div>
              </SectionBlock>
            )}

            {/* Historias */}
            {historias.length > 0 && (
              <SectionBlock title="Historias" slug="historias" subtitle="Crónicas y perfiles">
                <div className="grid gap-6 md:grid-cols-3">
                  {historias.map((a) => (
                    <ArticleCard key={a.id} article={a} size="md" />
                  ))}
                </div>
              </SectionBlock>
            )}
          </>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}

function SectionTitle({ title, slug, subtitle }: { title: string; slug?: string; subtitle?: string }) {
  return (
    <div className="flex items-end justify-between gap-3 border-b-2 border-primary pb-2">
      <div>
        <h2 className="font-display text-2xl md:text-3xl uppercase tracking-wide">{title}</h2>
        {subtitle && <p className="text-xs uppercase tracking-widest text-muted-foreground">{subtitle}</p>}
      </div>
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
  subtitle,
  children,
}: {
  title: string;
  slug: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mx-auto max-w-[1400px] px-4 mt-12">
      <SectionTitle title={title} slug={slug} subtitle={subtitle} />
      <div className="mt-6">{children}</div>
    </section>
  );
}

function EmptyState() {
  return (
    <div className="rounded-lg border border-border bg-card p-12 text-center">
      <h1 className="font-display text-4xl">Preparando la redacción…</h1>
      <p className="mt-3 text-muted-foreground">
        Estamos generando las primeras noticias del día. Vuelve en unos minutos o recarga la página.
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
