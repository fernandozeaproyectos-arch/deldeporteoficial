import { lp } from "@/lib/i18n/paths";
import { tr } from "@/lib/i18n/core";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { ArrowUpRight } from "lucide-react";
import type { ArticleRow } from "@/lib/articles.functions";
import { radarFeed } from "@/lib/radar.functions";
import { useCorrespondent } from "./Bureau";
import { Originals, RadarGrid, RadarLegend, SectionTitle } from "./radar/Radar";

/** A country or competition only shows videos with its own label. */
export const footballRadarQuery = (region?: string) =>
  queryOptions({
    queryKey: ["radar", "futbol", region ?? ""],
    queryFn: () => radarFeed({ data: { sport: "futbol", shorts: false, limit: 8, ...(region ? { competition: region } : {}) } }),
    staleTime: 60_000,
  });

/** Videos under the football news: our correspondent first, then the selection from other channels. */
export function FootballVideos({ region, teaser }: { region?: string; teaser: boolean }) {
  const found = useCorrespondent();
  const { data: radar } = useQuery(footballRadarQuery(region));
  // The invitation higher up already shows the latest pieces: here come others, while there are enough.
  const above = new Set(teaser ? found?.latest.map((x) => x.id) : []);
  const others = found?.videos.filter((x) => !above.has(x.id)) ?? [];
  const own = (others.length >= 5 ? others : (found?.videos ?? [])).slice(0, 5);
  const items = radar?.items ?? [];
  if (!own.length && !items.length) return null;
  return (
    <div data-football-videos className="mt-14 border-t-2 border-primary pt-2">
      {found && own.length > 0 && (
        <Originals articles={own.map((a) => ({ ...a, article_type: "video" })) as unknown as ArticleRow[]} surface="videos" kicker={tr("Videos · Corresponsal en ") + found.p.city} title={tr("Desde ") + found.p.city + " con " + found.p.name} action={tr("Ver todo de ") + found.p.name}>{tr("Imágenes propias de DelDeporte, desde el lugar de la noticia.")}</Originals>
      )}
      {items.length > 0 && (
        <section data-football-radar aria-labelledby="radar-futbol" className="mt-14">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <SectionTitle id="radar-futbol" kicker={tr("Selección editorial")} title={tr("Radar Deportivo")}>{tr("Lo más relevante del deporte, desde sus fuentes originales.")}</SectionTitle>
            <a href={lp("/radar-deportivo?deporte=futbol")} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-primary px-5 text-sm font-bold text-primary hover:bg-primary hover:text-primary-foreground">{tr("Ver más videos ")}<ArrowUpRight className="size-4" aria-hidden="true" />
            </a>
          </div>
          <RadarGrid videos={items} surface="videos" />
          <RadarLegend />
        </section>
      )}
    </div>
  );
}
