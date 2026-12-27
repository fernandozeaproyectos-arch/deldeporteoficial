import { lp } from "@/lib/i18n/paths";
import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import { archiveLinks } from "@/lib/archive-links";
import { categoryPageSize } from "@/lib/sports-category-pagination";
import { createFileRoute, notFound, redirect, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { listArticleCards, listFootballRegion, listStories } from "@/lib/articles.functions";
import { StoriesHub } from "@/components/StoriesHub";
import { CATEGORY_MAP, type CategorySlug } from "@/lib/categories";
import { publicSection } from "@/lib/public-sections";
import { footballRegion } from "@/lib/football-region";
import { FootballRegions } from "@/components/FootballRegions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";
import { BureauTeaser, bureauQuery } from "@/components/Bureau";
import { FootballVideos, footballRadarQuery } from "@/components/FootballVideos";
import { HomeAnalytics, homeRacesQuery } from "@/components/HomeAnalytics";
import { PickClub } from "@/components/profiles/Discover";
import { REGION_LEAGUE } from "@/lib/analytics/leagues";
import { teaserStyle } from "@/lib/bureau-teaser";
import { LiveScores } from "@/components/LiveScores";

const VALID = ["futbol", "formula-1", "nba", "tenis", "nfl", "motogp", "historias", "otros-deportes"] as const;

const catQuery = (slug: CategorySlug, page:number, region?:string) =>
  queryOptions({
    queryKey: ["category", slug,page,region??""],
    queryFn: () => region
      ? listFootballRegion({ data: { region, page } })
      : listArticleCards({ data: { category: slug, limit: categoryPageSize(slug),page } }),
  });

/** Historias: selección editorial transversal en la URL de siempre. */
const storiesQuery = (page: number) =>
  queryOptions({
    queryKey: ["stories", page],
    queryFn: () => listStories({ data: { page } }),
  });

export const Route = createFileRoute("/categoria/$slug")({
  beforeLoad: ({ params }) => {
    if (!VALID.includes(params.slug as CategorySlug)) throw notFound();
    // Secciones integradas en otra (MotoGP → Más deportes): redirección
    // permanente a la primera página, porque el listado combinado es distinto.
    const section = publicSection(params.slug as CategorySlug);
    if (section !== params.slug) {
      throw redirect({ to: "/categoria/$slug", params: { slug: section }, search: {}, statusCode: 301 });
    }
  },
  validateSearch:(search:Record<string,unknown>):{pagina?:number;etiqueta?:string}=>{
    const n=Number(search["pagina"]);
    return {
      ...(Number.isInteger(n)&&n>1&&n<=10000?{pagina:n}:{}),
      ...(footballRegion(search["etiqueta"])?{etiqueta:String(search["etiqueta"])}:{}),
    };
  },
  loaderDeps:({search})=>({page:search.pagina||1,region:footballRegion(search.etiqueta)?.slug}),
  loader:async({context,params,deps})=>{
    if(params.slug==="historias"){
      const result=await context.queryClient.ensureQueryData(storiesQuery(deps.page));
      if(deps.page>1&&!result.articles.length)throw notFound();
      return {page:deps.page,empty:!result.articles.length,region:undefined};
    }
    const region=params.slug==="futbol"?deps.region:undefined;
    const first=params.slug==="futbol"&&deps.page===1;
    // prefetchQuery never throws: the section opens even when these blocks cannot load.
    const [result]=await Promise.all([
      context.queryClient.ensureQueryData(catQuery(params.slug as CategorySlug,deps.page,region)),
      first?context.queryClient.prefetchQuery(homeRacesQuery):null,
      first?context.queryClient.prefetchQuery(bureauQuery):null,
      first?context.queryClient.prefetchQuery(footballRadarQuery(region)):null,
    ]);
    if(deps.page>1&&!result.articles.length)throw notFound();
    return {page:deps.page,empty:!result.articles.length,region};
  },
  head: ({ params, loaderData }) => {
    const c = CATEGORY_MAP[params.slug as CategorySlug];
    const page=loaderData?.page||1;
    const suffix=page>1?tr(" · Página ")+page:"";
    const stories=params.slug==="historias";
    const region=footballRegion(loaderData?.region);
    const query=[region?"etiqueta="+region.slug:"",page>1?"pagina="+page:""].filter(Boolean).join("&");
    const url = `https://deldeporte.com/categoria/${params.slug}`+(query?"?"+query:"");
    const name=stories?tr("Historias · Más allá del marcador"):region?tr("Fútbol · {0}", [region.name]):c?.name ?? tr("Categoría");
    const description=stories
      ?tr("Historias de la memoria deportiva, estadios y recintos emblemáticos seleccionadas por la redacción de DelDeporte.")
      :region?tr("Noticias de fútbol: {0}. Resultados, fichajes y análisis en DelDeporte.", [region.name]):c?.description ?? tr("Noticias deportivas");
    return {
      meta: [
        ...(!loaderData||loaderData.empty?[{name:"robots",content:"noindex,follow"}]:[]),
        { title: `${name}${suffix} — DelDeporte.com` },
        { name: "description", content: description+suffix },
        { property: "og:title", content: `${name}${suffix} — DelDeporte.com` },
        { property: "og:description", content: description+suffix },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        { property: "og:url", content: pageUrl(url) },
      ],
      links: pageLinks(url),
      scripts: [{
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: tr("Inicio"), item: "https://deldeporte.com/" },
            { "@type": "ListItem", position: 2, name: c?.name ?? params.slug, item: url },
          ],
        }),
      }],
    };
  },
  notFoundComponent: () => (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h1 className="font-display text-5xl">{tr("Categoría no encontrada")}</h1>
        <Link to="/" className="mt-4 inline-block text-primary underline">{tr("Volver al inicio")}</Link>
      </div>
    </div>
  ),
  errorComponent: ({ error, reset }) => (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl">{tr("No pudimos cargar esta categoría")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{(error as Error).message}</p>
        <button onClick={reset} className="mt-4 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{tr("Reintentar")}</button>
      </div>
    </div>
  ),
  component: CategoryPage,
});

function StoriesPage() {
  const { page } = Route.useLoaderData();
  const { data } = useSuspenseQuery(storiesQuery(page));
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <StoriesHub articles={data.articles} page={page} hasMore={data.hasMore} />
      </main>
      <SiteFooter />
    </div>
  );
}

function CategoryPage() {
  const { slug } = Route.useParams();
  return slug === "historias" ? <StoriesPage /> : <SportPage />;
}

function Stories({ list }: { list: Parameters<typeof ArticleCard>[0]["article"][] }) {
  if (!list.length) return null;
  return (
    <div className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
      {list.map((a) => <ArticleCard key={a.id} article={a} size="md" />)}
    </div>
  );
}

function SportPage() {
  const { slug } = Route.useParams();
  const cat = CATEGORY_MAP[slug as CategorySlug];
  const {page,region:selected}=Route.useLoaderData();
  const region=footballRegion(selected);
  const { data } = useSuspenseQuery(catQuery(slug as CategorySlug,page,selected));
  const pageHref=(n:number)=>{
    const query=[selected?"etiqueta="+selected:"",n>1?"pagina="+n:""].filter(Boolean).join("&");
    return lp("/categoria/"+slug+(query?"?"+query:""));
  };
  const articles = data.articles;
  const featured = articles[0];
  const rest = articles.slice(1);
  const first = page === 1 && slug === "futbol";
  const teaser = first ? teaserStyle(selected) : null;
  // Two complete rows of stories before the banner.
  const lead = teaser === "banner" ? 6 : rest.length;
  const analytics = first && <HomeAnalytics league={region ? REGION_LEAGUE[region.slug as keyof typeof REGION_LEAGUE] : undefined} className="mt-8" />;

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <header className="border-b-2 border-primary pb-4">
          <div className="text-xs font-bold uppercase tracking-[0.3em] text-primary">{tr("Sección")}</div>
          <h1 className="mt-1 font-display text-5xl md:text-6xl">{tr(cat?.name)}{region && <span className="text-primary"> · {tr(region.name)}</span>}</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">{region ? tr("Todas las notas recientes con la etiqueta {0}.", [region.name]) : cat?.description}</p>
        </header>

        {slug === "futbol" && (
          <nav aria-label={tr("Filtrar fútbol por país o competición")} className="mt-5">
            <FootballRegions active={selected ?? ""} inline />
          </nav>
        )}

        {first && <PickClub league={region ? REGION_LEAGUE[region.slug as keyof typeof REGION_LEAGUE] : undefined} className="mt-6" />}

        {page === 1 && slug === "futbol" && !region && (
          <div className="mt-8">
            <LiveScores variant="full" tabs={["futbol"]} defaultTab="futbol" />
          </div>
        )}

        {articles.length === 0 && analytics}
        {articles.length === 0 ? (
          <div className="mt-12 rounded border border-border bg-card p-10 text-center text-muted-foreground">
            {region ? tr("Todavía no hay notas recientes con la etiqueta {0}. Prueba con otra.", [region.name]) : tr("Aún no hay noticias en esta sección. Vuelve pronto.")}
          </div>
        ) : (
          <>
            {featured && (
              <div className={teaser === "side" ? "mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]" : "mt-8"}>
                <ArticleCard article={featured} size="hero" />
                {teaser === "side" && <BureauTeaser look="side" />}
              </div>
            )}
            {analytics}
            <Stories list={rest.slice(0, lead)} />
            {teaser === "banner" && <BureauTeaser look="banner" className="mt-10" />}
            <Stories list={rest.slice(lead)} />
          </>
        )}
        {articles.length === 0 && first && <BureauTeaser look="banner" className="mt-10" />}
        {(page > 1 || data.hasMore) && (
          <nav aria-label={tr("Archivo de la sección")} className="my-8 flex flex-wrap items-center justify-center gap-2 text-primary">
            {archiveLinks(page, data.pages ?? (page + Number(data.hasMore))).map(n =>
              n === page ? (
                <span key={n} aria-current="page" className="rounded bg-primary p-3 text-primary-foreground">{tr("Página {0}", [n])}</span>
              ) : (
                <a key={n} href={pageHref(n)}
                  rel={n === page - 1 ? "prev" : n === page + 1 ? "next" : undefined}
                  aria-label={tr("Página ") + n + " de " + cat.name}
                  className="min-w-11 rounded border p-3 text-center hover:bg-secondary">{n}</a>
              )
            )}
          </nav>
        )}
        {first && <FootballVideos region={selected} teaser={teaser !== "strip" || !articles.length} />}
      </main>
      <SiteFooter />
    </div>
  );
}
