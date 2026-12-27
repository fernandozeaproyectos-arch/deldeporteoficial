import { tr } from "@/lib/i18n/core";
import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { ArticleCard } from "@/components/ArticleCard";
import { BureauPreview } from "@/components/Bureau";
import { listArticleCards } from "@/lib/articles.functions";
import { hasReadyCover } from "@/lib/cover-delivery";
import { isDisplayable } from "@/lib/display-quality";

/** News after the statistics. It loads only when the reader gets close, so the analysis stays light. */
export function KeepReading() {
  const root = useRef<HTMLDivElement>(null);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!root.current) return;
    const watch = new IntersectionObserver(([entry]) => {
      if (!entry?.isIntersecting) return;
      setNear(true);
      watch.disconnect();
    }, { rootMargin: "900px 0px" });
    watch.observe(root.current);
    return () => watch.disconnect();
  }, []);
  const football = useQuery({
    queryKey: ["analytics-football-news"],
    queryFn: () => listArticleCards({ data: { category: "futbol", limit: 24 } }),
    enabled: near,
    staleTime: 300_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
  // Stories without a football label belong to another sport and wait for their category fix.
  const news = (football.data?.articles ?? []).filter((a) => a.region && hasReadyCover(a) && isDisplayable(a as never)).slice(0, 4);
  return (
    <div ref={root} data-keep-reading className="mt-8 border-t-4 border-analytics-signal pt-6">
      {!football.isError && (news.length > 0 || !football.isFetched) && (
        <section aria-labelledby="keep-football">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-[0.18em] text-analytics-signal">{tr("Sigue en DelDeporte")}</p>
              <h2 id="keep-football" className="mt-1 font-display text-3xl font-normal tracking-wide sm:text-4xl">{tr("Lo último en fútbol")}</h2>
            </div>
            <Link to="/categoria/$slug" params={{ slug: "futbol" }} search={{}} className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-analytics-signal hover:underline">{tr("Ver todo el fútbol ")}<ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="flex snap-x gap-4 overflow-x-auto pb-2 sm:grid sm:grid-cols-2 sm:gap-5 lg:grid-cols-4">
            {news.length
              ? news.map((a) => <div key={a.id} className="w-[78%] shrink-0 snap-start sm:w-auto"><ArticleCard article={a} /></div>)
              : [0, 1, 2, 3].map((i) => <div key={i} aria-hidden="true" className="aspect-[16/12] w-[78%] shrink-0 sm:w-auto rounded-md bg-analytics-panel-strong motion-safe:animate-pulse" />)}
          </div>
        </section>
      )}
      <BureauPreview enabled={near} />
    </div>
  );
}
