import { useLocalStories } from "@/hooks/useLocalStories";
import { tr } from "@/lib/i18n/core";
import { Link } from "@tanstack/react-router";
import type { ArticleRow } from "@/lib/articles.functions";
import { CATEGORY_MAP } from "@/lib/categories";
import { FootballTag } from "./FootballTag";
import { formatHeadlineDate } from "@/lib/home-feed";

/** Six text headlines not shown above, plus the door to the full archive. */
export function RecentPublishedNews({ articles }: { articles: ArticleRow[] }) {
  const local = useLocalStories();
  return (
    <section className="mx-auto mt-12 max-w-[1400px] px-4" aria-labelledby="ultimas-noticias">
      <div className="flex items-end justify-between gap-3 border-b-2 border-primary pb-2">
        <h2 id="ultimas-noticias" className="min-w-0 font-display text-2xl uppercase tracking-wide md:text-3xl">{tr("Últimas noticias")}</h2>
        <Link to="/noticias" aria-label={tr("Ver todas las noticias")} className="shrink-0 py-1 text-xs font-bold uppercase tracking-widest text-primary hover:underline">{tr("Ver todas →")}</Link>
      </div>
      {articles.length > 0 && (
        <ul className="grid gap-x-8 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map(local).map((article) => (
            <li key={article.id} className="min-w-0 border-b border-border">
              <Link to="/noticia/$slug" params={{ slug: article.slug }} className="group block py-3">
                <span className="flex flex-wrap items-center gap-1.5"><span className="text-[10px] font-bold uppercase tracking-widest text-primary">{tr(CATEGORY_MAP[article.category]?.name ?? article.category)}</span><FootballTag region={article.region} /></span>
                <h3 className="mt-0.5 break-words font-sans text-[15px] font-semibold leading-snug tracking-tight group-hover:text-primary">{article.title}</h3>
                <time dateTime={article.published_at} className="mt-1 block text-xs text-muted-foreground">
                  {formatHeadlineDate(article.published_at)}
                </time>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
