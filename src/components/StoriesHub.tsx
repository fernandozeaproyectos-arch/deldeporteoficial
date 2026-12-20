import { Link } from "@tanstack/react-router";
import type { ArticleRow } from "@/lib/articles.functions";
import { CATEGORY_MAP } from "@/lib/categories";
import { hasReadyCover } from "@/lib/cover-delivery";
import { formatStoryDate, STORY_THEMES, storyThemeName } from "@/lib/stories";
import { archiveLinks } from "@/lib/archive-links";
import { CoverBoundary } from "./CoverBoundary";
import { SmartCover } from "./SmartCover";

interface Props {
  articles: ArticleRow[];
  /** Temas con publicaciones reales; los demás no se ofrecen como filtro. */
  themes: string[];
  theme: string | null;
  page: number;
  hasMore: boolean;
}

function StoryMeta({ article }: { article: ArticleRow }) {
  return (
    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] font-bold uppercase tracking-widest">
      <span className="text-primary">{CATEGORY_MAP[article.category]?.name ?? article.category}</span>
      {storyThemeName(article.story_theme) && (
        <span className="text-muted-foreground">· {storyThemeName(article.story_theme)}</span>
      )}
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

function StoryCard({ article }: { article: ArticleRow }) {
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

const chip = "rounded border px-3 py-2 text-xs font-bold uppercase tracking-widest";

export function StoriesHub({ articles, themes, theme, page, hasMore }: Props) {
  const lead = page === 1 ? articles.find(hasReadyCover) : undefined;
  const rest = articles.filter((article) => article.id !== lead?.id);
  const filters = STORY_THEMES.filter((item) => themes.includes(item.slug));
  const href = (n: number) => {
    const query = [theme ? "tema=" + theme : "", n > 1 ? "pagina=" + n : ""].filter(Boolean).join("&");
    return "/categoria/historias" + (query ? "?" + query : "");
  };

  return (
    <>
      <header className="border-b-2 border-primary pb-4">
        <div className="text-xs font-bold uppercase tracking-[0.3em] text-primary">Selección editorial</div>
        <h1 className="mt-1 font-display text-5xl md:text-6xl">Historias</h1>
        <p className="mt-1 font-display text-xl text-muted-foreground md:text-2xl">Más allá del marcador</p>
        <p className="mt-2 max-w-2xl text-sm text-muted-foreground">
          Leyendas, rivalidades y episodios de la memoria deportiva elegidos por la redacción. Cada pieza conserva su
          disciplina y su fecha de publicación.
        </p>
      </header>

      {filters.length > 0 && (
        <nav aria-label="Temas de Historias" className="mt-6 flex flex-wrap gap-2">
          <Link to="/categoria/$slug" params={{ slug: "historias" }} search={{}}
            aria-current={theme ? undefined : "page"}
            className={`${chip} ${theme ? "border-border hover:bg-secondary" : "border-primary bg-primary text-primary-foreground"}`}>
            Todas
          </Link>
          {filters.map((item) => (
            <Link key={item.slug} to="/categoria/$slug" params={{ slug: "historias" }} search={{ tema: item.slug }}
              aria-current={theme === item.slug ? "page" : undefined}
              className={`${chip} ${theme === item.slug ? "border-primary bg-primary text-primary-foreground" : "border-border hover:bg-secondary"}`}>
              {item.name}
            </Link>
          ))}
        </nav>
      )}

      {articles.length === 0 ? (
        <div className="mt-12 rounded border border-border bg-card p-10 text-center text-muted-foreground">
          {theme ? "Todavía no hay historias seleccionadas en este tema." : "La redacción todavía no ha seleccionado historias."}
        </div>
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
        <nav aria-label="Archivo de Historias" className="my-8 flex flex-wrap items-center justify-center gap-2 text-primary">
          {archiveLinks(page, page + Number(hasMore)).map((n) =>
            n === page ? (
              <span key={n} aria-current="page" className="rounded bg-primary p-3 text-primary-foreground">Página {n}</span>
            ) : (
              <a key={n} href={href(n)} rel={n === page - 1 ? "prev" : n === page + 1 ? "next" : undefined}
                aria-label={"Página " + n + " de Historias"}
                className="min-w-11 rounded border p-3 text-center hover:bg-secondary">{n}</a>
            ))}
        </nav>
      )}
    </>
  );
}
