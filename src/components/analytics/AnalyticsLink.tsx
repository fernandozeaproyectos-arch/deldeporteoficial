import { tr } from "@/lib/i18n/core";
import { Link } from "@tanstack/react-router";
import { ArrowRight, ChartNoAxesColumn } from "lucide-react";
import { LEAGUE_SLUGS } from "@/lib/analytics/leagues";
import { ANALYTICS_LEAGUES } from "@/lib/analytics/football";
import { newsLink } from "@/lib/analytics/news-link";
import type { FootballRegion } from "@/lib/football-region";
import { leagueLogo } from "@/lib/football-leagues";
import { TeamCrest } from "./Club";

const card =
  "analytics-console group relative flex min-w-0 flex-wrap items-center gap-x-4 gap-y-3 overflow-hidden rounded-2xl border border-analytics-line p-4 text-left no-underline transition-colors hover:border-analytics-gold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-gold sm:p-5";
const nameOf = (league: number) => ANALYTICS_LEAGUES.find((l) => l.id === league)!.name;

function Body({ images, title, text, action }: { images: React.ReactNode; title: string; text: string; action: string }) {
  return (
    <>
      <span className="flex shrink-0 -space-x-2">{images}</span>
      <span className="min-w-0 flex-1 basis-40">
        <span className="flex items-center gap-1.5 text-[11px] font-bold text-analytics-gold">
          <ChartNoAxesColumn className="size-3.5" aria-hidden="true" />{tr(" DelDeporte Analytics")}</span>
        <strong className="mt-1 block break-words font-display text-2xl font-normal leading-none tracking-wide sm:text-3xl">{title}</strong>
        <span className="mt-1.5 block text-sm leading-snug text-analytics-muted">{text}</span>
      </span>
      <span className="inline-flex min-h-11 items-center gap-2 rounded-full bg-analytics-gold px-4 text-sm font-extrabold text-[#0E1217]">
        {action} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1 motion-reduce:transition-none" aria-hidden="true" />
      </span>
    </>
  );
}

/** From a football story to the clubs it names. Nothing is shown when the match is not clear. */
export function NewsAnalytics({ article, region }: { article: { title: string; excerpt?: string | null }; region: FootballRegion | null }) {
  const found = newsLink(article, region);
  if (!found) return null;
  const [a, b] = found.clubs;
  const league = nameOf(found.league);
  const crest = "size-12 border-2 border-white";
  return (
    <Link
      to="/analytics/$liga"
      params={{ liga: LEAGUE_SLUGS[found.league] }}
      search={a ? { teamA: a.id, teamB: b?.id } : {}}
      data-news-analytics
      className={`${card} my-8`}
    >
      <Body
        images={
          a ? (
            found.clubs.map((c) => <TeamCrest key={c.id} name={c.name} className={crest} />)
          ) : (
            <img src={leagueLogo(found.league === 239 ? 242 : found.league)} alt="" className={`${crest} rounded-md bg-white object-contain p-0.5`} />
          )
        }
        title={b ? tr("{0} y {1}, frente a frente", [a.name, b.name]) : a ? tr("{0} en números", [a.name]) : tr("{0} en números", [league])}
        text={
          a
            ? tr("Fuerza, forma, goles y rachas en {0}.", [league])
            : tr("Ranking de fuerza, goles y rachas de todos los equipos.")
        }
        action={b ? tr("Comparar") : tr("Ver estadísticas")}
      />
    </Link>
  );
}

/** From a league table to its statistics. */
export function LeagueAnalytics({ league }: { league: number }) {
  if (!LEAGUE_SLUGS[league]) return null;
  return (
    <Link to="/analytics/$liga" params={{ liga: LEAGUE_SLUGS[league] }} search={{}} data-league-analytics className={`${card} mt-4`}>
      <Body
        images={<img src={leagueLogo(league === 239 ? 242 : league)} alt="" className="size-12 rounded-md bg-white object-contain p-1" />}
        title={tr("¿Quién es el más fuerte de {0}?", [nameOf(league)])}
        text="La tabla cuenta puntos. El Power Ranking también mide contra quién se consiguieron."
        action="Ver Power Ranking"
      />
    </Link>
  );
}
