import { createFileRoute } from "@tanstack/react-router";
import { analyticsHead } from "@/lib/analytics/leagues";
import { firstAnalysis } from "@/lib/analytics/first-analysis";
import { titleRaces } from "@/lib/analytics/page.functions";

export const Route = createFileRoute("/analytics/")({
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    const [first, races] = await Promise.all([firstAnalysis(deps), titleRaces().catch(() => [])]);
    return { first, races };
  },
  // Older shared links carry ?league=: their canonical page is the competition's own.
  head: ({ match }) => analyticsHead(match.search.league),
});
