import { Link } from "@tanstack/react-router";
import { CATEGORY_MAP } from "@/lib/categories";
import type { ArticleRow } from "@/lib/articles.functions";

function formatDate(iso: string) {
  const d = new Date(iso);
  const diff = (Date.now() - d.getTime()) / 1000;
  if (diff < 3600) return `Hace ${Math.max(1, Math.floor(diff / 60))} min`;
  if (diff < 86400) return `Hace ${Math.floor(diff / 3600)} h`;
  return d.toLocaleDateString("es-ES", { day: "numeric", month: "short" });
}

interface Props {
  article: ArticleRow;
  size?: "sm" | "md" | "lg" | "hero";
}

export function ArticleCard({ article, size = "md" }: Props) {
  const cat = CATEGORY_MAP[article.category];
  if (size === "hero") {
    return (
      <Link
        to="/noticia/$slug"
        params={{ slug: article.slug }}
        className="group relative block overflow-hidden rounded-lg shadow-elegant min-h-[420px] md:min-h-[560px]"
      >
        {article.image_url && (
          <img
            src={article.image_url}
            alt={article.title}
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-700 group-hover:scale-105"
          />
        )}
        <div className="absolute inset-0 gradient-hero" />
        <div className="relative flex h-full min-h-[420px] md:min-h-[560px] flex-col justify-end p-6 md:p-10">
          <span className="mb-3 inline-flex w-fit items-center gap-2 bg-primary px-3 py-1 text-xs font-bold uppercase tracking-widest text-primary-foreground">
            <span className="live-dot" /> {cat?.name ?? article.category}
          </span>
          <h2 className="font-display text-3xl md:text-5xl lg:text-6xl text-white text-balance max-w-3xl">
            {article.title}
          </h2>
          <p className="mt-3 max-w-2xl text-base md:text-lg text-white/85 line-clamp-2">{article.excerpt}</p>
          <div className="mt-4 text-xs uppercase tracking-widest text-white/70">
            {article.author} · {formatDate(article.published_at)}
          </div>
        </div>
      </Link>
    );
  }

  if (size === "lg") {
    return (
      <Link to="/noticia/$slug" params={{ slug: article.slug }} className="group block">
        <div className="relative aspect-[16/10] overflow-hidden rounded-md bg-secondary">
          {article.image_url && (
            <img
              src={article.image_url}
              alt={article.title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
            />
          )}
          <span className="absolute left-3 top-3 bg-primary px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-primary-foreground">
            {cat?.short ?? article.category}
          </span>
        </div>
        <h3 className="mt-3 font-display text-2xl text-balance group-hover:text-primary transition-colors">
          {article.title}
        </h3>
        <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{article.excerpt}</p>
        <div className="mt-2 text-[11px] uppercase tracking-widest text-muted-foreground">
          {formatDate(article.published_at)}
        </div>
      </Link>
    );
  }

  if (size === "sm") {
    return (
      <Link
        to="/noticia/$slug"
        params={{ slug: article.slug }}
        className="group flex gap-3 border-b border-border pb-4"
      >
        {article.image_url && (
          <div className="relative aspect-square w-24 shrink-0 overflow-hidden rounded">
            <img
              src={article.image_url}
              alt={article.title}
              loading="lazy"
              className="h-full w-full object-cover transition-transform group-hover:scale-105"
            />
          </div>
        )}
        <div className="min-w-0">
          <span className="text-[10px] font-bold uppercase tracking-widest text-primary">
            {cat?.short ?? article.category}
          </span>
          <h4 className="mt-1 font-display text-base leading-tight group-hover:text-primary transition-colors line-clamp-3">
            {article.title}
          </h4>
          <div className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">
            {formatDate(article.published_at)}
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link to="/noticia/$slug" params={{ slug: article.slug }} className="group block">
      <div className="relative aspect-[16/10] overflow-hidden rounded-md bg-secondary">
        {article.image_url && (
          <img
            src={article.image_url}
            alt={article.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        )}
        <span className="absolute left-3 top-3 bg-primary/95 px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-primary-foreground">
          {cat?.short ?? article.category}
        </span>
      </div>
      <h3 className="mt-3 font-display text-lg leading-tight group-hover:text-primary transition-colors line-clamp-3">
        {article.title}
      </h3>
      <div className="mt-1 text-[10px] uppercase tracking-widest text-muted-foreground">
        {formatDate(article.published_at)}
      </div>
    </Link>
  );
}
