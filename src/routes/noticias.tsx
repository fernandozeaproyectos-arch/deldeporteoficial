import { useLocalStories } from "@/hooks/useLocalStories";
import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import { createFileRoute, Link, notFound, useRouter, type ErrorComponentProps } from "@tanstack/react-router";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { listArticleCards } from "@/lib/articles.functions";
import { CATEGORY_MAP } from "@/lib/categories";
import { formatHeadlineDate } from "@/lib/home-feed";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";

const PAGE_SIZE = 30;
const BASE = "https://deldeporte.com/noticias";

// Every published story, in order of publication: no cover or quality filter here.
const archiveQuery = (page: number) =>
  queryOptions({
    queryKey: ["noticias", page],
    queryFn: () => listArticleCards({ data: { limit: PAGE_SIZE, page } }),
  });

const archiveUrl = (page: number) => BASE + (page > 1 ? "?pagina=" + page : "");

export const Route = createFileRoute("/noticias")({
  validateSearch: (search: Record<string, unknown>): { pagina?: number } => {
    const n = Number(search["pagina"]);
    return Number.isInteger(n) && n > 1 && n <= 10000 ? { pagina: n } : {};
  },
  loaderDeps: ({ search }) => ({ page: search.pagina ?? 1 }),
  loader: async ({ context, deps }) => {
    const result = await context.queryClient.ensureQueryData(archiveQuery(deps.page));
    if (deps.page > 1 && !result.articles.length) throw notFound();
    return { page: deps.page, empty: !result.articles.length, hasMore: result.hasMore };
  },
  head: ({ loaderData }) => {
    const page = loaderData?.page ?? 1;
    const suffix = page > 1 ? tr(" · Página ") + page : "";
    const title = tr("Todas las noticias") + suffix + " — DelDeporte.com";
    const description = tr("Archivo cronológico de noticias deportivas de DelDeporte.com: fútbol, Fórmula 1, NBA, NFL, tenis, MotoGP y más.") + suffix;
    return {
      meta: [
        ...(!loaderData || loaderData.empty ? [{ name: "robots", content: "noindex,follow" }] : []),
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { property: "og:url", content: pageUrl(archiveUrl(page)) },
        { name: "twitter:card", content: "summary" },
      ],
      links: [
        ...pageLinks(archiveUrl(page)),
        ...(loaderData && page > 1 ? [{ rel: "prev", href: archiveUrl(page - 1) }] : []),
        ...(loaderData?.hasMore ? [{ rel: "next", href: archiveUrl(page + 1) }] : []),
      ],
    };
  },
  notFoundComponent: () => (
    <Notice title={tr("Esta página del archivo no existe")}>
      <Link to="/noticias" className="mt-4 inline-block text-primary underline">{tr("Ir a la primera página")}</Link>
    </Notice>
  ),
  errorComponent: ArchiveError,
  component: ArchivePage,
});

function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-16 text-center">
        <h1 className="font-display text-3xl md:text-4xl">{title}</h1>
        {children}
      </main>
      <SiteFooter />
    </div>
  );
}

function ArchiveError({ reset }: ErrorComponentProps) {
  const router = useRouter();
  return (
    <Notice title={tr("No pudimos cargar las noticias")}>
      <p className="mt-2 text-sm text-muted-foreground">{tr("Inténtalo de nuevo en unos segundos.")}</p>
      <button type="button" onClick={() => { void router.invalidate(); reset(); }}
        className="mt-4 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{tr("Reintentar")}</button>
    </Notice>
  );
}

const pager = "min-h-11 rounded border border-border px-4 py-2.5 text-sm font-semibold text-primary hover:bg-secondary";

function ArchivePage() {
  const { page } = Route.useLoaderData();
  const { data } = useSuspenseQuery(archiveQuery(page));
  const local = useLocalStories();
  return (
    <div className="min-h-screen bg-background">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-8">
        <header className="border-b-2 border-primary pb-3">
          <div className="text-xs font-bold uppercase tracking-[0.3em] text-primary">{tr("Archivo")}</div>
          <h1 className="mt-1 font-display text-4xl md:text-5xl">{tr("Todas las noticias")}</h1>
          <p className="mt-1 text-sm text-muted-foreground">{tr("De la más reciente a la más antigua{0}", [page > 1 ? tr(" · Página ") + page : ""])}</p>
        </header>

        {data.articles.length === 0 ? (
          <div className="mt-10 rounded border border-border bg-card p-10 text-center text-muted-foreground">{tr("Aún no hay noticias publicadas. Vuelve pronto.")}</div>
        ) : (
          <ol className="divide-y divide-border">
            {data.articles.map(local).map((article) => (
              <li key={article.id}>
                <Link to="/noticia/$slug" params={{ slug: article.slug }} className="group block py-3">
                  <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5 text-xs">
                    <span className="font-bold uppercase tracking-widest text-primary">
                      {tr(CATEGORY_MAP[article.category]?.name ?? article.category)}
                    </span>
                    <time dateTime={article.published_at} className="text-muted-foreground">
                      {formatHeadlineDate(article.published_at)}
                    </time>
                  </div>
                  <h2 className="mt-1 break-words text-base font-semibold leading-snug group-hover:text-primary md:text-lg">
                    {article.title}
                  </h2>
                </Link>
              </li>
            ))}
          </ol>
        )}

        {(page > 1 || data.hasMore) && (
          <nav aria-label={tr("Páginas del archivo")} className="mt-8 flex flex-wrap items-center justify-between gap-3">
            {page > 1 ? (
              <Link to="/noticias" search={page > 2 ? { pagina: page - 1 } : {}} rel="prev" className={pager}>{tr("← Más recientes")}</Link>
            ) : <span />}
            <span aria-current="page" className="text-sm text-muted-foreground">{tr("Página {0}", [page])}</span>
            {data.hasMore ? (
              <Link to="/noticias" search={{ pagina: page + 1 }} rel="next" className={pager}>{tr("Más antiguas →")}</Link>
            ) : <span />}
          </nav>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
