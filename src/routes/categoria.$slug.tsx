import { archiveLinks } from "@/lib/archive-links";
import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { listArticleCards, listStories } from "@/lib/articles.functions";
import { isStoryTheme, storyThemeName } from "@/lib/stories";
import { StoriesHub } from "@/components/StoriesHub";
import { CATEGORY_MAP, type CategorySlug } from "@/lib/categories";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";
import { LiveScores } from "@/components/LiveScores";

const VALID = ["futbol", "formula-1", "nba", "tenis", "nfl", "motogp", "historias", "otros-deportes"] as const;

const catQuery = (slug: CategorySlug, page:number) =>
  queryOptions({
    queryKey: ["category", slug,page],
    queryFn: () => listArticleCards({ data: { category: slug, limit: 60,page } }),
  });

/** Historias: selección editorial transversal en la URL de siempre. */
const storiesQuery = (theme: string | undefined, page: number) =>
  queryOptions({
    queryKey: ["stories", theme ?? "", page],
    queryFn: () => listStories({ data: { ...(theme ? { theme } : {}), page } }),
  });

export const Route = createFileRoute("/categoria/$slug")({
  beforeLoad: ({ params }) => {
    if (!VALID.includes(params.slug as CategorySlug)) throw notFound();
  },
  validateSearch:(search:Record<string,unknown>):{pagina?:number;tema?:string}=>{
    const n=Number(search["pagina"]);
    const tema=search["tema"];
    return {...(Number.isInteger(n)&&n>1&&n<=10000?{pagina:n}:{}),...(isStoryTheme(tema)?{tema}:{})};
  },
  loaderDeps:({search})=>({page:search.pagina||1,tema:search.tema}),
  loader:async({context,params,deps})=>{
    if(params.slug==="historias"){
      const result=await context.queryClient.ensureQueryData(storiesQuery(deps.tema,deps.page));
      if(deps.page>1&&!result.articles.length)throw notFound();
      return {page:deps.page,empty:!result.articles.length,tema:deps.tema};
    }
    const result=await context.queryClient.ensureQueryData(catQuery(params.slug as CategorySlug,deps.page));
    if(deps.page>1&&!result.articles.length)throw notFound();
    return {page:deps.page,empty:!result.articles.length,tema:undefined as string|undefined};
  },
  head: ({ params, loaderData }) => {
    const c = CATEGORY_MAP[params.slug as CategorySlug];
    const page=loaderData?.page||1;
    const suffix=page>1?" · Página "+page:"";
    const stories=params.slug==="historias";
    const tema=stories?loaderData?.tema:undefined;
    const query=[tema?"tema="+tema:"",page>1?"pagina="+page:""].filter(Boolean).join("&");
    const url = `https://deldeporte.com/categoria/${params.slug}`+(query?"?"+query:"");
    const name=stories?"Historias · "+(storyThemeName(tema)??"Más allá del marcador"):c?.name ?? "Categoría";
    const description=stories
      ?"Leyendas, rivalidades y episodios de la memoria deportiva seleccionados por la redacción de DelDeporte."
      :c?.description ?? "Noticias deportivas";
    return {
      meta: [
        ...(!loaderData||loaderData.empty?[{name:"robots",content:"noindex,follow"}]:[]),
        { title: `${name}${suffix} — DelDeporte.com` },
        { name: "description", content: description+suffix },
        { property: "og:title", content: `${name}${suffix} — DelDeporte.com` },
        { property: "og:description", content: description+suffix },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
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
        <p className="mt-2 text-sm text-muted-foreground">{(error as Error).message}</p>
        <button onClick={reset} className="mt-4 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          Reintentar
        </button>
      </div>
    </div>
  ),
  component: CategoryPage,
});

function StoriesPage() {
  const { page, tema } = Route.useLoaderData();
  const { data } = useSuspenseQuery(storiesQuery(tema, page));
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <StoriesHub articles={data.articles} themes={data.themes} theme={data.theme} page={page} hasMore={data.hasMore} />
      </main>
      <SiteFooter />
    </div>
  );
}

function CategoryPage() {
  const { slug } = Route.useParams();
  return slug === "historias" ? <StoriesPage /> : <SportPage />;
}

function SportPage() {
  const { slug } = Route.useParams();
  const cat = CATEGORY_MAP[slug as CategorySlug];
  const {page}=Route.useLoaderData();
  const { data } = useSuspenseQuery(catQuery(slug as CategorySlug,page));
  const articles = data.articles;
  const featured = articles[0];
  const rest = articles.slice(1);

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <header className="border-b-2 border-primary pb-4">
          <div className="text-xs font-bold uppercase tracking-[0.3em] text-primary">Sección</div>
          <h1 className="mt-1 font-display text-5xl md:text-6xl">{cat?.name}</h1>
          <p className="mt-2 max-w-2xl text-muted-foreground">{cat?.description}</p>
        </header>

        {page === 1 && slug === "futbol" && (
          <div className="mt-8">
            <LiveScores variant="full" tabs={["futbol"]} defaultTab="futbol" />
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
        {(page > 1 || data.hasMore) && (
          <nav aria-label="Archivo de la sección" className="my-8 flex flex-wrap items-center justify-center gap-2 text-primary">
            {archiveLinks(page, data.pages ?? (page + Number(data.hasMore))).map(n =>
              n === page ? (
                <span key={n} aria-current="page" className="rounded bg-primary p-3 text-primary-foreground">Página {n}</span>
              ) : (
                <a key={n} href={"/categoria/" + slug + (n === 1 ? "" : "?pagina=" + n)}
                  rel={n === page - 1 ? "prev" : n === page + 1 ? "next" : undefined}
                  aria-label={"Página " + n + " de " + cat.name}
                  className="min-w-11 rounded border p-3 text-center hover:bg-secondary">{n}</a>
              )
            )}
          </nav>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
