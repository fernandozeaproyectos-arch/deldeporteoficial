import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { LEAGUE_SLUGS } from "@/lib/analytics/leagues";
import type { Planned } from "@/lib/analytics/planned.server";
import { TeamCrest } from "./Club";

const short = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "short", timeZone: "UTC" });
/** Pairings of the season calendar: the day is approximate and it says so on every card. */
export function PlannedMatches({ matches, onPick }: { matches: Planned[]; onPick?: (a: number, b: number) => void }) {
  const box = "flex min-h-16 w-full items-center gap-3 rounded-xl border border-analytics-line bg-analytics-panel-strong p-3 text-left text-sm font-bold hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal";
  return (
    <ul className="mt-3 grid gap-2 sm:grid-cols-2" data-planned>
      {matches.map((m) => {
        const body: ReactNode = (
          <>
            <span className="flex shrink-0 -space-x-1.5"><TeamCrest name={m.home} className="size-8" /><TeamCrest name={m.away} className="size-8" /></span>
            <span className="min-w-0">{m.home} vs. {m.away}<span className="block text-xs font-normal text-analytics-muted">{m.round ? `Jornada ${m.round} · ` : ""}hacia el {short.format(new Date(m.date + "T12:00:00Z"))}, fecha por confirmar</span></span>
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
  );
}
