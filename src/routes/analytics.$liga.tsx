import { createFileRoute, redirect } from "@tanstack/react-router";
import { analyticsHead, leagueBySlug } from "@/lib/analytics/leagues";
import { firstAnalysis } from "@/lib/analytics/first-analysis";

export const Route = createFileRoute("/analytics/$liga")({
  beforeLoad: ({ params }) => {
    if (!leagueBySlug(params.liga)) throw redirect({ to: "/analytics", search: {} });
  },
  loaderDeps: ({ search }) => search,
  loader: async ({ deps, params }) => ({
    first: await firstAnalysis({ ...deps, league: leagueBySlug(params.liga)?.id }),
  }),
  head: ({ params }) => analyticsHead(leagueBySlug(params.liga)?.id),
});
