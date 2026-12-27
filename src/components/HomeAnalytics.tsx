import { dateFormat, tr } from "@/lib/i18n/core";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, GitCompareArrows, TrendingUp } from "lucide-react";
import { TeamCrest } from "@/components/analytics/Club";
import { chance } from "@/lib/analytics/format";
import { ANALYTICS_LEAGUES } from "@/lib/analytics/football";
import { LEAGUE_SLUGS } from "@/lib/analytics/leagues";
import { titleRaces } from "@/lib/analytics/page.functions";

export const homeRacesQuery = queryOptions({
  queryKey: ["home-title-races"],
  queryFn: () => titleRaces(),
  staleTime: 3_600_000,
  retry: false,
});

/** LaLiga, Premier League and Serie A: the three races most readers follow. */
const SHOWN = [140, 39, 135];
/** The comparator opens on a match everyone recognises; both clubs can be changed there. */
const COMPARE = { teamA: 1177164471, teamB: 1298777201 };
/** Three narrow cards on a phone: the everyday name fits, the registered one does not. */
const everyday = (name: string) => (name.includes("Internazionale") ? tr("Inter") : name.replace(/^FC | CF$/g, ""));
const DAY = dateFormat({ day: "numeric", month: "long", timeZone: "UTC" });

/** Home invitation to Analytics, led by real figures from the season model when they are available. */
export function HomeAnalytics({ league, className = "mx-auto mt-10 max-w-[1400px] px-4" }: { /** Competition of the section it is shown in: it goes first. */ league?: number; className?: string }) {
  const { data } = useQuery(homeRacesQuery);
  const shown = league && data?.some((r) => r.league === league) ? [league, ...SHOWN.filter((id) => id !== league)].slice(0, 3) : SHOWN;
  const races = shown.flatMap((id) => data?.find((r) => r.league === id) ?? []);
  const asOf = races.map((r) => r.asOf).sort()[0];
  return (
    <section data-home-analytics className={className} aria-labelledby="home-analytics">
      <div className="analytics-console relative overflow-hidden rounded-2xl p-5 sm:p-7 lg:grid lg:grid-cols-[1fr_1.15fr] lg:items-center lg:gap-8">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-widest text-analytics-gold">{tr("DelDeporte Analytics")}</p>
          <h2 id="home-analytics" className="mt-2 font-display text-3xl leading-none tracking-wide sm:text-4xl">{tr("¿Quién va a ganar la liga?")}</h2>
          <p className="mt-2 max-w-[44ch] text-sm text-analytics-muted sm:text-base">{tr("Favoritos, rachas y comparador de equipos con 17 mercados y calculadora de cuotas.")}</p>
          <div className="mt-4 hidden flex-wrap gap-2 lg:flex"><Actions league={league} /></div>
        </div>
        {races.length > 0 && (
          <div className="mt-4 min-w-0 lg:mt-0">
            <ul className="grid grid-cols-3 gap-2 sm:gap-3">
              {races.map((r) => (
                <li key={r.league} className="min-w-0">
                  <Link
                    to="/analytics/$liga"
                    params={{ liga: LEAGUE_SLUGS[r.league] }}
                    className="flex h-full min-w-0 flex-col items-center rounded-xl border border-analytics-line bg-analytics-panel-strong px-1.5 py-3 text-center transition-colors hover:border-analytics-gold focus-visible:outline-2 focus-visible:outline-analytics-gold"
                  >
                    <span className="text-[11px] leading-tight text-analytics-muted sm:text-xs">{ANALYTICS_LEAGUES.find((l) => l.id === r.league)?.name}</span>
                    <TeamCrest name={r.team} className="my-2 size-11 sm:size-14" />
                    <strong className="max-w-full break-words text-sm leading-tight">{everyday(r.team)}</strong>
                    <strong className="mt-auto pt-1 font-display text-3xl font-normal leading-none tabular-nums text-analytics-gold">{chance(r.title)}</strong>
                  </Link>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-analytics-muted">{tr("Probabilidad de título estimada por nuestro modelo{0}. No es una garantía. +18", [asOf ? tr(" con datos al {0}", [DAY.format(new Date(asOf + "T12:00:00Z"))]) : ""])}</p>
          </div>
        )}
        <div className="mt-4 grid gap-2 sm:flex lg:hidden"><Actions league={league} /></div>
      </div>
    </section>
  );
}

function Actions({ league }: { league?: number }) {
  const name = ANALYTICS_LEAGUES.find((l) => l.id === league)?.name;
  const base = "inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 text-sm font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-gold";
  return (
    <>
      <Link to="/analytics" search={{}} className={`${base} bg-analytics-signal text-white hover:brightness-110`}>
        <TrendingUp className="size-4" aria-hidden="true" />{tr(" Entrar a Analytics ")}<ArrowRight className="size-4" aria-hidden="true" />
      </Link>
      {league && name && league !== 140 ? (
        <Link to="/analytics/$liga" params={{ liga: LEAGUE_SLUGS[league] }} search={{}} className={`${base} border border-analytics-gold text-analytics-gold hover:bg-white/5`}>
          <GitCompareArrows className="size-4" aria-hidden="true" />{tr(" Estadísticas de {0}", [name])}</Link>
      ) : (
        <Link to="/analytics/$liga" params={{ liga: "laliga" }} search={COMPARE} className={`${base} border border-analytics-gold text-analytics-gold hover:bg-white/5`}>
          <GitCompareArrows className="size-4" aria-hidden="true" />{tr(" Comparar dos equipos")}</Link>
      )}
    </>
  );
}
