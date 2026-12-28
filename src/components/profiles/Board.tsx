import { dateFormat, tr } from "@/lib/i18n/core";
import { LEAGUE_PHASE } from "@/lib/analytics/football";
import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { GitCompareArrows, Shuffle } from "lucide-react";
import { TeamCrest } from "@/components/analytics/Club";
import { ShareButton } from "@/components/share/ShareButton";
import { fmt } from "@/lib/analytics/format";
import { leagueLogo } from "@/lib/football-leagues";
import type { Board } from "@/lib/profiles/profiles.server";
import { duelCard } from "@/lib/share-cards";
import { link, panel } from "./Parts";

type Result = "G" | "E" | "P";
const dayMonth = dateFormat({ day: "numeric", month: "short", timeZone: "America/Mexico_City" });
const shortDay = (iso: string) => dayMonth.format(new Date(iso)).replace(".", "");
const WORD = { G: "ganó", E: "empató", P: "perdió" };
const COLOUR = { G: "bg-analytics-win", E: "bg-analytics-draw", P: "bg-analytics-loss" };
export function Form({ last, large = false, className = "" }: { last: Result[]; large?: boolean; className?: string }) {
  return (
    <span role="img" aria-label={tr("Del más reciente al más antiguo: {0}", [last.map((r) => tr(WORD[r])).join(", ")])} className={`flex ${large ? "gap-2" : "gap-1"} ${className}`}>
      {last.map((r, i) => <span key={i} aria-hidden="true" className={`flex items-center justify-center font-extrabold ${large ? "size-9 rounded-lg text-sm" : "size-5 rounded text-[11px]"} text-analytics-result-ink ${COLOUR[r]}`}>{r}</span>)}
    </span>
  );
}

/** Two rivals face to face. The first one changes every day, and the reader can ask for another. */
export function DailyDuel({ duels }: { duels: Board["duels"] }) {
  const [at, setAt] = useState(0);
  const d = duels[at];
  if (!d) return null;
  const { a, b, league } = d;
  const rows = [[tr("Puntos por partido"), a.points, b.points, false], [tr("Goles a favor"), a.gf, b.gf, false], [tr("Goles en contra"), a.ga, b.ga, true]] as const;
  const side = (x: typeof a) => <Link to="/clubes/$slug" params={{ slug: x.slug }} className="min-w-0 font-display text-2xl leading-none tracking-wide focus-visible:outline-2 focus-visible:outline-analytics-gold sm:text-3xl"><TeamCrest name={x.name} className="mx-auto mb-2 size-16 transition-transform duration-300 hover:scale-110 motion-reduce:transition-none sm:size-20 lg:size-28" /><span className="break-words">{x.fan}</span></Link>;
  const cell = (v: number, best: boolean) => <dd className={`font-display text-2xl leading-none tabular-nums sm:text-3xl ${best ? "text-analytics-gold" : ""}`}>{fmt(v, 2)}{best && <span className="sr-only">{tr(" (mejor)")}</span>}</dd>;
  return (
    <section data-duel aria-labelledby="duel-title" className="analytics-console relative flex min-w-0 flex-col overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <h2 id="duel-title" className="font-display text-3xl font-normal leading-none tracking-wide">{tr("¿Quién llega mejor?")}</h2>
        {duels.length > 1 && <button type="button" onClick={() => setAt((at + 1) % duels.length)} className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-sm font-bold text-analytics-gold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-analytics-gold"><Shuffle className="size-4" aria-hidden="true" />{tr(" Otro duelo")}</button>}
      </div>
      <div key={at} aria-live="polite" className="mt-3 duration-500 animate-in fade-in motion-reduce:animate-none">
        <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-center">{side(a)}<span aria-hidden="true" className="font-display text-2xl text-analytics-gold">{tr("vs.")}</span>{side(b)}</div>
        <dl className="mt-3 divide-y divide-analytics-line border-y border-analytics-line">
          {rows.map(([name, x, y, low]) => <div key={name} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 py-1.5 text-center">{cell(x, x !== y && x > y !== low)}<dt className="w-32 text-xs text-analytics-muted sm:text-sm">{name}</dt>{cell(y, x !== y && y > x !== low)}</div>)}
        </dl>
        <p className="mt-2 text-xs text-analytics-muted">{tr("Promedios de sus últimos {0} partidos en {1}.", [a.sample === b.sample ? a.sample : `${a.sample} y ${b.sample}`, league.name])}</p>
      </div>
      <div className="mt-auto flex flex-wrap gap-2 pt-3">
        <Link to="/analytics/$liga" params={{ liga: league.slug }} search={{ teamA: a.teamId, teamB: b.teamId }} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-full bg-analytics-gold px-4 text-sm font-extrabold text-[#0E1217] focus-visible:outline-2 focus-visible:outline-white"><GitCompareArrows className="size-4" aria-hidden="true" />{tr(" Comparar a fondo")}</Link>
        <ShareButton key={at} card={() => duelCard(league.name, a, b)} text={tr("{0} vs. {1}: ¿quién llega mejor? Míralo en DelDeporte.", [a.fan, b.fan])} path={`/analytics/${league.slug}?teamA=${a.teamId}&teamB=${b.teamId}`} />
      </div>
    </section>
  );
}

/** One competition at a time. All of them stay in the page for search engines. */
export function ClubPicker({ groups, active, onPick }: { groups: Board["groups"]; active: string; onPick: (slug: string) => void }) {
  return (
    <section data-club-picker className={panel} aria-labelledby="picker-title">
      <h2 id="picker-title" className="font-display text-3xl font-normal tracking-wide sm:text-4xl">{tr("Elige tu club")}</h2>
      <div role="group" aria-label={tr("Competición")} className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-2 [scrollbar-width:thin] sm:mx-0 sm:flex-wrap sm:px-0">
        {groups.map((g) => (
          <button key={g.league.id} type="button" aria-pressed={g.league.slug === active} onClick={() => onPick(g.league.slug)}
            className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border py-1 pl-1.5 pr-4 text-sm font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal ${g.league.slug === active ? "border-analytics-signal bg-analytics-signal text-analytics-signal-ink" : "border-analytics-line bg-analytics-panel text-analytics-ink hover:border-analytics-signal"}`}>
            <span className="flex size-8 items-center justify-center overflow-hidden rounded-full bg-white"><img src={leagueLogo(g.league.id === 239 ? 242 : g.league.id)} alt="" className={`size-6 object-contain ${g.league.id === 262 ? "scale-125" : ""}`} /></span>{g.league.name}
          </button>
        ))}
      </div>
      {groups.map((g) => (
        <div key={g.league.id} hidden={g.league.slug !== active} data-league={g.league.slug}>
          <div className="mt-3 flex flex-wrap items-center justify-between gap-x-3">
            <h3 className="font-sans text-base font-extrabold">{LEAGUE_PHASE.has(g.league.id) ? tr("Más clubes de {0}", [g.league.name]) : tr("Clubes de {0}", [g.league.name])}</h3>
            <Link to="/analytics/$liga" params={{ liga: g.league.slug }} search={{}} className={`${link} inline-flex min-h-11 items-center text-sm`}>{tr("Estadísticas de {0}", [g.league.name])}</Link>
          </div>
          <ul className="mt-1 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {g.clubs.map((c) => (
              <li key={c.slug} className="min-w-0">
                <Link to="/clubes/$slug" params={{ slug: c.slug }} data-club-card className="group flex h-full min-w-0 items-center gap-3 rounded-xl border border-analytics-line bg-background p-3 transition-colors hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal">
                  <TeamCrest name={c.name} className="size-16 transition-transform duration-300 group-hover:scale-110 motion-reduce:transition-none sm:size-20" />
                  <span className="min-w-0 flex-1">
                    <strong className="block break-words font-display text-2xl font-normal leading-none tracking-wide">{c.fan}</strong>
                    {c.form && <Form last={c.form} className="mt-2" />}
                    <span className="mt-1.5 block break-words text-xs text-analytics-muted">{c.upcoming ? <>{tr("Próximo: {0} ", [c.upcoming.home ? "vs." : tr("en casa de")])}<strong className="text-analytics-ink">{c.upcoming.rival}</strong>, {c.upcoming.sure ? shortDay(c.upcoming.at) : tr("hacia el {0}", [shortDay(c.upcoming.at)])}</> : [c.city, c.players > 0 && tr("{0} jugadores", [c.players])].filter(Boolean).join(" · ")}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <p className="mt-3 text-xs text-analytics-muted">{tr("Últimos cinco partidos de liga, el más reciente primero: G ganó, E empató, P perdió. Las fechas con «hacia el» están por confirmar.")}</p>
    </section>
  );
}

export function BestForm({ best }: { best: Board["best"] }) {
  if (best.length < 3) return null;
  return (
    <section data-best-form className="analytics-console relative mt-5 min-w-0 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-6" aria-labelledby="best-title">
      <h2 id="best-title" className="font-display text-3xl font-normal leading-none tracking-wide sm:text-4xl">{tr("Los que mejor llegan")}</h2>
      <p className="mt-2 text-sm text-analytics-muted">{tr("Puntos en sus últimos cinco partidos de liga, entre los clubes con perfil.")}</p>
      <ol className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {best.map((c, i) => (
          <li key={c.slug} className="min-w-0">
            <Link to="/clubes/$slug" params={{ slug: c.slug }} className="flex h-full min-w-0 items-center gap-3 rounded-xl border border-analytics-line bg-analytics-panel-strong p-3 transition-colors hover:border-analytics-gold focus-visible:outline-2 focus-visible:outline-analytics-gold">
              <span aria-hidden="true" className="w-5 shrink-0 text-center font-display text-3xl leading-none text-analytics-muted">{i + 1}</span>
              <TeamCrest name={c.name} className="size-12" />
              <span className="min-w-0 flex-1"><strong className="block break-words text-sm leading-tight">{c.fan}</strong><span className="text-xs text-analytics-muted">{c.league}</span><Form last={c.last} className="mt-1" /></span>
              <span className="shrink-0 text-right"><strong className="block font-display text-3xl font-normal leading-none text-analytics-gold tabular-nums">{c.points}</strong><span className="text-[11px] text-analytics-muted">{tr("de 15")}</span></span>
            </Link>
          </li>
        ))}
      </ol>
    </section>
  );
}
