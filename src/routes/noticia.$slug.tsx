import { createFileRoute, notFound, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { getArticleBySlug, listArticles } from "@/lib/articles.functions";
import { CATEGORY_MAP, type CategorySlug } from "@/lib/categories";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";

const articleQuery = (slug: string) =>
  queryOptions({
    queryKey: ["article", slug],
    queryFn: () => getArticleBySlug({ data: { slug } }),
  });

export const Route = createFileRoute("/noticia/$slug")({
  loader: async ({ context, params }) => {
    const res = await context.queryClient.ensureQueryData(articleQuery(params.slug));
    if (!res.article) throw notFound();
    return res;
  },
  head: ({ loaderData, params }) => {
    const a = loaderData?.article;
    if (!a) return { meta: [{ title: "Noticia — DelDeporte.com" }] };
    const url = `https://deldeporte.lovable.app/noticia/${params.slug}`;
    return {
      meta: [
        { title: `${a.title} — DelDeporte.com` },
        { name: "description", content: a.excerpt },
        { name: "news_keywords", content: a.category.replace("-", " ") },
        { property: "og:title", content: a.title },
        { property: "og:description", content: a.excerpt },
        { property: "og:type", content: "article" },
        { property: "og:url", content: url },
        { property: "article:published_time", content: a.published_at },
        { property: "article:section", content: a.category },
        ...(a.image_url
          ? [
              { property: "og:image", content: a.image_url },
              { name: "twitter:image", content: a.image_url },
            ]
          : []),
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "NewsArticle",
            headline: a.title,
            description: a.excerpt,
            datePublished: a.published_at,
            dateModified: a.published_at,
            author: [{ "@type": "Person", name: a.author }],
            publisher: {
              "@type": "NewsMediaOrganization",
              name: "DelDeporte.com",
              logo: {
                "@type": "ImageObject",
                url: "https://deldeporte.lovable.app/favicon.ico",
              },
            },
            mainEntityOfPage: url,
            ...(a.image_url ? { image: [a.image_url] } : {}),
            articleSection: a.category,
          }),
        },
      ],
    };
  },
  notFoundComponent: () => (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h1 className="font-display text-5xl">Noticia no encontrada</h1>
        <Link to="/" className="mt-4 inline-block text-primary underline">Volver al inicio</Link>
      </div>
    </div>
  ),
  errorComponent: ({ error, reset }) => (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl">No pudimos cargar la noticia</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>
        <button onClick={reset} className="mt-4 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">
          Reintentar
        </button>
      </div>
    </div>
  ),
  component: ArticlePage,
});

const relatedQuery = (cat: CategorySlug) =>
  queryOptions({
    queryKey: ["related", cat],
    queryFn: () => listArticles({ data: { category: cat, limit: 6 } }),
  });

function ArticlePage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(articleQuery(slug));
  const article = data.article!;
  const related = useSuspenseQuery(relatedQuery(article.category)).data.articles
    .filter((a) => a.id !== article.id)
    .slice(0, 4);
  const cat = CATEGORY_MAP[article.category];
  const date = new Date(article.published_at).toLocaleDateString("es-ES", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <article className="mx-auto max-w-3xl px-4 py-10">
        <div className="text-xs font-bold uppercase tracking-[0.3em] text-primary">
          <Link to="/categoria/$slug" params={{ slug: article.category }}>
            {cat?.name}
          </Link>
        </div>
        <h1 className="mt-3 font-display text-4xl md:text-6xl leading-[1.05] text-balance">
          {article.title}
        </h1>
        <p className="mt-4 text-lg md:text-xl text-muted-foreground text-balance">{article.excerpt}</p>
        <div className="mt-5 flex flex-wrap items-center gap-3 border-y border-border py-3 text-xs uppercase tracking-widest text-muted-foreground">
          <span className="font-semibold text-foreground">{article.author}</span>
          <span>·</span>
          <time>{date}</time>
        </div>

        {article.image_url && (
          <figure className="my-8">
            <img
              src={article.image_url}
              alt={article.title}
              className="aspect-[16/9] w-full rounded-md object-cover shadow-elegant"
            />
          </figure>
        )}

        <div className="prose max-w-none">
          {article.content.split(/\n\n+/).map((p, i) => (
            <p key={i} className="mb-5 text-lg leading-relaxed text-foreground/90">
              {p}
            </p>
          ))}
        </div>
      </article>

      {related.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-16">
          <div className="border-b-2 border-primary pb-2">
            <h2 className="font-display text-3xl">Más en {cat?.name}</h2>
          </div>
          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {related.map((a) => (
              <ArticleCard key={a.id} article={a} size="md" />
            ))}
          </div>
        </section>
      )}

      <SiteFooter />
    </div>
  );
}
