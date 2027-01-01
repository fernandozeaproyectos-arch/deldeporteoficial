import { lp } from "@/lib/i18n/paths";
import { tr } from "@/lib/i18n/core";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import { radarFeed } from "@/lib/radar.functions";
import { RadarCarousel, RadarLegend, SectionTitle } from "./Radar";

const SIZE = 12;
/** Twelve videos for other sections, in a slow carousel. An article about a country or competition prefers its own label. */
export const radarPreviewQuery = (sport?: "futbol", region?: string | null) =>
  queryOptions({
    queryKey: ["radar", "adelanto", sport ?? "", region ?? ""],
    queryFn: async () => {
      const base = { shorts: false, limit: SIZE, ...(sport ? { sport } : {}) };
      const own = region ? (await radarFeed({ data: { ...base, competition: region } })).items : [];
      if (own.length >= SIZE) return own;
      const more = (await radarFeed({ data: { ...base, limit: SIZE * 2 } })).items;
      return [...own, ...more.filter((v) => !own.some((o) => o.id === v.id))].slice(0, SIZE);
    },
    staleTime: 60_000,
    retry: false,
  });

/** Nothing is drawn while there are no approved videos. */
export function RadarPreview({ sport, region, className = "" }: { sport?: "futbol"; region?: string | null; className?: string }) {
  const { data: items } = useQuery(radarPreviewQuery(sport, region));
  if (!items?.length) return null;
  return (
    <section data-radar-home aria-labelledby="radar-adelanto" className={className}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SectionTitle id="radar-adelanto" kicker={tr("Videos · Selección editorial")} title={tr("Radar Deportivo")}>{tr("Lo más relevante del deporte, desde sus fuentes originales.")}</SectionTitle>
        <a href={lp("/radar-deportivo" + (sport ? "?deporte=" + sport : ""))} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-primary px-5 text-sm font-bold text-primary hover:bg-primary hover:text-primary-foreground">{tr("Ver más videos ")}<ArrowUpRight className="size-4" aria-hidden="true" />
        </a>
      </div>
      <RadarCarousel videos={items} surface="videos" />
      <RadarLegend short />
    </section>
  );
}
