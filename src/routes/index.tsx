import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { getHomeFeed } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";
import { LiveScores } from "@/components/LiveScores";
import { HeroSlider } from "@/components/HeroSlider";


import { CATEGORIES, CATEGORY_MAP } from "@/lib/categories";

const feedQuery = queryOptions({
  queryKey: ["home-feed"],
  queryFn: () => getHomeFeed(),
  refetchInterval: 30_000,
  refetchOnWindowFocus: true,
  staleTime: 10_000,
});

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DelDeporte.com — Mundial 2026, fútbol, F1, NBA, Tenis y más" },
      {
        name: "description",
        content:
          "Portal de noticias deportivas con cobertura 24/7: Mundial 2026, fútbol, Fórmula 1, NBA, tenis, NFL y MotoGP. Marcadores en vivo y relatos minuto a minuto.",
      },
      { property: "og:title", content: "DelDeporte.com — Tu portal deportivo" },
      {
        property: "og:description",
        content:
          "Cobertura del Mundial 2026, fútbol, F1, NBA, tenis y más con marcadores en vivo.",
      },
      { property: "og:url", content: "https://deldeporte.com/" },
      { property: "og:image", content: "https://deldeporte.com/og-default.jpg" },
      { name: "twitter:image", content: "https://deldeporte.com/og-default.jpg" },
    ],
    links: [{ rel: "canonical", href: "https://deldeporte.com/" }],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(feedQuery),
  component: Home,
});

function Home() {
  const { data } = useSuspenseQuery(feedQuery);
  const articles = data.articles;

  const sliderArticles = articles.slice(0, 6);
  const related = articles.slice(6, 11); // 5 related at slider height
  const mundialBase = articles.filter((a) => a.category === "mundial-2026");
  const mundialRegex = /mundial|world cup|fifa|usa\s*2026|seleccion|selección|eliminator|clasificator/i;
  const mundialFillers = articles.filter(
    (a) =>
      a.category !== "mundial-2026" &&
      !mundialBase.some((m) => m.id === a.id) &&
      (mundialRegex.test(a.title) || mundialRegex.test(a.excerpt ?? "")),
  );
  const mundialAll = [...mundialBase, ...mundialFillers];
  const mundial = mundialAll.slice(0, 6);
  const futbolBase = articles.filter((a) => a.category === "futbol").slice(0, 6);
  // Si no hay futbol "no-mundial", llenamos con mas noticias del Mundial 2026
  const futbol = futbolBase.length > 0 ? futbolBase : mundialAll.slice(6, 12);
  const futbolSectionTitle = futbolBase.length > 0 ? "Fútbol" : "Más del Mundial 2026";
  const futbolSectionSlug = futbolBase.length > 0 ? "futbol" : "mundial-2026";
  const f1 = articles.filter((a) => a.category === "formula-1").slice(0, 4);
  const nba = articles.filter((a) => a.category === "nba").slice(0, 4);
  const tenis = articles.filter((a) => a.category === "tenis").slice(0, 4);
  const historias = articles.filter((a) => a.category === "historias").slice(0, 3);
  const sidebar = articles.slice(11, 18);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <div className="mx-auto flex max-w-[1600px] gap-6 px-2 xl:px-4">
        <main className="min-w-0 flex-1 pb-12">

        {articles.length === 0 ? (
          <section className="mx-auto max-w-[1400px] px-4 pt-8">
            <EmptyState />
          </section>
        ) : (
          <>
            {/* HERO: slider (left) + related news (right) — equal height */}
            <section className="mx-auto max-w-[1400px] px-4 pt-6">
              <div className="grid gap-5 lg:grid-cols-12">
                <div className="lg:col-span-8">
                  <div className="h-[420px] md:h-[480px] lg:h-[540px]">
                    <HeroSlider articles={sliderArticles} />
                  </div>
                </div>
                <aside className="lg:col-span-4">
                  <div className="flex h-[420px] md:h-[480px] lg:h-[540px] flex-col rounded-lg border border-border bg-card">
                    <h3 className="border-b border-border px-4 py-3 font-display text-sm font-bold uppercase tracking-widest text-primary">
                      Noticias relacionadas
                    </h3>
                    <ol className="flex-1 divide-y divide-border overflow-y-auto">
                      {related.map((a, i) => (
                        <li key={a.id}>
                          <Link
                            to="/noticia/$slug"
                            params={{ slug: a.slug }}
                            className="flex gap-3 p-3 hover:bg-secondary/60 transition"
                          >
                            {a.image_url ? (
                              <img
                                src={a.image_url}
                                alt=""
                                loading="lazy"
                                className="h-16 w-24 shrink-0 rounded object-cover"
                              />
                            ) : (
                              <div className="h-16 w-24 shrink-0 rounded bg-muted" />
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-widest text-primary">
                                <span className="tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                                <span>· {CATEGORY_MAP[a.category]?.short ?? a.category}</span>
                              </div>
                              <h4 className="mt-0.5 text-sm font-semibold leading-snug line-clamp-3 hover:text-primary">
                                {a.title}
                              </h4>
                            </div>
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
              <section className="mx-auto max-w-[1400px] px-4 mt-12">
                <SectionTitle title="Mundial 2026" slug="mundial-2026" subtitle="Camino a USA · México · Canadá" />
                <div className="mt-6 grid gap-6 lg:grid-cols-12">
                  <div className="lg:col-span-8">
                    <div className="grid gap-6 md:grid-cols-2">
                      {mundial.map((a, i) => (
                        <ArticleCard key={a.id} article={a} size={i === 0 ? "lg" : "md"} />
                      ))}
                    </div>
                  </div>
                  <aside className="lg:col-span-4">
                    <div className="lg:sticky lg:top-20">
                      <LiveScores variant="compact" tabs={["mundial-2026"]} />
                    </div>
                  </aside>
                </div>
              </section>
            )}

            {/* Fútbol */}
            <section className="mx-auto max-w-[1400px] px-4 mt-12 grid gap-8 lg:grid-cols-12">
              <div className="lg:col-span-8">
                {futbol.length > 0 && (
                  <>
                    <SectionTitle title={futbolSectionTitle} slug={futbolSectionSlug} />
                    <div className="mt-5 grid gap-6 md:grid-cols-2">
                      {futbol.map((a) => (
                        <ArticleCard key={a.id} article={a} size="md" />
                      ))}
                    </div>
                  </>
                )}
              </div>
              <aside className="lg:col-span-4 space-y-6">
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

            {/* NBA + Tenis side-by-side */}
            {(nba.length > 0 || tenis.length > 0) && (
              <section className="mx-auto max-w-[1400px] px-4 mt-12 grid gap-10 md:grid-cols-2">
                {nba.length > 0 && (
                  <div>
                    <SectionTitle title="NBA" slug="nba" />
                    <div className="mt-5 grid gap-5 sm:grid-cols-2">
                      {nba.slice(0, 4).map((a) => (
                        <ArticleCard key={a.id} article={a} size="md" />
                      ))}
                    </div>
                  </div>
                )}
                {tenis.length > 0 && (
                  <div>
                    <SectionTitle title="Tenis" slug="tenis" />
                    <div className="mt-5 grid gap-5 sm:grid-cols-2">
                      {tenis.slice(0, 4).map((a) => (
                        <ArticleCard key={a.id} article={a} size="md" />
                      ))}
                    </div>
                  </div>
                )}
              </section>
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
      </div>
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
