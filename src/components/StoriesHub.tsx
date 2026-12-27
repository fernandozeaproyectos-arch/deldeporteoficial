import { useLocalStories } from "@/hooks/useLocalStories";
import { lp } from "@/lib/i18n/paths";
import { tr } from "@/lib/i18n/core";
import { Link } from "@tanstack/react-router";
import type { ArticleRow } from "@/lib/articles.functions";
import { CATEGORY_MAP } from "@/lib/categories";
import { hasReadyCover } from "@/lib/cover-delivery";
import { formatStoryDate } from "@/lib/stories";
import { archiveLinks } from "@/lib/archive-links";
import { CoverBoundary } from "./CoverBoundary";
import { SmartCover } from "./SmartCover";

interface Props {
  articles: ArticleRow[];
  page: number;
  hasMore: boolean;
}

function StoryMeta({ article }: { article: ArticleRow }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold uppercase tracking-widest">
      <span className="text-primary">{tr(CATEGORY_MAP[article.category]?.name ?? article.category)}</span>
    </div>
  );
}

function StoryCover({ article, eager = false }: { article: ArticleRow; eager?: boolean }) {
  if (!hasReadyCover(article)) return null;
  return (
    <CoverBoundary key={`${article.id}:${article.image_url}`} fallback={null}>
      <div className="relative aspect-[16/10] overflow-hidden rounded-md bg-secondary">
        <div className="absolute inset-0 transition-transform duration-500 group-hover:scale-105">
          <SmartCover src={article.image_url} articleId={article.id} alt={article.title}
            fit={article.cover_fit} category={article.category} eager={eager} />
        </div>
      </div>
    </CoverBoundary>
  );
}

function StoryCard({ article: given }: { article: ArticleRow }) {
  const article = useLocalStories()(given);
  return (
    <Link to="/noticia/$slug" params={{ slug: article.slug }} className="group flex h-full flex-col gap-3">
      <StoryCover article={article} />
      <div className="min-w-0">
        <StoryMeta article={article} />
        <h3 className="mt-1.5 break-words font-display text-xl leading-tight transition-colors group-hover:text-primary">
          {article.title}
        </h3>
        <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">{article.excerpt}</p>
        <time dateTime={article.published_at} className="mt-2 block text-xs text-muted-foreground">
          {formatStoryDate(article.published_at)}
        </time>
      </div>
    </Link>
  );
}

export function StoriesHub({ articles, page, hasMore }: Props) {
  const local = useLocalStories(), found = page === 1 ? articles.find(hasReadyCover) : undefined;
  const lead = found && local(found);
  const rest = articles.filter((article) => article.id !== lead?.id);
  const href = (n: number) => {
    const query = n > 1 ? "pagina=" + n : "";
    return lp("/categoria/historias" + (query ? "?" + query : ""));
  };

  return (
    <>
      <header className="border-b-2 border-primary pb-4">
        <div className="text-xs font-bold uppercase tracking-[0.3em] text-primary">{tr("Selección editorial")}</div>
        <h1 className="mt-1 font-display text-5xl md:text-6xl">{tr("Historias")}</h1>
        <p className="mt-1 font-display text-xl text-muted-foreground md:text-2xl">{tr("Más allá del marcador")}</p>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">{tr("Memoria deportiva, estadios y recintos emblemáticos: relatos seleccionados por la redacción.")}</p>
      </header>

      {articles.length === 0 ? (
        <div className="mt-12 rounded border border-border bg-card p-10 text-center text-muted-foreground">{tr("La redacción todavía no ha seleccionado historias.")}</div>
      ) : (
        <>
          {lead && (
            <Link to="/noticia/$slug" params={{ slug: lead.slug }}
              className="group mt-8 grid items-center gap-6 md:grid-cols-2">
              <StoryCover article={lead} eager />
              <div className="min-w-0">
                <StoryMeta article={lead} />
                <h2 className="mt-2 break-words font-display text-3xl text-balance transition-colors group-hover:text-primary md:text-4xl">
                  {lead.title}
                </h2>
                <p className="mt-3 line-clamp-3 text-muted-foreground">{lead.excerpt}</p>
                <time dateTime={lead.published_at} className="mt-3 block text-xs text-muted-foreground">
                  {formatStoryDate(lead.published_at)}
                </time>
              </div>
            </Link>
          )}
          {rest.length > 0 && (
            <div className="mt-10 grid gap-8 md:grid-cols-2 lg:grid-cols-3">
              {rest.map((article) => <StoryCard key={article.id} article={article} />)}
            </div>
          )}
        </>
      )}

      {(page > 1 || hasMore) && (
        <nav aria-label={tr("Archivo de Historias")} className="my-8 flex flex-wrap items-center justify-center gap-2 text-primary">
          {archiveLinks(page, page + Number(hasMore)).map((n) =>
            n === page ? (
              <span key={n} aria-current="page" className="rounded bg-primary p-3 text-primary-foreground">{tr("Página {0}", [n])}</span>
            ) : (
              <a key={n} href={href(n)} rel={n === page - 1 ? "prev" : n === page + 1 ? "next" : undefined}
                aria-label={tr("Página ") + n + tr(" de Historias")}
                className="min-w-11 rounded border p-3 text-center hover:bg-secondary">{n}</a>
            ))}
        </nav>
      )}
    </>
  );
}
