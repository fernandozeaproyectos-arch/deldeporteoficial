import { tr, locale, lang } from "@/lib/i18n/core";
import { Link } from "@tanstack/react-router";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { ChartNoAxesColumn } from "lucide-react";
import { TeamCrest } from "@/components/analytics/Club";
import { LEAGUE_SLUGS } from "@/lib/analytics/leagues";
import { storyFacts } from "@/lib/story-facts.functions";
import { BASE_TZ, decimal, zoneTimes, type ClubFacts, type Result } from "@/lib/story-facts";
import type { FootballRegion } from "@/lib/football-region";

type Story = { title: string; excerpt?: string | null };

export const storyFactsQuery = (article: Story, region: FootballRegion | null) =>
  queryOptions({
    queryKey: ["story-facts", article.title, region],
    queryFn: () => storyFacts({ data: { title: article.title, excerpt: article.excerpt ?? null, region } }),
    staleTime: 30 * 60_000,
    retry: false,
  });

const DOT: Record<Result, string> = { G: "bg-[#098926]", E: "bg-[#9AA3AE]", P: "bg-[#D23B3B]" };
const RESULT: Record<Result, string> = { G: "Victoria", E: "Empate", P: "Derrota" };

/** Frases con los datos: van como texto para que se lean y se indexen, no sólo como números sueltos. */
function sentences(c: ClubFacts, league: string) {
  const out: string[] = [];
  if (c.winStreak >= 2) out.push(tr("{0} llega con {1} victorias seguidas.", [c.name, c.winStreak]));
  else if (c.unbeatenStreak >= 3) out.push(tr("{0} suma {1} partidos sin perder.", [c.name, c.unbeatenStreak]));
  if (c.gfAvg !== null && c.gaAvg !== null)
    out.push(tr("Promedia {0} goles a favor y {1} en contra por partido en sus últimos {2} duelos de {3}.", [decimal(c.gfAvg, lang()), decimal(c.gaAvg, lang()), c.sample, league]));
  if (c.power) out.push(tr("Es {0}.º de {1} en el Power DelDeporte de {2}.", [c.power.rank, c.power.total, league]));
  return out;
}

function Club({ c, league }: { c: ClubFacts; league: string }) {
  const day = c.next
    ? new Intl.DateTimeFormat(locale(), { weekday: "long", day: "numeric", month: "long", timeZone: BASE_TZ }).format(new Date(c.next.kickoff))
    : "";
  return (
    <li className="min-w-0 rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-3">
        <TeamCrest name={c.name} className="size-10" />
        <h3 className="min-w-0 break-words font-display text-xl leading-tight">{c.name}</h3>
        {c.form.length > 0 && (
          <span className="ml-auto flex shrink-0 items-center gap-1" aria-label={tr("Últimos resultados")}>
            {c.form.map((r, i) => (
              <span key={i} title={tr(RESULT[r])} className={`size-3 rounded-full ${DOT[r]}`}>
                <span className="sr-only">{tr(RESULT[r])}</span>
              </span>
            ))}
          </span>
        )}
      </div>
      <p className="mt-3 text-[15px] leading-relaxed text-foreground/90">{sentences(c, league).join(" ")}</p>
      {c.next && (
        <div className="mt-3 rounded-lg bg-secondary/70 p-3">
          <p className="text-sm">
            <strong>{tr("Próximo partido")}:</strong>{" "}
            {c.next.home ? `${c.name} vs ${c.next.opponent}` : `${c.next.opponent} vs ${c.name}`} · <span className="first-letter:uppercase">{day}</span>
          </p>
          <ul className="mt-2 grid grid-cols-5 gap-1 text-center">
            {zoneTimes(c.next.kickoff).map((z) => (
              <li key={z.label} className="min-w-0 rounded bg-background px-1 py-1.5" title={z.city}>
                <span className="block text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{z.label}</span>
                <span className="block text-xs font-semibold tabular-nums">{z.time}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </li>
  );
}

/** Bloque propio de una nota de fútbol: sólo aparece cuando los clubes se reconocen sin duda y hay datos. */
export function StoryFacts({ article, region }: { article: Story; region: FootballRegion | null }) {
  const { data } = useQuery(storyFactsQuery(article, region));
  if (!data) return null;
  const slug = LEAGUE_SLUGS[data.league];
  const [a, b] = data.clubs;
  return (
    <section data-story-facts aria-labelledby="story-facts" className="my-8">
      <h2 id="story-facts" className="flex items-center gap-2 font-display text-2xl tracking-wide">
        <ChartNoAxesColumn className="size-5 text-primary" aria-hidden="true" />
        {tr("Los datos de DelDeporte")}
      </h2>
      <ul className={`mt-3 grid gap-3 ${data.clubs.length > 1 ? "sm:grid-cols-2" : ""}`}>
        {data.clubs.map((c) => <Club key={c.id} c={c} league={data.leagueName} />)}
      </ul>
      <p className="mt-2 text-xs text-muted-foreground">
        {tr("Cálculos propios de DelDeporte Analytics con los resultados oficiales de {0}.", [data.leagueName])}{" "}
        {slug && (
          <Link to="/analytics/$liga" params={{ liga: slug }} search={a ? { teamA: a.id, teamB: b?.id } : {}} className="font-semibold text-primary underline underline-offset-2">
            {tr("Ver todos los datos")}
          </Link>
        )}
      </p>
    </section>
  );
}
