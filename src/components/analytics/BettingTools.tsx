import { useState } from "react";
import { LEAGUE_SLUGS } from "@/lib/analytics/leagues";
import { Calculator } from "lucide-react";
import { ShareButton } from "@/components/share/ShareButton";
import { comparisonCard } from "@/lib/share-cards";
import type { Analysis } from "@/lib/analytics/football";
import type { Market, MarketGroup } from "@/lib/analytics/markets";
import { fmt, heat } from "@/lib/analytics/format";
import { Club, TeamCrest } from "./Club";
import { impliedProbability } from "@/lib/analytics/odds";

const field =
  "mt-1.5 w-full min-w-0 rounded-xl border border-analytics-line bg-analytics-panel-strong px-3 py-3 text-base font-semibold text-analytics-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-gold sm:text-sm";
const GROUPS: MarketGroup[] = ["Goles", "Resultado", "Equipo", "Descanso"];
const pct = (value: number | null) => (value === null ? "—" : `${fmt(value)}%`);
type Sides = { data: Analysis; nameA: string; nameB: string };

export function MarketTable({ data, nameA, nameB }: Sides) {
  const [group, setGroup] = useState<MarketGroup>("Goles");
  if (!data.markets?.length || !data.a?.summary.sample || !data.b?.summary.sample) return null;
  const rows = data.markets.filter((m) => m.group === group);
  const sample = Math.min(data.a.summary.sample, data.b.summary.sample);
  return (
    <section className="mt-6" aria-labelledby="lines-title">
      <h3 id="lines-title" className="font-display text-2xl font-normal tracking-wide">
        Mercados
      </h3>
      <p className="text-xs text-analytics-muted">
        En cuántos partidos ya jugados se cumplió cada mercado, comparado con el promedio de la
        competición.
      </p>
      <div
        className="mt-3 grid grid-cols-4 gap-1 rounded-xl border border-analytics-line p-1"
        role="group"
        aria-label="Tipo de mercado"
      >
        {GROUPS.map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={group === g}
            onClick={() => setGroup(g)}
            className={`min-h-10 rounded-lg px-1 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-analytics-gold sm:text-sm ${group === g ? "bg-analytics-signal text-analytics-signal-ink" : "text-analytics-muted hover:bg-analytics-panel-strong"}`}
          >
            {g}
          </button>
        ))}
      </div>
      <table className="mt-3 w-full table-fixed border-separate border-spacing-1 text-center text-xs tabular-nums sm:text-sm">
        <thead>
          <tr className="align-bottom">
            <th scope="col" className="w-[29%] text-left font-semibold text-analytics-muted">
              Mercado
            </th>
            {[nameA, nameB].map((name, i) => (
              <th
                key={i}
                scope="col"
                className={`break-words border-b-4 px-1 pb-1 font-bold ${i ? "border-analytics-gold" : "border-analytics-signal"}`}
              >
                <TeamCrest name={name} className="mx-auto mb-1 size-8" />
                {name}
              </th>
            ))}
            <th scope="col" className="w-[19%] border-b-4 border-analytics-line pb-1 font-bold">
              Liga
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.id}>
              <th scope="row" className="py-2 text-left font-semibold">
                {m.label}
              </th>
              {[m.a, m.b].map((t, i) => (
                <td key={i} className="analytics-cell rounded-md py-2" style={heat(t.rate ?? 0)}>
                  <strong>{pct(t.rate)}</strong>{" "}
                  <span className="block text-[11px] sm:inline">
                    {t.of ? `${t.hits} de ${t.of}` : "sin dato"}
                  </span>
                </td>
              ))}
              <td className="rounded-md bg-analytics-panel-strong py-2 font-semibold">
                {m.leagueA === m.leagueB ? (
                  pct(m.leagueA)
                ) : (
                  <>
                    A {pct(m.leagueA)}
                    <span className="block">B {pct(m.leagueB)}</span>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-analytics-muted">
        {group === "Descanso" && "Solo cuentan partidos con marcador al descanso confirmado. "}
        Con {sample} partidos, uno solo mueve {fmt(100 / sample)} puntos porcentuales. Son conteos
        del pasado, no la probabilidad de que vuelva a ocurrir.
      </p>
    </section>
  );
}

export function OddsCalculator({ data, nameA, nameB }: Sides) {
  const [id, setId] = useState("over25");
  const [odds, setOdds] = useState("");
  const market: Market | undefined = data.markets?.find((m) => m.id === id) ?? data.markets?.[0];
  if (!market || !data.a?.summary.sample || !data.b?.summary.sample) return null;
  const implied = impliedProbability(odds);
  const league = market.leagueA === market.leagueB;
  const bars: [string, number | null, string, string][] = [
    [
      "Implícita en la cuota",
      implied === null ? null : implied * 100,
      "bg-white",
      "incluye el margen de la casa",
    ],
    [nameA, market.a.rate, "bg-analytics-signal", `${market.a.hits} de ${market.a.of} partidos`],
    [nameB, market.b.rate, "bg-analytics-gold", `${market.b.hits} de ${market.b.of} partidos`],
    ...(league
      ? ([["Promedio de la liga", market.leagueA, "bg-analytics-draw", "partidos analizados"]] as [
          string,
          number | null,
          string,
          string,
        ][])
      : ([
          ["Liga, condición de A", market.leagueA, "bg-analytics-draw", "partidos analizados"],
          ["Liga, condición de B", market.leagueB, "bg-analytics-draw", "partidos analizados"],
        ] as [string, number | null, string, string][])),
  ];
  return (
    <section
      className="analytics-console relative mt-6 min-w-0 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-6"
      aria-labelledby="odds-title"
    >
      <div>
        <h3
          id="odds-title"
          className="flex items-center gap-2 font-display text-3xl font-normal tracking-wide"
        >
          <Calculator className="size-6 text-analytics-gold" aria-hidden="true" /> Calculadora de
          cuotas
        </h3>
        <p className="mt-1 max-w-3xl text-sm text-analytics-muted">
          Escribe la cuota de tu casa y mira qué probabilidad lleva implícita junto a lo que ocurrió
          en los partidos analizados.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-analytics-muted">
            Mercado
            <select className={field} value={market.id} onChange={(e) => setId(e.target.value)}>
              {GROUPS.map((g) => (
                <optgroup key={g} label={g}>
                  {data.markets
                    .filter((m) => m.group === g)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-analytics-muted">
            Tu cuota (decimal o americana)
            <input
              className={field + " placeholder:text-analytics-muted"}
              value={odds}
              onChange={(e) => setOdds(e.target.value)}
              placeholder="1.85, +150 o -118"
              autoComplete="off"
              maxLength={9}
              aria-describedby="odds-help"
            />
          </label>
        </div>
        <p id="odds-help" aria-live="polite" className="mt-2 min-h-4 text-xs text-analytics-gold">
          {odds.trim() && implied === null
            ? "Cuota no válida. En formato americano escribe el signo: +150 o -118."
            : ""}
        </p>
        <dl className="mt-2 space-y-3">
          {bars.map(([label, value, color, note]) => (
            <div key={label}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <dt className="min-w-0 break-words font-semibold">
                  {label === nameA || label === nameB ? <Club name={label} /> : label}{" "}
                  <span className="font-normal text-xs text-analytics-muted">· {note}</span>
                </dt>
                <dd className="shrink-0 font-display text-2xl leading-none tabular-nums">
                  {pct(value)}
                </dd>
              </div>
              <div
                aria-hidden="true"
                className="mt-1 h-2 overflow-hidden rounded-full bg-analytics-line"
              >
                <span
                  className={`block h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none ${color}`}
                  style={{ width: `${value ?? 0}%` }}
                />
              </div>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs leading-relaxed text-analytics-muted">
          Las cifras de los equipos son frecuencias pasadas, no su probabilidad real en el próximo
          partido: que superen a la implícita no significa que la apuesta convenga. No guardamos tu
          cuota. +18, juega con responsabilidad.
        </p>
      </div>
    </section>
  );
}

export function ShareComparison(props: Sides) {
  const { data, nameA, nameB } = props;
  if (!data.markets?.length || !data.a?.summary.sample || !data.b?.summary.sample) return null;
  const path = () => {
    const q = new URLSearchParams({ window: String(data.filters.window), venue: data.filters.venue, teamA: String(data.a!.team.id), teamB: String(data.b!.team.id) });
    if (data.filters.season) q.set("season", String(data.filters.season));
    return `/analytics/${LEAGUE_SLUGS[data.league.id]}?${q}`;
  };
  return <ShareButton tone="gold" className="mt-6 w-full sm:w-auto" label="Compartir comparación" card={() => comparisonCard(data, nameA, nameB)} text={`${nameA} vs. ${nameB}: ¿quién llega mejor? Compáralos en DelDeporte.`} path={path} />;
}
