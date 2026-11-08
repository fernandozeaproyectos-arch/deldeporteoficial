import { useState } from "react";
import { Link } from "@tanstack/react-router";
import type { ArticleRow } from "@/lib/articles.functions";
import { CATEGORY_MAP } from "@/lib/categories";

/** Published content remains discoverable independently of cover delivery. */
export function RecentPublishedNews({ articles }: { articles: ArticleRow[] }) {
  const [visible, setVisible] = useState(12);
  if (!articles.length) return null;
  return (
    <section className="mx-auto mt-12 max-w-[1400px] px-4">
      <h2 className="border-b-2 border-primary pb-2 font-display text-2xl">Últimas noticias publicadas</h2>
      <p className="mt-2 text-sm text-muted-foreground">Publicaciones de los últimos 14 días</p>
      <div className="mt-4 grid gap-x-6 md:grid-cols-2">
        {articles.slice(0, visible).map((article) => (
          <Link key={article.id} to="/noticia/$slug" params={{ slug: article.slug }} className="group border-b border-border py-4">
            <span className="text-xs font-bold text-primary">{CATEGORY_MAP[article.category]?.name ?? article.category}</span>
            <h3 className="mt-1 break-words font-display text-xl group-hover:text-primary">{article.title}</h3>
            <time dateTime={article.published_at} className="mt-2 block text-xs text-muted-foreground">
              {new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "America/Mexico_City" }).format(new Date(article.published_at))}
            </time>
          </Link>
        ))}
      </div>
      {visible < articles.length && <button type="button" onClick={() => setVisible((count) => count + 12)} className="mt-5 rounded border border-primary px-5 py-2 font-bold text-primary">Ver más noticias</button>}
    </section>
  );
}
