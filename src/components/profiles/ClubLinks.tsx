import { tr } from "@/lib/i18n/core";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { TeamCrest } from "@/components/analytics/Club";
import { ClubStrip } from "./Discover";
import { clubPath } from "@/lib/profiles/clubs";

const chip = "inline-flex min-h-11 min-w-0 items-center gap-2 rounded-full border border-analytics-line bg-analytics-panel px-3 text-sm font-bold text-analytics-ink no-underline hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal";
export function ClubLinks({ names, className = "" }: { names: string[]; className?: string }) {
  const found = names.filter((n) => clubPath(n));
  if (!found.length) return null;
  return <p data-club-links className={`flex flex-wrap gap-2 ${className}`}>{found.map((n) => <a key={n} href={clubPath(n)!} className={chip}><TeamCrest name={n} className="size-6" />{tr("Perfil de {0}", [n])}</a>)}</p>;
}
/** From the statistics of a competition to its clubs. */
export function LeagueClubs({ league }: { league: number }) {
  return (
    <section data-league-clubs className="mt-5 min-w-0 rounded-2xl border border-analytics-line bg-analytics-panel p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-3xl font-normal tracking-wide">{tr("Clubes y futbolistas")}</h2>
        <Link to="/clubes" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-analytics-signal underline underline-offset-2">{tr("Ver todos ")}<ArrowRight className="size-4" aria-hidden="true" /></Link>
      </div>
      <ClubStrip league={league} />
    </section>
  );
}
