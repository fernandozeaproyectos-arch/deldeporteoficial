import { tr } from "@/lib/i18n/core";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Search } from "lucide-react";
import { TeamCrest } from "@/components/analytics/Club";
import { CLUBS, LINE_NAME, fanName } from "@/lib/profiles/clubs";
import { newsPlayers } from "@/lib/profiles/profiles.functions";
import type { PlayerCard } from "@/lib/profiles/profiles.server";

export const newsPlayersQuery = queryOptions({ queryKey: ["news-players"], queryFn: () => newsPlayers(), staleTime: 600_000, retry: false });
const FRONT = ["america", "real-madrid", "chivas", "barcelona", "cruz-azul", "inter-miami", "manchester-city", "tigres", "liverpool", "monterrey", "paris-saint-germain", "pumas", "bayern-munich", "boca-juniors", "arsenal", "river-plate"];
const find = (slug: string) => CLUBS.find((c) => c.slug === slug)!;
/** Clubs of a competition; without one of ours, the front page selection. */
export const clubsOf = (league?: number) => { const own = CLUBS.filter((c) => c.league === league); return own.length ? own : FRONT.map(find); };

export function ClubStrip({ league, dark = false }: { league?: number; dark?: boolean }) {
  return (
    <ul data-club-strip className="mt-4 flex snap-x gap-2 overflow-x-auto pb-2 [scrollbar-width:thin]">
      {clubsOf(league).map((c) => (
        <li key={c.slug} className="shrink-0 snap-start">
          <Link to="/clubes/$slug" params={{ slug: c.slug }} className={`flex h-full w-24 flex-col items-center gap-2 rounded-xl border p-2 text-center text-xs font-bold leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-primary sm:w-28 ${dark ? "border-analytics-line bg-analytics-panel-strong text-analytics-ink hover:border-analytics-gold" : "border-border bg-card text-foreground hover:border-primary"}`}>
            <TeamCrest name={c.name} className="size-12 sm:size-14" />{fanName(c.name)}
          </Link>
        </li>
      ))}
    </ul>
  );
}
export function PlayerTile({ p, dark = false }: { p: PlayerCard; dark?: boolean }) {
  return (
    <Link to="/jugadores/$slug" params={{ slug: p.slug }} data-player-tile className={`group flex h-full min-w-0 items-center gap-3 rounded-xl border p-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-primary ${dark ? "border-analytics-line bg-analytics-panel-strong text-analytics-ink hover:border-analytics-gold" : "border-border bg-card text-foreground hover:border-primary"}`}>
      <span className="flex size-12 shrink-0 items-center justify-center rounded-lg bg-[#098926] font-display text-3xl leading-none text-white tabular-nums" aria-hidden="true">{p.no ?? "–"}</span>
      <span className="min-w-0">
        <strong className="block break-words text-sm leading-tight">{p.name}</strong>
        <span className={`mt-0.5 flex items-center gap-1.5 text-xs ${dark ? "text-analytics-muted" : "text-muted-foreground"}`}><TeamCrest name={p.club} className="size-5" />{tr(LINE_NAME[p.line])}</span>
      </span>
    </Link>
  );
}
/** Entrance to the profiles for the front page. */
export function ClubsAndPlayers({ className = "" }: { className?: string }) {
  const { data = [] } = useQuery(newsPlayersQuery);
  return (
    <section data-discover aria-labelledby="discover-title" className={className}>
      <div className="analytics-console relative min-w-0 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-7">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <h2 id="discover-title" className="font-display text-3xl font-normal leading-none tracking-wide sm:text-5xl">{tr("¿Cómo llega tu equipo?")}</h2>
            <p className="mt-2 text-sm text-analytics-muted sm:text-base">{tr("Forma, plantilla y próximos partidos de {0} clubes.", [CLUBS.length])}</p>
          </div>
          <Link to="/clubes" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-analytics-gold px-5 text-sm font-extrabold text-[#0E1217] focus-visible:outline-2 focus-visible:outline-white"><Search className="size-4" aria-hidden="true" />{tr(" Buscar club o futbolista")}</Link>
        </div>
        <ClubStrip dark />
        {data.length > 0 && (
          <>
            <h3 className="mt-4 font-sans text-base font-extrabold">{tr("Futbolistas en las noticias")}</h3>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">{data.slice(0, 4).map((p) => <li key={p.slug} className="min-w-0"><PlayerTile p={p} dark /></li>)}</ul>
          </>
        )}
      </div>
    </section>
  );
}
/** Thin version for the football section: the clubs of the chosen country. */
export function PickClub({ league, className = "" }: { league?: number; className?: string }) {
  return (
    <section data-pick-club aria-labelledby="pick-club" className={className}>
      <div className="flex flex-wrap items-center justify-between gap-x-4">
        <h2 id="pick-club" className="font-display text-2xl tracking-wide">{tr("Elige tu club")}</h2>
        <Link to="/clubes" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-bold text-primary underline underline-offset-2">{tr("Todos los clubes y futbolistas ")}<ArrowRight className="size-4" aria-hidden="true" /></Link>
      </div>
      <ClubStrip league={league} />
    </section>
  );
}
