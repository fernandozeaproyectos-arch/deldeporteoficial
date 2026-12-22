import { createServerFn } from "@tanstack/react-start";
import { analyticsQuery } from "./query";

/** The same archive analysis the public API serves, included in the first HTML. */
export const analyticsFirstPage = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => analyticsQuery.parse(d))
  .handler(async ({ data }) => {
    const { getFootballAnalytics } = await import("./football.server");
    return getFootballAnalytics(data);
  });

export type TitleRace = Array<{ league: number; team: string; title: number; asOf: string }>;
/** Leader of each season model, only where the archive covers the current season. */
export const titleRaces = createServerFn({ method: "GET" }).handler(async (): Promise<TitleRace> => {
  const { seasonOutlook } = await import("./football.server");
  const { ANALYTICS_LEAGUES } = await import("./football");
  return ANALYTICS_LEAGUES.flatMap((l) => {
    const outlook = seasonOutlook(l.id);
    const best = outlook && [...outlook.rows].sort((a, b) => b.title - a.title)[0];
    return best ? [{ league: l.id, team: best.name, title: best.title, asOf: outlook.asOf }] : [];
  });
});
