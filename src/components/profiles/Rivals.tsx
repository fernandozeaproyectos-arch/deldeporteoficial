import { tr } from "@/lib/i18n/core";
import { Link } from "@tanstack/react-router";
import { ArrowRight, GitCompareArrows } from "lucide-react";
import { TeamCrest } from "@/components/analytics/Club";
import { fmt } from "@/lib/analytics/format";
import type { ClubProfile } from "@/lib/profiles/profiles.server";
import { heading, panel } from "./Parts";

/** The next step after a club: its natural rival, and the comparison already set up. */
export function Rivals({ d }: { d: ClubProfile }) {
  const s = d.stats, [first, ...rest] = s?.rivals ?? [];
  if (!s || !first) return null;
  const rows = [
    [tr("Puntos por partido"), s.recent.points, first.points],
    [tr("Goles a favor"), s.recent.gf, first.gf],
    [tr("Goles en contra"), s.recent.ga, first.ga],
  ] as const;
  const compare = (id: number) => ({ to: "/analytics/$liga" as const, params: { liga: d.league.slug }, search: { teamA: s.teamId, teamB: id } });
  return (
    <>
      <section data-rival className="analytics-console relative mt-5 min-w-0 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-7">
        <h2 className="text-center font-display text-3xl font-normal leading-none tracking-wide sm:text-5xl">{tr("¿Quién llega mejor?")}</h2>
        <p className="mt-2 text-center text-sm text-analytics-muted">{tr("Promedios de sus últimos {0} partidos en {1}", [s.recent.sample === first.sample ? s.recent.sample : "10", d.league.name])}</p>
        <div className="mx-auto mt-5 grid max-w-2xl grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3 text-center">
          <p className="min-w-0 font-bold"><TeamCrest name={d.name} className="mx-auto mb-2 size-16 sm:size-20" /><span className="break-words">{d.name}</span></p>
          <span className="font-display text-3xl text-analytics-gold">{tr("vs.")}</span>
          <Link to="/clubes/$slug" params={{ slug: first.slug }} className="min-w-0 font-bold underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-analytics-gold"><TeamCrest name={first.name} className="mx-auto mb-2 size-16 sm:size-20" /><span className="break-words">{first.name}</span></Link>
        </div>
        <dl className="mx-auto mt-4 max-w-2xl divide-y divide-analytics-line border-y border-analytics-line">
          {rows.map(([name, a, b]) => {
            const low = name === "Goles en contra", win = a === b || a === null || b === null ? 0 : (a > b) !== low ? 1 : 2;
            const cell = (v: number | null, on: boolean) => <dd className={`font-display text-3xl tabular-nums ${on ? "text-analytics-gold" : ""}`}>{fmt(v, 2)}{on && <span className="sr-only">{tr(" (mejor)")}</span>}</dd>;
            return <div key={name} className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 py-2 text-center">{cell(a, win === 1)}<dt className="w-32 text-xs text-analytics-muted sm:text-sm">{name}</dt>{cell(b, win === 2)}</div>;
          })}
        </dl>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link {...compare(first.teamId)} data-compare className="inline-flex min-h-11 items-center gap-2 rounded-full bg-analytics-gold px-5 text-sm font-extrabold text-[#0E1217] focus-visible:outline-2 focus-visible:outline-white"><GitCompareArrows className="size-4" aria-hidden="true" />{tr(" Comparación completa")}</Link>
          <Link to="/clubes/$slug" params={{ slug: first.slug }} className="inline-flex min-h-11 items-center gap-2 rounded-full border border-analytics-gold px-5 text-sm font-bold text-analytics-gold focus-visible:outline-2 focus-visible:outline-white">{tr("Ver {0} ", [first.name])}<ArrowRight className="size-4" aria-hidden="true" /></Link>
        </div>
      </section>
      {rest.length > 0 && (
        <section className={panel} data-more-clubs>
          <h2 className={heading}>{tr("Compara a {0} con otro rival", [d.name])}</h2>
          <ul className="mt-4 grid gap-2 sm:grid-cols-3">
            {rest.map((r) => (
              <li key={r.slug} className="flex min-w-0 items-center gap-3 rounded-xl border border-analytics-line bg-analytics-panel-strong p-3">
                <TeamCrest name={r.name} className="size-12" />
                <div className="min-w-0 text-sm">
                  <strong className="block break-words">{r.name}</strong>
                  <span className="flex flex-wrap gap-x-4">
                    <Link {...compare(r.teamId)} className="inline-flex min-h-9 items-center font-semibold text-analytics-signal underline underline-offset-2">{tr("Comparar")}</Link>
                    <Link to="/clubes/$slug" params={{ slug: r.slug }} className="inline-flex min-h-9 items-center font-semibold text-analytics-signal underline underline-offset-2">{tr("Ver club")}</Link>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
