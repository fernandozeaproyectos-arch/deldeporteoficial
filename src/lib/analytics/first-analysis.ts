import type { AnalysisFilters } from "./football";
import type { PublicAnalysis as Analysis } from "./public-view";
import { analyticsPageFilters } from "./query";
import { analyticsFirstPage } from "./page.functions";

export type FirstAnalysis = { filters: AnalysisFilters; data: Analysis } | null;
/** Server only: readers and crawlers get the figures in the first HTML. Later
 * changes in the browser keep using the cached public API. */
export async function firstAnalysis(search: Record<string, unknown>): Promise<FirstAnalysis> {
  if (typeof window !== "undefined") return null;
  const filters = analyticsPageFilters(search);
  try {
    return { filters, data: await analyticsFirstPage({ data: filters }) };
  } catch (error) {
    console.error("[analytics] primera carga", error);
    return null;
  }
}
