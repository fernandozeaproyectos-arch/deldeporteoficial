import { publicAuthor } from "@/lib/editorial-access";
import { useLocalStories } from "@/hooks/useLocalStories";
import { locale, tr } from "@/lib/i18n/core";
import { hasReadyCover } from "@/lib/cover-delivery";
import { useState, useEffect, useRef } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { CATEGORY_MAP } from "@/lib/categories";
import type { ArticleRow } from "@/lib/articles.functions";
import { cn } from "@/lib/utils";
import { FootballTag } from "./FootballTag";
import { SmartCover } from "./SmartCover";

const SITE_TIME_ZONE = "America/Mexico_City";

function formatDate(iso: string) {
  const parts = new Intl.DateTimeFormat(locale(), {
    day: "numeric",
    month: "short",
    timeZone: SITE_TIME_ZONE,
  }).formatToParts(new Date(iso));

  const values = parts.reduce<Record<string, string>>((acc, part) => {
    if (part.type !== "literal") acc[part.type] = part.value.replace(".", "");
    return acc;
  }, {});

  return `${values.day} ${values.month}`;
}

export function HeroSlider({ articles, intervalMs = 6000 }: { articles: ArticleRow[]; intervalMs?: number }) {
  const local = useLocalStories();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [unavailable,setUnavailable]=useState<string[]>([]);
  const slides = articles.filter(article=>hasReadyCover(article)&&!unavailable.includes(`${article.id}:${article.image_url}`)).slice(0,6);
  const count = slides.length;
  const touchStartX = useRef<number | null>(null);
  const touchDeltaX = useRef(0);

  useEffect(() => {
    if (paused || count <= 1) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % count), intervalMs);
    return () => clearInterval(t);
  }, [paused, count, intervalMs]);

  useEffect(()=>{if(count&&index>=count)setIndex(0);},[count,index]);
  if (count === 0) return null;
  const go = (i: number) => setIndex(((i % count) + count) % count);

  return (
    <div
      className="relative h-full overflow-hidden rounded-lg bg-card shadow-elegant"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={(e) => {
        setPaused(true);
        touchStartX.current = e.touches[0].clientX;
        touchDeltaX.current = 0;
      }}
      onTouchMove={(e) => {
        if (touchStartX.current === null) return;
        touchDeltaX.current = e.touches[0].clientX - touchStartX.current;
      }}
      onTouchEnd={() => {
        const dx = touchDeltaX.current;
        if (Math.abs(dx) > 40) go(index + (dx < 0 ? 1 : -1));
        touchStartX.current = null;
        touchDeltaX.current = 0;
        setPaused(false);
      }}
    >
      <div
        className="flex items-stretch transition-transform duration-700 ease-out"
        style={{ transform: `translateX(-${index * 100}%)` }}
      >
        {slides.map(local).map((a, i) => {
          const cat = CATEGORY_MAP[a.category];
          return (
            <Link
              key={a.id}
              to="/noticia/$slug"
              params={{ slug: a.slug }}
              className="group relative flex min-h-[360px] w-full shrink-0 flex-col justify-end md:min-h-[480px] lg:min-h-[540px]"
            >
              {(i === index || i === (index + 1) % count || i === (index + count - 1) % count) && <SmartCover
                src={a.image_url}
                articleId={a.id}
                fit={a.cover_fit}
                onUnavailable={()=>setUnavailable(previous=>previous.includes(`${a.id}:${a.image_url}`)?previous:[...previous,`${a.id}:${a.image_url}`])}
                category={a.category}
                alt={a.title}
                eager={i === index}
                className="absolute inset-0 transition-transform duration-[1.2s] group-hover:scale-105"
              />}
              <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/30 to-transparent" />
              <div className="relative mt-28 p-5 pb-10 md:mt-52 md:p-7 md:pb-10">
                <div className="mb-3 flex flex-wrap items-center gap-2"><span className="inline-flex w-fit items-center gap-2 bg-primary px-2.5 py-1 text-[10px] font-bold uppercase tracking-widest text-primary-foreground">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-white" />
                  </span>
                  {tr(cat?.name ?? a.category)}
                </span><FootballTag region={a.region} variant="badge" /></div>
                <h2 className="font-display text-xl md:text-2xl lg:text-3xl text-white text-balance break-words max-w-3xl">
                  {a.title}
                </h2>
                <div className="mt-2 text-[11px] uppercase tracking-widest text-white/70">
                  {publicAuthor(a.author, a.is_original)} · {formatDate(a.published_at)}
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {count > 1 && (
        <>
          <button
            type="button"
            aria-label={tr("Anterior")}
            onClick={() => go(index - 1)}
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white transition hover:bg-black/80 opacity-80 md:opacity-60 md:hover:opacity-100"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            aria-label={tr("Siguiente")}
            onClick={() => go(index + 1)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-black/50 p-2 text-white transition hover:bg-black/80 opacity-80 md:opacity-60 md:hover:opacity-100"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className="absolute bottom-2 left-1/2 flex -translate-x-1/2 gap-1.5">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                aria-label={tr("Ir al slide {0}", [i + 1])}
                onClick={() => go(i)}
                className={cn(
                  "h-1.5 rounded-full transition-all",
                  i === index ? "w-8 bg-white" : "w-4 bg-white/50 hover:bg-white/80",
                )}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
