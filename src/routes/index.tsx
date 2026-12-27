import { HomeAnalytics, homeRacesQuery } from "@/components/HomeAnalytics";
import { ClubsAndPlayers, newsPlayersQuery } from "@/components/profiles/Discover";
import { RadarPreview, radarPreviewQuery } from "@/components/radar/RadarPreview";
import { TalentBanner } from "@/components/TalentBanner";
import { BureauHome, bureauQuery } from "@/components/Bureau";
import { RecentPublishedNews } from "@/components/RecentPublishedNews";
import { hasReadyCover } from "@/lib/cover-delivery";
import { CoverBoundary } from "@/components/CoverBoundary";
import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { getHomeFeed, type ArticleRow } from "@/lib/articles.functions";
import { mosaicCoverKey, mosaicColumns, pairHomeCategories, pickHomeCategory, pickLatestHeadlines } from "@/lib/home-feed";
import { pickHomeStories } from "@/lib/stories";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";
import { LiveScores } from "@/components/LiveScores";
import { HeroSlider } from "@/components/HeroSlider";
import { FootballTag } from "@/components/FootballTag";
import { SmartCover } from "@/components/SmartCover";
import { fixturesQuery } from "@/components/FootballFixtures";


import { CATEGORY_MAP } from "@/lib/categories";
import { PUBLIC_CATEGORIES, sectionCategories } from "@/lib/public-sections";
import { editorialScore } from "@/lib/news-priority";
import { isDisplayable } from "@/lib/display-quality";
import { HOME_SOCIAL_IMAGE, HOME_SOCIAL_IMAGE_ALT, HOME_SOCIAL_TITLE, HOME_SOCIAL_DESCRIPTION } from "@/lib/social-preview";

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diff / 60000);
  if (min < 1) return "Ahora mismo";
  if (min < 60) return `Hace ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `Hace ${h} h`;
  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
    timeZone: "America/Mexico_City",
  }).format(new Date(iso));
}

function formatHomeDate(iso: string): string {
  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "short",
    timeZone: "America/Mexico_City",
  }).format(new Date(iso)).replace(".", "");
}

/** Tiempo relativo sólo en cliente: evita desajustes de hidratación. */
function TimeAgo({ iso }: { iso: string }) {
  const [label, setLabel] = useState<string | null>(null);
  useEffect(() => {
    setLabel(timeAgo(iso));
    const t = setInterval(() => setLabel(timeAgo(iso)), 60_000);
    return () => clearInterval(t);
  }, [iso]);
  if (!label) return null;
  return <>{label}</>;
}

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
      { title: "DelDeporte.com — Fútbol, F1, NBA, Tenis, NFL y MotoGP" },
      {
        name: "description",
        content:
          "Portal de noticias deportivas con cobertura 24/7: fútbol, Fórmula 1, NBA, tenis, NFL y MotoGP. Marcadores y resultados de fútbol en directo.",
      },
      { property: "og:title", content: HOME_SOCIAL_TITLE },
      { property: "og:description", content: HOME_SOCIAL_DESCRIPTION },
      { property: "og:url", content: "https://deldeporte.com/" },
      { property: "og:type", content: "website" },
      { property: "og:image", content: HOME_SOCIAL_IMAGE },
      { property: "og:image:secure_url", content: HOME_SOCIAL_IMAGE },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "630" },
      { property: "og:image:alt", content: HOME_SOCIAL_IMAGE_ALT },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "twitter:title", content: HOME_SOCIAL_TITLE },
      { name: "twitter:description", content: HOME_SOCIAL_DESCRIPTION },
      { name: "twitter:image", content: HOME_SOCIAL_IMAGE },
      { name: "twitter:image:alt", content: HOME_SOCIAL_IMAGE_ALT },
    ],
    links: [{ rel: "canonical", href: "https://deldeporte.com/" }],
  }),
  loader: async ({ context }) => {
    // El ticker se precarga en el servidor; nunca llama a API-Football.
    const [feed] = await Promise.all([
      context.queryClient.ensureQueryData(feedQuery),
      context.queryClient.prefetchQuery(bureauQuery),
      context.queryClient.prefetchQuery(homeRacesQuery),
      context.queryClient.prefetchQuery(newsPlayersQuery),
      context.queryClient.prefetchQuery(radarPreviewQuery()),
      context.queryClient.ensureQueryData(fixturesQuery("board")).catch(() => null),
      context.queryClient.ensureQueryData(fixturesQuery("live")).catch(() => null),
    ]);
    return feed;
  },
  component: Home,
});

function Home() {
  const { data } = useSuspenseQuery(feedQuery);
  const [failedCovers, setFailedCovers] = useState<ReadonlySet<string>>(() => new Set());
  function markFailedCover(article: ArticleRow) {
    const key = mosaicCoverKey(article);
    setFailedCovers((previous) => previous.has(key) ? previous : new Set([...previous, key]));
  }
  // Filtro editorial determinista: los titulares defectuosos no se usan como
  // contenido visible (siguen accesibles por su URL, archivo y categoría).
  const displayable = data.articles.filter((a) => isDisplayable(a as any));
  // Las recuperaciones de archivo nunca compiten con la actualidad: quedan
  // fuera del hero, de "Ahora" y de "Lo más importante"; sólo pueden aparecer
  // al final de su sección deportiva, siempre con su fecha real.
  const articles = displayable.filter((a) => !(a as any).is_archive_recovery);
  // Referencia temporal calculada en el servidor: misma selección en ambos lados.
  const nowMs = Date.parse((data as any).now ?? new Date().toISOString());

  const ageH = (iso: string) => (nowMs - Date.parse(iso)) / 3_600_000;
  const scored = articles.map((a) => {
    const age = ageH(a.published_at);
    const ed = editorialScore({ title: a.title, description: a.excerpt, ageHours: age });
    // Un destacado manual sólo pesa durante 48 horas.
    const featuredBonus = a.featured && age <= 48 ? 15 : 0;
    return { a, age, score: ed.score + featuredBonus, priority: ed.priority };
  });
  const byScore = scored.filter(({ a }) => hasReadyCover(a)).sort((x, y) => y.score - x.score);
  const within = (h: number) => byScore.filter((s) => s.age <= h);

  // Hero + primeras seis: menos de 24 h; sólo se completa con 48 h si faltan.
  const freshPool = within(24);
  const pickTop = (count: number) => {
    const base = freshPool.length >= count ? freshPool : [...freshPool, ...within(48).filter((s) => s.age > 24)];
    const chosen = base.slice(0, count);
    // Al menos dos notas prioritarias entre las primeras seis, si existen.
    const priorities = base.filter((s) => s.priority);
    for (const p of priorities) {
      if (chosen.filter((c) => c.priority).length >= 2) break;
      if (chosen.some((c) => c.a.id === p.a.id)) continue;
      chosen.splice(Math.max(1, chosen.length - 1), 1, p);
    }
    return chosen;
  };
  const sliderArticles = pickTop(6).map((s) => s.a);
  const sliderIds = new Set(sliderArticles.map((a) => a.id));
  // "Lo más importante": últimas 48 h ordenadas por puntuación editorial y
  // después por fecha. Sólo se excluye el hero; si no hay suficientes notas
  // fuera del slider, se completan con las restantes (nunca con contenido
  // de más de 48 h). El módulo se oculta únicamente si no queda ninguna.
  const heroId = sliderArticles[0]?.id;
  const topPool = within(48)
    .filter((s) => s.a.id !== heroId)
    .sort((x, y) => y.score - x.score || x.age - y.age);
  const related = [
    ...topPool.filter((s) => !sliderIds.has(s.a.id)),
    ...topPool.filter((s) => sliderIds.has(s.a.id)),
  ]
    .slice(0, 4)
    .map((s) => s.a);
  const leadStory = related[0];
  const secondaryStories = related.slice(1, 4);
  const prominentIds = new Set([...sliderArticles, ...related].map((a) => a.id));
  // Completa cada sección con noticias elegibles de la misma categoría.
  const categoryItems = (category: string | readonly string[], limit = 4) =>
    pickHomeCategory(displayable, category, nowMs, prominentIds, failedCovers, limit);
  const futbol = categoryItems("futbol");
  const f1 = categoryItems("formula-1", 4);
  const nfl = categoryItems("nfl", 4);
  const nba = categoryItems("nba", 4);
  const tenis = categoryItems("tenis", 4);
  // Más deportes reúne también el motociclismo en un único bloque.
  const otrosDeportes = categoryItems(sectionCategories("otros-deportes"), 4);
  const paired = pairHomeCategories(nba.length, tenis.length);
  // "Ahora": sólo últimas 24 h, de la más reciente a la más antigua, sin repetir
  // lo que la portada ya muestra en su sección.
  const inSections = new Set([...futbol, ...f1, ...nfl, ...nba, ...tenis, ...otrosDeportes].map((a) => a.id));
  const sidebar = scored
    .filter((s) => s.age <= 24 && !prominentIds.has(s.a.id) && !inSections.has(s.a.id))
    .sort((x, y) => x.age - y.age)
    .slice(0, 7)
    .map((s) => s.a);
  // Historias: selección editorial con su fecha real, aparte de la actualidad.
  // Sólo aparece con al menos tres piezas que ningún módulo anterior mostró.
  const beforeStories = new Set(
    [...sliderArticles, ...related, ...sidebar, ...futbol, ...f1, ...nfl, ...nba, ...tenis, ...otrosDeportes]
      .map((a) => a.id),
  );
  const historias = pickHomeStories(data.stories ?? [], beforeStories, failedCovers, nowMs);
  // "Últimas noticias": lo más reciente que ningún módulo anterior mostró.
  const shownIds = new Set([...beforeStories, ...historias.map((a) => a.id)]);
  const latest = pickLatestHeadlines(displayable, shownIds, nowMs);

  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <h1 className="sr-only">Noticias deportivas: fútbol, Fórmula 1, NBA, NFL, tenis y MotoGP</h1>
      <div className="mx-auto flex max-w-[1600px] gap-6 px-2 xl:px-4">
        <main className="min-w-0 flex-1 pb-12">

        {data.articles.length === 0 ? (
          <section className="mx-auto max-w-[1400px] px-4 pt-8">
            <EmptyState /><BureauHome />
          </section>
        ) : (
          <>
            {/* HERO: slider (left) + related news (right) — equal height */}
            {sliderArticles.length > 0 && <section className="mx-auto max-w-[1400px] px-4 pt-6">
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                <div className={related.length > 0 ? "lg:col-span-8" : "lg:col-span-12"}>
                  <div className="min-h-[360px] md:min-h-[480px] lg:min-h-[540px]">
                    <HeroSlider articles={sliderArticles} />
                  </div>
                </div>
                {related.length > 0 && <aside className="lg:col-span-4">
                  <div className="flex lg:h-[540px] flex-col rounded-lg border border-border bg-card">
                    <h3 className="border-b border-border px-4 py-3 font-display text-sm font-bold uppercase tracking-widest text-primary">
                      Lo más importante
                    </h3>
                    <div className="flex-1 overflow-y-auto">
                      {leadStory && (
                        <CoverBoundary><Link
                          to="/noticia/$slug"
                          params={{ slug: leadStory.slug }}
                          className="block border-b border-border p-3 hover:bg-secondary/60 transition"
                        >
                          <div className="mb-2 aspect-video w-full overflow-hidden rounded">
                            <ArticleCardImage article={leadStory} />
                          </div>
                          <div className="min-w-0">
                          <div className="text-[10px] font-bold uppercase tracking-widest text-primary flex flex-wrap items-center gap-1.5">
                            {CATEGORY_MAP[leadStory.category]?.short ?? leadStory.category}
                            <FootballTag region={leadStory.region} />
                          </div>
                          <h4 className="mt-1 font-sans text-[17px] font-bold leading-snug tracking-tight break-words hover:text-primary">
                            {leadStory.title}
                          </h4>
                          <div className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">
                            {formatHomeDate(leadStory.published_at)}
                          </div>
                          </div>
                        </Link></CoverBoundary>
                      )}
                      <ol className="divide-y divide-border">
                        {secondaryStories.map((a) => (
                          <CoverBoundary key={a.id}><li key={a.id}>
                            <Link
                              to="/noticia/$slug"
                              params={{ slug: a.slug }}
                              className="flex gap-3 p-3 hover:bg-secondary/60 transition"
                            >
                              <div className="aspect-[4/3] w-32 shrink-0 self-start overflow-hidden rounded sm:w-40 lg:aspect-video lg:w-20"><ArticleCardImage article={a} /></div>
                              <div className="min-w-0">
                                <div className="text-[10px] font-bold uppercase tracking-widest text-primary flex flex-wrap items-center gap-1.5">
                                  {CATEGORY_MAP[a.category]?.short ?? a.category}
                                  <FootballTag region={a.region} />
                                </div>
                                <h4 className="mt-0.5 font-sans text-[15px] font-semibold leading-snug tracking-tight lg:text-sm break-words hover:text-primary">
                                  {a.title}
                                </h4>
                                 <div className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">
                                   {formatHomeDate(a.published_at)}
                                 </div>
                              </div>
                            </Link>
                          </li></CoverBoundary>
                        ))}
                      </ol>
                    </div>
                  </div>
                </aside>}
              </div>
            </section>}

            <HomeAnalytics />

            {/* Fútbol */}
            {futbol.length > 0 && (
              <section className="mx-auto max-w-[1400px] px-4 mt-12">
                    <SectionTitle title="Fútbol" slug="futbol" />
                    <CategoryMosaic articles={futbol} onCoverUnavailable={markFailedCover} className="mt-5" />
              </section>
            )}

            <section className="mx-auto max-w-[1400px] px-4 mt-12 grid gap-8 lg:grid-cols-12">
              <div className={sidebar.length > 0 ? "lg:col-span-8" : "lg:col-span-12"}>
                <LiveScores variant="compact" />
              </div>
              {sidebar.length > 0 && <aside className="lg:col-span-4">
                  <div className="rounded-lg border border-border bg-card p-4">
                    <h3 className="mb-3 flex items-center gap-2 border-b border-border pb-2 font-display text-base font-bold uppercase tracking-wider">
                      <span className="relative flex h-2 w-2">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
                        <span className="relative inline-flex h-2 w-2 rounded-full bg-primary" />
                      </span>
                      Ahora
                    </h3>
                    <div className="space-y-4">
                      {sidebar.map((a) => (
                        <div key={a.id}>
                          <div className="mb-1 text-[10px] font-bold uppercase tracking-widest text-primary">
                            <TimeAgo iso={a.published_at} />
                          </div>
                          <ArticleCard article={a} size="sm" />
                        </div>
                      ))}
                    </div>
                  </div>
              </aside>}
            </section>

            <BureauHome />
            <ClubsAndPlayers className="mx-auto mt-12 max-w-[1400px] px-4" />
            <RadarPreview className="mx-auto mt-12 max-w-[1400px] px-4" />
            <div className="mx-auto max-w-[1400px] px-4"><TalentBanner origin="portada" /></div>
            {/* F1 */}
            {f1.length > 0 && (
              <SectionBlock title="Fórmula 1" slug="formula-1" subtitle="Pilotos, escuderías y Grandes Premios">
                <CategoryMosaic articles={f1} onCoverUnavailable={markFailedCover} />
              </SectionBlock>
            )}

            {nfl.length > 0 && (
              <SectionBlock title="NFL" slug="nfl">
                <CategoryMosaic articles={nfl} onCoverUnavailable={markFailedCover} />
              </SectionBlock>
            )}

            {/* NBA + Tenis side-by-side */}
            {(nba.length > 0 || tenis.length > 0) && (
              <section className={`mx-auto max-w-[1400px] px-4 mt-12 grid gap-10 ${paired ? "md:grid-cols-2" : "grid-cols-1"}`}>
                {nba.length > 0 && (
                  <div>
                    <SectionTitle title="NBA" slug="nba" />
                    <CategoryMosaic articles={nba} onCoverUnavailable={markFailedCover} compact={paired} className="mt-5" />
                  </div>
                )}
                {tenis.length > 0 && (
                  <div>
                    <SectionTitle title="Tenis" slug="tenis" />
                    <CategoryMosaic articles={tenis} onCoverUnavailable={markFailedCover} compact={paired} className="mt-5" />
                  </div>
                )}
              </section>
            )}

            {otrosDeportes.length > 0 && (
              <SectionBlock title="Más deportes" slug="otros-deportes" subtitle="Boxeo, UFC, béisbol, motociclismo, golf y otras disciplinas">
                <CategoryMosaic articles={otrosDeportes} onCoverUnavailable={markFailedCover} />
              </SectionBlock>
            )}

            {/* Historias */}
            {historias.length > 0 && (
              <SectionBlock title="Historias" slug="historias" subtitle="Más allá del marcador">
                <CategoryMosaic articles={historias} onCoverUnavailable={markFailedCover} />
              </SectionBlock>
            )}
          </>
        )}
        <RecentPublishedNews articles={latest} />

        </main>
      </div>
      <SiteFooter />
    </div>
  );
}


function CategoryMosaic({ articles, onCoverUnavailable, compact = false, className = "" }: {
  articles: ArticleRow[];
  onCoverUnavailable: (article: ArticleRow) => void;
  compact?: boolean;
  className?: string;
}) {
  return (
    <div className={`grid gap-4 sm:gap-6 ${mosaicColumns(articles.length, compact)} ${className}`}>
      {articles.map((article, index) => (
        <ArticleCard key={mosaicCoverKey(article)} article={article} size="md" row={index > 0}
          onCoverUnavailable={() => onCoverUnavailable(article)} />
      ))}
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
          className="shrink-0 whitespace-nowrap text-xs font-bold uppercase tracking-widest text-primary hover:underline"
        >
          Ver todo →
        </Link>
      )}
    </div>
  );
}

function ArticleCardImage({ article }: { article: (typeof Route.types.loaderData)["articles"][number] }) {
  return <SmartCover src={article.image_url} articleId={article.id} alt={article.title} fit={article.cover_fit} category={article.category} className="h-full w-full" />;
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
        {PUBLIC_CATEGORIES.map((c) => (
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
