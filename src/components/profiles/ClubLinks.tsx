import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { TeamCrest } from "@/components/analytics/Club";
import { newsLink } from "@/lib/analytics/news-link";
import type { FootballRegion } from "@/lib/football-region";
import { CLUBS, clubPath } from "@/lib/profiles/clubs";

const chip = "inline-flex min-h-11 min-w-0 items-center gap-2 rounded-full border border-analytics-line bg-analytics-panel px-3 text-sm font-bold text-analytics-ink no-underline hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal";
export function ClubLinks({ names, className = "" }: { names: string[]; className?: string }) {
  const found = names.filter((n) => clubPath(n));
  if (!found.length) return null;
  return <p data-club-links className={`flex flex-wrap gap-2 ${className}`}>{found.map((n) => <a key={n} href={clubPath(n)!} className={chip}><TeamCrest name={n} className="size-6" />Perfil de {n}</a>)}</p>;
}
/** Only the clubs that the verified news rule already recognises. */
export function NewsClubs({ article, region }: { article: { title: string; excerpt?: string | null }; region: FootballRegion | null }) {
  return <ClubLinks names={newsLink(article, region)?.clubs.map((c) => c.name) ?? []} className="-mt-4 mb-8" />;
}
/** From the statistics of a competition to its clubs. */
export function LeagueClubs({ league }: { league: number }) {
  const clubs = CLUBS.filter((c) => c.league === league);
  const list = clubs.length ? clubs : CLUBS.filter((c) => ["real-madrid", "barcelona", "america", "chivas", "manchester-city", "inter-miami"].includes(c.slug));
  return (
    <section data-league-clubs className="mt-5 min-w-0 rounded-2xl border border-analytics-line bg-analytics-panel p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-display text-3xl font-normal tracking-wide">Clubes y futbolistas</h2>
        <Link to="/clubes" className="inline-flex min-h-11 items-center gap-2 text-sm font-bold text-analytics-signal underline underline-offset-2">Ver todos <ArrowRight className="size-4" aria-hidden="true" /></Link>
      </div>
      <ul className="mt-2 flex flex-wrap gap-2">{list.map((c) => <li key={c.slug}><Link to="/clubes/$slug" params={{ slug: c.slug }} className={chip}><TeamCrest name={c.name} className="size-6" />{c.name}</Link></li>)}</ul>
    </section>
  );
}
