import { tr } from "@/lib/i18n/core";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { BureauTeaser, bureauQuery } from "@/components/Bureau";
import { HomeAnalytics, homeRacesQuery } from "@/components/HomeAnalytics";
import { TeamCrest } from "@/components/analytics/Club";
import { BestForm, ClubPicker, DailyDuel } from "@/components/profiles/Board";
import { PlayerTile, newsPlayersQuery } from "@/components/profiles/Discover";
import { ProfileFinder } from "@/components/profiles/Finder";
import { Crumbs, Frame, crumbGraph, panel, profileHead } from "@/components/profiles/Parts";
import { CLUBS, fanName } from "@/lib/profiles/clubs";
import { clubDirectory } from "@/lib/profiles/profiles.functions";

const POPULAR = ["america", "chivas", "real-madrid", "barcelona", "cruz-azul", "inter-miami"].map((s) => CLUBS.find((c) => c.slug === s)!);

export const Route = createFileRoute("/clubes/")({
  validateSearch: (s: Record<string, unknown>): { liga?: string } => (typeof s.liga === "string" && /^[a-z0-9-]{2,40}$/.test(s.liga) ? { liga: s.liga } : {}),
  loader: async ({ context: { queryClient } }) => {
    // prefetchQuery never throws: the page opens even when one of these blocks cannot load.
    const [board] = await Promise.all([clubDirectory(), queryClient.prefetchQuery(newsPlayersQuery), queryClient.prefetchQuery(homeRacesQuery), queryClient.prefetchQuery(bureauQuery)]);
    return board;
  },
  staleTime: 300_000,
  head: () => profileHead({
    title: tr("Clubes y futbolistas: plantillas y rendimiento | DelDeporte"),
    description: tr("Perfiles de clubes y futbolistas de México, España, Inglaterra, Italia, Alemania, Francia, Estados Unidos, Argentina y Colombia: plantilla, trayectoria, forma y próximos partidos."),
    path: "/clubes", indexable: true, graph: [crumbGraph([[tr("Inicio"), "/"], [tr("Analytics"), "/analytics"], [tr("Clubes"), "/clubes"]])],
  }),
  component: Clubs,
});

function Clubs() {
  const { groups, duels, best } = Route.useLoaderData();
  const { liga } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: players = [] } = useQuery(newsPlayersQuery);
  const active = groups.some((g) => g.league.slug === liga) ? liga! : groups[0]!.league.slug;
  return (
    <Frame>
      <Crumbs items={[{ name: tr("Analytics"), to: "/analytics" }, { name: tr("Clubes") }]} />
      <div className="mt-3 grid min-w-0 gap-5 lg:grid-cols-2">
        <section className="analytics-console relative min-w-0 rounded-2xl border border-analytics-line p-4 sm:p-7">
          <h1 className="font-display text-5xl font-normal leading-none tracking-wide sm:text-7xl">{tr("Clubes y futbolistas")}</h1>
          <p className="mt-2 text-sm text-analytics-muted sm:text-base">{tr("Cómo llega tu equipo, contra quién juega y quiénes lo forman.")}</p>
          <ProfileFinder />
          <ul aria-label={tr("Clubes populares")} data-popular className="mt-4 grid grid-cols-3 gap-2">
            {POPULAR.map((c) => <li key={c.slug} className="min-w-0"><Link to="/clubes/$slug" params={{ slug: c.slug }} className="flex h-full min-h-11 min-w-0 flex-col items-center gap-1.5 rounded-xl border border-analytics-line bg-analytics-panel-strong p-2 text-center text-xs font-bold leading-tight transition-colors hover:border-analytics-gold focus-visible:outline-2 focus-visible:outline-analytics-gold sm:text-sm"><TeamCrest name={c.name} className="size-10 sm:size-12" />{fanName(c.name)}</Link></li>)}
          </ul>
        </section>
        <DailyDuel duels={duels} />
      </div>
      <ClubPicker groups={groups} active={active} onPick={(slug) => navigate({ search: { liga: slug }, replace: true, resetScroll: false })} />
      <BestForm best={best} />
      {players.length > 0 && (
        <section data-news-players className={panel}>
          <h2 className="font-display text-3xl font-normal tracking-wide sm:text-4xl">{tr("Futbolistas en las noticias")}</h2>
          <ul className="-mx-4 mt-3 flex snap-x gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] sm:mx-0 sm:grid sm:grid-cols-2 sm:overflow-visible sm:px-0 lg:grid-cols-4">{players.map((p) => <li key={p.slug} className="w-56 shrink-0 snap-start sm:w-auto sm:min-w-0"><PlayerTile p={p} /></li>)}</ul>
        </section>
      )}
      <HomeAnalytics className="mt-5" />
      <BureauTeaser look="banner" className="mt-5" />
    </Frame>
  );
}
