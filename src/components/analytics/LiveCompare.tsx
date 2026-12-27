import { tr } from "@/lib/i18n/core";
import { useRef, useState, type ReactNode } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight, Calculator, ChevronUp } from "lucide-react";
import { TeamCrest } from "./Club";
import type { Fixture } from "@/lib/football";
import type { CompareCard } from "@/lib/analytics/compare-card";
import { day, fmt } from "@/lib/analytics/format";
import { matchSlug, roundLabel } from "@/lib/analytics/match-link";
import { matchCompare } from "@/lib/analytics/page.functions";

const box = "mt-3 rounded-xl border border-analytics-line bg-analytics-panel-strong p-3 sm:p-4";
const title = "font-sans text-sm font-extrabold sm:text-base";
const RESULT = { G: ["Ganó", "bg-analytics-win"], E: ["Empató", "bg-analytics-draw"], P: ["Perdió", "bg-analytics-loss"] } as const;

/** Live score with the comparison of both clubs already open. The score comes from the scoreboard; the figures, from before kick-off. */
export default function LiveCompare({
  fixture: f,
  state,
  pill,
  children,
  onClose,
}: {
  fixture: Fixture;
  state: "prox" | "live" | "fin";
  pill: ReactNode;
  /** Update time and source notes of the scoreboard. */
  children?: ReactNode;
  onClose: () => void;
}) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ["match-compare", f.fixture_id],
    queryFn: () => matchCompare({ data: f.fixture_id }),
    staleTime: 600_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
  const slug = matchSlug(f.home_team_name, f.away_team_name, f.fixture_id);
  const round = roundLabel(f.round);
  const id = `live-${f.fixture_id}`;
  return (
    <li className="py-3">
      <article data-live-compare={f.fixture_id} aria-labelledby={id} className="analytics-console relative min-w-0 overflow-hidden rounded-2xl p-3 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex min-w-0 items-center gap-2 text-xs font-bold">
            {f.league_logo && <img src={f.league_logo} alt="" width={28} height={28} className="size-7 shrink-0 rounded bg-white object-contain p-0.5" />}
            <span className="min-w-0 break-words">{f.league_name}{round && ` · ${round}`}</span>
          </p>
          {pill}
        </div>
        <h3 id={id} className="sr-only">{tr("{0} vs. {1}", [f.home_team_name, f.away_team_name])}</h3>
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-6">
          <Side name={f.home_team_name} logo={f.home_team_logo} place="Local" />
          <Score fixture={f} pending={state === "prox"} />
          <Side name={f.away_team_name} logo={f.away_team_logo} place="Visitante" />
        </div>
        <div className="mt-3 text-center text-[11px] text-analytics-muted">{children}</div>

        {isLoading && (
          <div className="mt-3 grid gap-3" aria-label={tr("Cargando comparador")}>
            {[0, 1, 2].map((i) => <div key={i} className="h-24 rounded-xl bg-analytics-panel-strong motion-safe:animate-pulse" />)}
          </div>
        )}
        {!isLoading && !data && (
          <p className={`${box} text-sm text-analytics-muted`}>
            {isError ? tr("No pudimos cargar el comparador. Inténtalo de nuevo en unos minutos.") : tr("Todavía no hay suficientes partidos de estos equipos para compararlos.")}
          </p>
        )}
        {data && <Figures card={data} state={state} />}

        <div className="mt-4 grid gap-2 sm:flex sm:flex-wrap">
          <Link to="/analytics/partido/$slug" params={{ slug }} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-analytics-signal px-5 text-sm font-bold text-white hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-gold">{tr("Ver análisis completo ")}<ArrowRight className="size-4" aria-hidden="true" />
          </Link>
          {data && (
            <Link to="/analytics/partido/$slug" params={{ slug }} hash="cuotas" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-analytics-gold px-5 text-sm font-bold text-analytics-gold hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-gold">
              <Calculator className="size-4" aria-hidden="true" />{tr(" Calculadora de cuotas")}</Link>
          )}
          <button type="button" onClick={onClose} aria-expanded="true" className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-full px-4 text-sm font-bold text-analytics-muted hover:text-white focus-visible:outline-2 focus-visible:outline-analytics-gold sm:ml-auto">
            <ChevronUp className="size-4" aria-hidden="true" />{tr(" Ocultar")}</button>
        </div>
      </article>
    </li>
  );
}

function Side({ name, logo, place }: { name: string; logo: string | null; place: string }) {
  const [failed, setFailed] = useState(false);
  const size = "size-14 sm:size-20";
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      {logo && !failed ? (
        <img data-side-crest src={logo} alt="" onError={() => setFailed(true)} className={`shrink-0 rounded-xl bg-white object-contain p-1.5 ${size}`} />
      ) : (
        <TeamCrest name={name} className={size} />
      )}
      <p className="max-w-full break-words font-display text-xl leading-none tracking-wide sm:text-3xl">{name}</p>
      <p className="text-[11px] text-analytics-muted sm:text-xs">{place}</p>
    </div>
  );
}

function Score({ fixture: f, pending }: { fixture: Fixture; pending: boolean }) {
  const score = pending ? "VS" : `${f.home_score ?? 0}–${f.away_score ?? 0}`;
  // Only a score that changes while the reader watches is celebrated.
  const start = useRef(score);
  const changed = useRef(false);
  if (score !== start.current) {
    changed.current = !pending && start.current !== "VS";
    start.current = score;
  }
  return (
    <p aria-live="polite" className="pt-2 font-display text-5xl leading-none text-analytics-gold tabular-nums sm:pt-4 sm:text-7xl">
      <span key={score} data-score className={`inline-block rounded-lg px-1 ${changed.current ? "analytics-score" : ""}`}>{score}</span>
    </p>
  );
}

function Figures({ card, state }: { card: CompareCard; state: "prox" | "live" | "fin" }) {
  const { estimate: e, sides, lines } = card;
  const [home, away] = sides;
  return (
    <div className="analytics-rise">
      {e && (
        <section className={box}>
          <h4 className={title}>{state === "prox" ? tr("Probabilidad estimada por nuestro modelo") : tr("Antes del partido, nuestro modelo daba")}</h4>
          <div aria-hidden="true" className="mt-3 flex h-3 gap-0.5">
            <span className="analytics-grow h-full rounded-l-full bg-analytics-signal" style={{ width: `${e.home}%` }} />
            <span className="analytics-grow h-full bg-analytics-draw" style={{ width: `${e.draw}%` }} />
            <span className="analytics-grow h-full rounded-r-full bg-analytics-gold" style={{ width: `${e.away}%` }} />
          </div>
          <dl className="mt-2 grid grid-cols-3 gap-2 text-center">
            {[[home.name, e.home], [tr("Empate"), e.draw], [away.name, e.away]].map(([name, value], i) => (
              <div key={i} className="flex min-w-0 flex-col-reverse justify-end">
                <dt className="break-words text-[11px] text-analytics-muted sm:text-xs">{name}</dt>
                <dd className="font-display text-3xl leading-tight tabular-nums sm:text-4xl">{value}%</dd>
              </div>
            ))}
          </dl>
          {state !== "prox" && <p className="mt-2 text-[11px] text-analytics-muted sm:text-xs">{tr("No cambia con los goles ni con el minuto: se calculó con partidos anteriores.")}</p>}
        </section>
      )}

      <section className={box}>
        <h4 className={title}>{tr("Forma reciente · más reciente primero")}</h4>
        <div className="mt-3 grid gap-4 md:grid-cols-2">
          {sides.map((s, i) => (
            <div key={i} className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-bold">
                <TeamCrest name={s.name} className="size-6" />
                <span className="min-w-0 break-words">{s.name} <span className="font-normal text-analytics-muted">{i ? tr("de visitante") : tr("en casa")}</span></span>
              </p>
              {s.games.length ? (
                <ol className="mt-2 grid grid-cols-5 gap-1.5">
                  {s.games.map((g, n) => (
                    <li key={g.id} title={tr("{0} {1} a {2} ante {3}, {4}", [tr(RESULT[g.result][0]), g.gf, g.ga, g.opponent, day(g.date)])} className="analytics-cell flex min-w-0 flex-col items-center gap-1 rounded-lg border border-analytics-line bg-analytics-panel px-0.5 py-2" style={{ animationDelay: `${n * 70}ms` }}>
                      <span className="sr-only">{tr("{0} {1} a {2} ante {3}, {4}", [tr(RESULT[g.result][0]), g.gf, g.ga, g.opponent, day(g.date)])}</span>
                      <span aria-hidden="true" className="contents">
                        <TeamCrest name={g.opponent} className="size-7" />
                        <span className="text-xs font-extrabold tabular-nums">{g.gf}–{g.ga}</span>
                        <span className={`flex h-5 w-7 items-center justify-center rounded text-[11px] font-extrabold text-analytics-result-ink ${RESULT[g.result][1]}`}>{tr(g.result)}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-2 text-xs text-analytics-muted">{tr("Sin partidos anteriores confirmados.")}</p>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className={box}>
        <h4 className={title}>{tr("Comparador")}</h4>
        <div className="mt-2 grid grid-cols-2 items-center gap-2 text-xs font-bold">
          {sides.map((s, i) => (
            <span key={i} className={`flex min-w-0 items-center gap-1.5 ${i ? "flex-row-reverse text-right" : ""}`}>
              <TeamCrest name={s.name} className="size-7" />
              <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${i ? "bg-analytics-gold" : "bg-analytics-signal"}`} />
              <span className="min-w-0 break-words">{s.name}</span>
            </span>
          ))}
        </div>
        <ul className="mt-2">
          {lines.map(({ label, values: [a, b], percent }) => {
            const total = a + b;
            const share = total > 0 ? (100 * a) / total : 50;
            const show = (n: number) => fmt(n) + (percent ? "%" : "");
            return (
              <li key={label} className="border-t border-analytics-line py-2">
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <span className="font-display text-2xl leading-none tabular-nums">{show(a)}</span>
                  <span className="text-center text-xs text-analytics-muted">{label}</span>
                  <span className="text-right font-display text-2xl leading-none tabular-nums">{show(b)}</span>
                </div>
                <div aria-hidden="true" className="mt-1.5 flex h-1.5 gap-0.5">
                  <span className="analytics-grow h-full rounded-l-full bg-analytics-signal" style={{ width: `${share}%` }} />
                  <span className="analytics-grow h-full flex-1 rounded-r-full bg-analytics-gold" />
                </div>
              </li>
            );
          })}
        </ul>
        <p className="mt-1 text-[11px] leading-relaxed text-analytics-muted sm:text-xs">{tr("Últimos {0} de {1} en casa y {2} de {3} de visitante, en {4}. Datos hasta {5}. Los porcentajes cuentan partidos ya jugados, no lo que pasará en este.", [home.sample, home.name, away.sample, away.name, card.league, day(card.last)])}</p>
      </section>
      <p className="mt-3 text-[11px] text-analytics-muted sm:text-xs">{tr("Son estimaciones y estadísticas, no una garantía ni una recomendación de apuesta. No conocen lesiones, alineaciones ni expulsiones. +18")}</p>
    </div>
  );
}
