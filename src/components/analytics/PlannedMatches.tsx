import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { LEAGUE_SLUGS } from "@/lib/analytics/leagues";
import type { Planned } from "@/lib/analytics/planned.server";
import { kickoffTime } from "@/lib/analytics/format";
import { ANALYTICS_LEAGUES } from "@/lib/analytics/football";
import { TeamCrest } from "./Club";

const short = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
/** Pairings of the season calendar: when the day is approximate, the card says so. */
export function PlannedMatches({ matches, onPick }: { matches: Planned[]; onPick?: (a: number, b: number) => void }) {
  const box = "flex min-h-16 w-full items-center gap-3 rounded-xl border border-analytics-line bg-analytics-panel-strong p-3 text-left text-sm font-bold hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal";
  const cup = matches.some((m) => m.kickoff);
  return (
    <>
    <ul className="mt-3 grid gap-2 sm:grid-cols-2" data-planned>
      {matches.map((m) => {
        const body: ReactNode = (
          <>
            <span className="flex shrink-0 -space-x-1.5"><TeamCrest name={m.home} className="size-8" /><TeamCrest name={m.away} className="size-8" /></span>
            <span className="min-w-0">{m.home} vs. {m.away}<span className="block text-xs font-normal text-analytics-muted">{ANALYTICS_LEAGUES.find((l) => l.id === m.league)?.name}{m.round ? `, jornada ${m.round}` : ""} · {m.kickoff ? kickoffTime(m.kickoff) : <>hacia el {short.format(new Date(m.date + "T12:00:00Z"))}, fecha por confirmar</>}</span></span>
          </>
        );
        return (
          <li key={m.id} className="min-w-0">
            {onPick ? <button type="button" onClick={() => onPick(m.homeId, m.awayId)} className={box}>{body}</button>
              : <Link to="/analytics/$liga" params={{ liga: LEAGUE_SLUGS[m.league]! }} search={{ teamA: m.homeId, teamB: m.awayId }} className={box}>{body}</Link>}
          </li>
        );
      })}
    </ul>
    {cup && <p className="mt-2 text-xs text-analytics-muted">Horas del centro de México. Calendario de la Champions: <a className="underline" href="https://en.wikipedia.org/wiki/2026%E2%80%9327_UEFA_Champions_League_league_phase" target="_blank" rel="noopener noreferrer">Wikipedia</a> (<a className="underline" href="https://creativecommons.org/licenses/by-sa/4.0/deed.es" target="_blank" rel="noopener noreferrer">CC BY-SA 4.0</a>).</p>}
    </>
  );
}
