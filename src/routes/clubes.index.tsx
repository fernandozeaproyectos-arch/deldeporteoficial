import { createFileRoute, Link } from "@tanstack/react-router";
import { Crumbs, Frame, crumbGraph, link, panel, profileHead } from "@/components/profiles/Parts";
import { useQuery } from "@tanstack/react-query";
import { PlayerTile, newsPlayersQuery } from "@/components/profiles/Discover";
import { ProfileFinder } from "@/components/profiles/Finder";
import { TeamCrest } from "@/components/analytics/Club";
import { leagueLogo } from "@/lib/football-leagues";
import { clubDirectory } from "@/lib/profiles/profiles.functions";

export const Route = createFileRoute("/clubes/")({
  loader: async ({ context }) => { const [groups] = await Promise.all([clubDirectory(), context.queryClient.prefetchQuery(newsPlayersQuery)]); return groups; },
  head: () => profileHead({
    title: "Clubes y futbolistas: plantillas y rendimiento | DelDeporte",
    description: "Perfiles de clubes y futbolistas de México, España, Inglaterra, Italia, Alemania, Francia, Estados Unidos, Argentina y Colombia: plantilla, trayectoria, forma y próximos partidos.",
    path: "/clubes", indexable: true, graph: [crumbGraph([["Inicio", "/"], ["Analytics", "/analytics"], ["Clubes", "/clubes"]])],
  }),
  component: Clubs,
});

function Clubs() {
  const groups = Route.useLoaderData();
  const { data: players = [] } = useQuery(newsPlayersQuery);
  return (
    <Frame>
      <Crumbs items={[{ name: "Analytics", to: "/analytics" }, { name: "Clubes" }]} />
      <section className="analytics-console relative mt-3 rounded-2xl border border-analytics-line p-4 sm:p-7">
        <h1 className="font-display text-5xl font-normal leading-none tracking-wide sm:text-7xl">Clubes y futbolistas</h1>
        <p className="mt-2 max-w-2xl text-sm text-analytics-muted sm:text-base">Plantilla, trayectoria, momento de forma y próximos partidos.</p>
        <ProfileFinder />
      </section>
      {players.length > 0 && <section className={panel}><h2 className="font-display text-3xl tracking-wide">Futbolistas en las noticias</h2><ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{players.map((p) => <li key={p.slug} className="min-w-0"><PlayerTile p={p} /></li>)}</ul></section>}
      {groups.map((g) => (
        <section key={g.league.id} className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="flex items-center gap-2 font-display text-3xl tracking-wide">
              <img src={leagueLogo(g.league.id === 239 ? 242 : g.league.id)} alt="" className="size-8 rounded bg-white object-contain p-0.5" /> {g.league.name}
            </h2>
            <Link to="/analytics/$liga" params={{ liga: g.league.slug }} search={{}} className={`${link} text-sm`}>Estadísticas de la liga</Link>
          </div>
          <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {g.clubs.map((c) => (
              <li key={c.slug} className="min-w-0">
                <Link to="/clubes/$slug" params={{ slug: c.slug }} className="flex h-full min-w-0 flex-col items-center gap-2 rounded-xl border border-analytics-line bg-analytics-panel-strong p-3 text-center transition-colors hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal">
                  <TeamCrest name={c.name} className="size-14" />
                  <strong className="break-words text-sm leading-tight">{c.name}</strong>
                  <span className="text-xs text-analytics-muted">{[c.city, c.players > 0 && `${c.players} jugadores`].filter(Boolean).join(" · ")}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Frame>
  );
}
