import { publicAuthor } from "@/lib/editorial-access";
import { useLocalStories } from "@/hooks/useLocalStories";
import { locale, tr } from "@/lib/i18n/core";
import type { ReactNode } from "react";
import { CirclePlay } from "lucide-react";
import { CoverBoundary } from "./CoverBoundary";
import { hasReadyCover } from "@/lib/cover-delivery";
import { Link } from "@tanstack/react-router";
import { CATEGORY_MAP } from "@/lib/categories";
import type { ArticleRow } from "@/lib/articles.functions";
import { SmartCover } from "./SmartCover";
import { FootballTag } from "./FootballTag";
import { ArticleTypeBadge } from "./ArticleTypeBadge";

const MONTHS_ES_SHORT = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
function formatDate(iso: string) {
  const parts = new Intl.DateTimeFormat(locale(), {
    day: "numeric",
    month: "numeric",
    timeZone: "America/Mexico_City",
  }).formatToParts(new Date(iso));
  const map = parts.reduce<Record<string, string>>((acc, p) => {
    if (p.type !== "literal") acc[p.type] = p.value;
    return acc;
  }, {});
  const month = MONTHS_ES_SHORT[Math.max(0, Math.min(11, Number(map.month) - 1))];
  return `${map.day} ${month}`;
}

interface Props {
  article: ArticleRow;
  size?: "sm" | "md" | "lg" | "hero";
  /** Optional mosaic replacement; other lists retain their text-card fallback. */
  onCoverUnavailable?: () => void;
  coverFallback?: ReactNode;
  /** On phones, a small photo beside the headline instead of a full-width card. */
  row?: boolean;
}

const ArchiveTag = () => (
  <span className="inline-flex items-center rounded border border-border bg-secondary px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">{tr("Archivo")}</span>
);

export function ArticleCard(given: Props) {
  const props = { ...given, article: useLocalStories()(given.article) };
  // An original video without a verified poster stays accessible and retains its card layout.
  // A mosaic that supplies its own replacement callback keeps that behavior on image failure.
  const fallback = props.coverFallback ?? (props.article.article_type === "video"
    ? <ArticleCardContent {...props} videoPreviewUnavailable />
    : <ArticleTextCard {...props} />);
  if (!hasReadyCover(props.article)) return fallback;
  return (
    <CoverBoundary
      key={`${props.article.id}:${props.article.image_url}`}
      fallback={props.onCoverUnavailable ? null : fallback}
      onUnavailable={props.onCoverUnavailable}
    >
      <ArticleCardContent {...props} />
    </CoverBoundary>
  );
}

/** Keep an existing publication accessible while its own photograph is repaired. */
function ArticleTextCard({ article }: Props) {
  return (
    <Link to="/noticia/$slug" params={{ slug: article.slug }} className="group block border-b border-border py-4">
      <span className="flex flex-wrap items-center gap-1.5"><span className="text-xs font-bold uppercase text-primary">{tr(CATEGORY_MAP[article.category]?.name ?? article.category)}</span><FootballTag region={article.region} /></span>
      <h3 className="mt-2 break-words font-sans font-bold leading-snug tracking-tight text-lg group-hover:text-primary">{article.title}</h3>
      <time dateTime={article.published_at} className="mt-2 block text-xs text-muted-foreground">{formatDate(article.published_at)}</time>
    </Link>
  );
}

function VideoCoverPlaceholder({ compact = false }: { compact?: boolean }) {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-white"
      style={{ background: "linear-gradient(135deg, #112b42 5%, #143e3b 68%, #176335 100%)" }}>
      <CirclePlay aria-hidden="true" className={compact ? "size-7" : "size-12 sm:size-14"} strokeWidth={1.5} />
      {!compact && <span className="text-xs font-semibold">{tr("Ver video")}</span>}
      {!compact && <span className="text-[10px] text-white/85">{tr("Miniatura no disponible")}</span>}
    </div>
  );
}

function ArticleCardContent({ article, size = "md", row = false, videoPreviewUnavailable = false }: Props & { videoPreviewUnavailable?: boolean }) {
  const cat = CATEGORY_MAP[article.category];
  const isArchive = Boolean((article as any).is_archive_recovery);
  // Every card is a story: only special formats (video, analysis, result…) need a badge.
  const showTypeBadge = article.article_type && !["breaking", "noticia"].includes(article.article_type);
  if (size === "hero") {
    return (
      <Link
        to="/noticia/$slug"
        params={{ slug: article.slug }}
        className="group relative block overflow-hidden rounded-lg shadow-elegant min-h-[420px] md:min-h-[560px]"
      >
        <div className="absolute inset-0 transition-transform duration-700 group-hover:scale-105">
          {videoPreviewUnavailable ? <VideoCoverPlaceholder compact={false} /> : <SmartCover src={article.image_url} articleId={article.id} alt={article.title} fit={article.cover_fit} category={article.category} />}
        </div>
        <div className="absolute inset-0 gradient-hero" />
        <div className="relative flex h-full min-h-[420px] md:min-h-[560px] flex-col justify-end p-6 md:p-10">
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <span className="inline-flex w-fit items-center gap-2 bg-primary px-3 py-1 text-xs font-bold uppercase tracking-widest text-primary-foreground">
              <span className="live-dot" /> {tr(cat?.name ?? article.category)}
            </span>
            <FootballTag region={article.region} variant="badge" />
            {showTypeBadge && <ArticleTypeBadge type={article.article_type} size="md" />}
          </div>
          <h2 className="font-display text-3xl md:text-5xl text-primary-foreground text-balance max-w-3xl break-words">
            {article.title}
          </h2>
          <p className="mt-3 max-w-2xl text-base md:text-lg text-white/85 line-clamp-2">{article.excerpt}</p>
          <div className="mt-4 text-xs uppercase tracking-widest text-white/70">
            {publicAuthor(article.author, article.is_original)} · {formatDate(article.published_at)}
          </div>
        </div>
      </Link>
    );
  }

  if (size === "lg") {
    return (
      <Link to="/noticia/$slug" params={{ slug: article.slug }} className="group block">
        <div className="relative aspect-[16/10] overflow-hidden rounded-md bg-secondary">
          <div className="absolute inset-0 transition-transform duration-500 group-hover:scale-105">
            {videoPreviewUnavailable ? <VideoCoverPlaceholder compact={false} /> : <SmartCover src={article.image_url} articleId={article.id} alt={article.title} fit={article.cover_fit} category={article.category} />}
          </div>
          <div className="absolute inset-x-3 top-3 flex flex-wrap gap-1.5">
            <span className="bg-primary px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-primary-foreground">
              {tr(cat?.short ?? article.category)}
            </span>
            <FootballTag region={article.region} variant="badge" />
            {showTypeBadge && <ArticleTypeBadge type={article.article_type} />}
          </div>
        </div>
        <h3 className="mt-3 font-display text-2xl text-balance group-hover:text-primary transition-colors break-words">
          {article.title}
        </h3>
        <p className="mt-2 text-sm text-muted-foreground line-clamp-2">{article.excerpt}</p>
        <div className="mt-2 flex items-center gap-1.5 text-[11px] uppercase tracking-widest text-muted-foreground">
          {formatDate(article.published_at)}
          {isArchive && <ArchiveTag />}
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
        <div className="relative aspect-video w-24 shrink-0 overflow-hidden rounded bg-card">
          <div className="absolute inset-0 transition-transform group-hover:scale-105">
            {videoPreviewUnavailable ? <VideoCoverPlaceholder compact /> : <SmartCover src={article.image_url} articleId={article.id} alt={article.title} fit={article.cover_fit} category={article.category} />}
          </div>
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[10px] font-bold uppercase tracking-widest text-primary">
              {tr(cat?.short ?? article.category)}
            </span>
            <FootballTag region={article.region} />
            {showTypeBadge && <ArticleTypeBadge type={article.article_type} size="xs" />}
          </div>
          <h4 className="mt-1 font-sans font-bold leading-snug tracking-tight text-[15px] group-hover:text-primary transition-colors break-words">
            {article.title}
          </h4>
          <div className="mt-1 flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-muted-foreground">
            {formatDate(article.published_at)}
            {isArchive && <ArchiveTag />}
          </div>
        </div>
      </Link>
    );
  }

  return (
    <Link to="/noticia/$slug" params={{ slug: article.slug }} className={`group ${row ? "flex gap-3 sm:block" : "block"}`}>
      <div className={`relative overflow-hidden rounded-md bg-secondary ${row ? "aspect-[4/3] w-28 shrink-0 self-start sm:aspect-[16/10] sm:w-full" : "aspect-[16/10]"}`}>
        <div className="absolute inset-0 transition-transform duration-500 group-hover:scale-105">
          {videoPreviewUnavailable ? <VideoCoverPlaceholder compact={row} /> : <SmartCover src={article.image_url} articleId={article.id} alt={article.title} fit={article.cover_fit} category={article.category} />}
        </div>
        <div className={`absolute inset-x-3 top-3 flex-wrap gap-1.5 ${row ? "hidden sm:flex" : "flex"}`}>
          <span className="bg-primary px-2 py-0.5 text-[10px] font-bold uppercase tracking-widest text-primary-foreground">
            {tr(cat?.short ?? article.category)}
          </span>
          <FootballTag region={article.region} variant="badge" />
          {showTypeBadge && <ArticleTypeBadge type={article.article_type} />}
        </div>
      </div>
      <div className="min-w-0">
      {row && (
        <div className="flex flex-wrap items-center gap-1.5 sm:hidden">
          <span className="text-[10px] font-bold uppercase tracking-widest text-primary">{tr(cat?.short ?? article.category)}</span>
          <FootballTag region={article.region} />
          {showTypeBadge && <ArticleTypeBadge type={article.article_type} size="xs" />}
        </div>
      )}
      <h3 className={`font-sans font-bold leading-snug tracking-tight group-hover:text-primary transition-colors break-words ${row ? "mt-1 text-[15px] sm:mt-3 sm:text-[17px]" : "mt-3 text-[17px]"}`}>
        {article.title}
      </h3>
      <div className="mt-1 flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-muted-foreground">
        {formatDate(article.published_at)}
        {isArchive && <ArchiveTag />}
      </div>
      </div>
    </Link>
  );
}
