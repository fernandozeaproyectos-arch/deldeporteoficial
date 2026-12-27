import { tr } from "@/lib/i18n/core";
import type { ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { ANALYTICS_LEAGUES, type Analysis } from "@/lib/analytics/football";
import { leagueLogo } from "@/lib/football-leagues";
import { LEAGUE_SLUGS } from "@/lib/analytics/leagues";
import type { TitleRace } from "@/lib/analytics/page.functions";
import { day, fmt } from "@/lib/analytics/format";
import { TeamCrest } from "./Club";
import { chance } from "@/lib/analytics/format";

/** The page's own figures as plain sentences: quick to read, easy to quote with its date. */
export function LeagueSummary({ data, label }: { data: Analysis; label: ReactNode }) {
  const b = data.baseline;
  const form = data.radar.find((m) => m.id === "form");
  const leader = form?.entries[0];
  const best = data.outlook && [...data.outlook.rows].sort((x, y) => y.title - x.title)[0];
  const over = b?.lines.find((l) => l.line === 2.5)?.rate;
  if (!b?.matches) return null;
  return (
    <section
      className="mt-5 min-w-0 rounded-2xl border border-analytics-line bg-analytics-panel p-4 sm:p-6"
      aria-labelledby="league-summary-title"
    >
      {label}
      <h2 id="league-summary-title" className="font-display text-3xl font-normal tracking-wide sm:text-4xl">{tr("{0} en cifras", [data.league.name])}</h2>
      <div className="mt-3 max-w-3xl space-y-2 text-sm leading-relaxed sm:text-base">
        <p>{tr("Con estos filtros, el análisis de {0} reúne {1} partidos, con un promedio de {2} goles. El último marcador es del {3}.", [data.league.name, b.matches, fmt(b.goalsAvg, 2), day(data.coverage.last)])}</p>
        <p>{tr("El local ganó el {0}% de los partidos, el visitante el {1}% y hubo empate en el {2}%. Se marcaron más de 2.5 goles en el {3}% y anotaron ambos equipos en el {4}%.", [fmt(b.homeWinRate), fmt(b.awayWinRate), fmt(b.drawRate), fmt(over ?? null), fmt(b.bothScoredRate)])}</p>
        {leader && (
          <p>{tr("{0} {1} el mejor promedio de los últimos {2} partidos: {3} puntos por encuentro.", [leader.team.name, form!.leaders > 1 ? "comparte" : "tiene", leader.sample, fmt(leader.value, 2)])}</p>
        )}
        {data.power[0] && (
          <p>{tr("{0} encabeza el Power Ranking DelDeporte con {1} puntos de 100, una estimación propia que ajusta los resultados según el rival.", [data.power[0].name, fmt(data.power[0].power)])}</p>
        )}
        {best && (
          <p>{tr("Nuestro modelo estima en {0} la probabilidad de título de {1}, con marcadores hasta el {2}. Es una estimación, no una garantía.", [chance(best.title), best.name, day(data.outlook!.asOf + "T12:00:00Z")])}</p>
        )}
      </div>
    </section>
  );
}

/** Hub only: who the season model favours in each competition, linked to its page. */
export function TitleRaces({ races }: { races: TitleRace }) {
  return (
    <section
      className="analytics-console mt-5 min-w-0 rounded-2xl border border-analytics-line p-4 sm:p-6"
      aria-labelledby="title-races-title"
    >
      <h2 id="title-races-title" className="font-display text-3xl font-normal tracking-wide sm:text-4xl">{tr("Quién va por el título en cada liga")}</h2>
      <p className="mt-1 text-sm text-analytics-muted">{tr("Probabilidad estimada por nuestro modelo, no una garantía.")}</p>
      <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {races.map((r) => {
          const league = ANALYTICS_LEAGUES.find((l) => l.id === r.league)!;
          return (
            <li key={r.league} className="min-w-0">
              <Link
                to="/analytics/$liga"
                params={{ liga: LEAGUE_SLUGS[r.league] }}
                className="flex min-w-0 items-center gap-3 rounded-xl border border-analytics-line bg-analytics-panel-strong p-3 transition-colors hover:border-analytics-gold focus-visible:outline-2 focus-visible:outline-analytics-gold"
              >
                <TeamCrest name={r.team} className="size-10" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-xs text-analytics-muted">
                    <img src={leagueLogo(r.league)} alt="" loading="lazy" className="size-4 rounded-sm bg-white object-contain" />
                    {league.name}
                  </span>
                  <strong className="block break-words text-sm">{r.team}</strong>
                </span>
                <strong className="shrink-0 font-display text-3xl font-normal leading-none tabular-nums">{chance(r.title)}</strong>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
