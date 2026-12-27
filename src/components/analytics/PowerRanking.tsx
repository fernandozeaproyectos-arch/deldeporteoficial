import { useState, type ReactNode } from "react";
import type { Analysis } from "@/lib/analytics/football";
import { FORM, TREND_DAYS } from "@/lib/analytics/power";
import { day } from "@/lib/analytics/format";
import { Club, TeamCrest } from "./Club";
import { ShareButton } from "@/components/share/ShareButton";
import { powerCard } from "@/lib/share-cards";
import { LEAGUE_SLUGS } from "@/lib/analytics/leagues";
import { StrengthMap } from "./StrengthMap";

const box = "mt-5 min-w-0 rounded-2xl border border-analytics-line bg-analytics-panel p-4 sm:p-6";
/** Fixed decimals keep the column aligned. */
const score = (n: number) => n.toFixed(1);
const signed = (n: number) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${Math.abs(n).toFixed(2)}`;

function Move({ value }: { value: number | null }) {
  if (value === null) return null;
  const text = value === 0 ? "sin cambio" : `${value > 0 ? "sube" : "baja"} ${Math.abs(value)}`;
  return (
    <span
      className={`text-[11px] font-bold tabular-nums ${value > 0 ? "text-analytics-signal" : "text-analytics-muted"}`}
    >
      <span aria-hidden="true">
        {value === 0 ? "=" : `${value > 0 ? "▲" : "▼"}${Math.abs(value)}`}
      </span>
      <span className="sr-only">
        {text} en {TREND_DAYS} días
      </span>
    </span>
  );
}

export function PowerRanking({
  data,
  label,
  onTeam,
}: {
  data: Analysis;
  label: ReactNode;
  onTeam: (id: number) => void;
}) {
  const [all, setAll] = useState(false);
  const [picked, setPicked] = useState(0);
  if (!data.power.length) return null;
  const rows = all ? data.power : data.power.slice(0, 10);
  const active = rows.find((r) => r.id === picked) ?? rows[0];
  const least = Math.min(...data.power.map((r) => r.sample));
  return (
    <section data-power className={box} aria-labelledby="power-title">
      {label}
      <h2 id="power-title" className="font-display text-3xl font-normal tracking-wide sm:text-4xl">
        Power Ranking DelDeporte
      </h2>
      <p className="mt-1 max-w-3xl text-sm text-analytics-muted">
        Qué tan fuerte es cada equipo según el rival que enfrentó, no solo por sus puntos. Datos
        hasta {day(data.coverage.last)}; usa todos los partidos y no los filtros de muestra ni
        condición.
      </p>
      <ShareButton className="mt-3" label="Compartir ranking" card={() => powerCard(data)} text={`Power Ranking de ${data.league.name}: ${data.power[0].name} manda. Mira a tu equipo en DelDeporte.`} path={`/analytics/${LEAGUE_SLUGS[data.league.id]}`} />
      <div className="mt-4 grid gap-6 lg:grid-cols-2">
        <div className="min-w-0">
          <ol className="space-y-1">
            {rows.map((r, i) => (
              <li key={r.id}>
                <button
                  type="button"
                  onClick={() => onTeam(r.id)}
                  onMouseEnter={() => setPicked(r.id)}
                  onFocus={() => setPicked(r.id)}
                  data-active={r.id === active.id}
                  className="data-[active=true]:bg-analytics-panel-strong data-[active=true]:shadow-[inset_3px_0_0_var(--analytics-gold)] grid w-full min-w-0 grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-x-2 rounded-lg p-1.5 text-left transition-colors hover:bg-analytics-panel-strong focus-visible:outline-2 focus-visible:outline-analytics-signal"
                >
                  <span className="text-center">
                    <span className="block font-display text-2xl leading-none tabular-nums">
                      {i + 1}
                    </span>
                    <Move value={r.move} />
                  </span>
                  <span className="min-w-0">
                    <Club name={r.name} className="text-sm font-semibold" crest="size-7" />
                    <span
                      aria-hidden="true"
                      className="mt-1.5 block h-2 overflow-hidden rounded-full bg-analytics-line/50"
                    >
                      <span
                        className="analytics-grow block h-full rounded-full bg-analytics-signal"
                        style={{ width: `${r.power}%` }}
                      />
                    </span>
                    <span className="mt-1 flex flex-wrap gap-x-3 text-xs text-analytics-muted">
                      <span>
                        Ataque <strong className="text-analytics-ink">{r.attack}</strong>
                      </span>
                      <span>
                        Defensa <strong className="text-analytics-ink">{r.defence}</strong>
                      </span>
                      <span>
                        Momento <strong className="text-analytics-ink">{signed(r.form)}</strong>
                      </span>
                    </span>
                  </span>
                  <strong className="font-display text-3xl font-normal leading-none tabular-nums">
                    {score(r.power)}
                  </strong>
                </button>
              </li>
            ))}
          </ol>
          {data.power.length > 10 && (
            <button
              type="button"
              aria-expanded={all}
              onClick={() => setAll(!all)}
              className="mt-3 min-h-11 w-full rounded-xl border border-analytics-line px-4 text-sm font-bold hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal"
            >
              {all ? "Ver solo los 10 primeros" : `Ver los ${data.power.length} equipos`}
            </button>
          )}
        </div>
        <StrengthMap rows={rows} active={active} onActive={setPicked} />
      </div>
      <PowerNotes least={least} />
    </section>
  );
}

function PowerNotes({ least }: { least?: number }) {
  return (
    <div className="mt-4 space-y-1.5 text-xs leading-relaxed text-analytics-muted">
      <p>
        <strong className="text-analytics-ink">Cómo leerlo:</strong> un Power de 60 significa que el
        modelo le calcula el 60% de los puntos posibles ante un rival promedio en cancha neutral. En
        ataque y defensa, 100 es el promedio de la liga y más alto es mejor. «Momento» son los
        puntos por partido que sacó de más o de menos en los últimos {FORM}, según sus rivales.
      </p>
      <details>
        <summary className="min-h-8 cursor-pointer font-semibold text-analytics-signal">
          Qué tan fiable es
        </summary>
        <p className="mt-1">
          Lo probamos con 2,565 partidos pasados, usando solo lo ocurrido antes de cada uno. Sin
          contar los empates, el equipo con mejor Power ganó 66 de cada 100. El Momento no sirvió
          para anticipar el siguiente resultado: describe lo que ya pasó. Es una estimación basada
          solo en marcadores; no conoce lesiones, fichajes ni alineaciones, y no es una
          recomendación de apuesta.
          {least !== undefined &&
            least < 10 &&
            ` Aquí hay equipos con apenas ${least} partidos en la temporada, así que su puesto puede cambiar rápido.`}
        </p>
      </details>
    </div>
  );
}

/** Both clubs of the comparator on the same four indices. */
export function PowerDuel({ data, label }: { data: Analysis; label: ReactNode }) {
  const place = (id?: number) => data.power.findIndex((r) => r.id === id);
  const a = data.power[place(data.a?.team.id)],
    b = data.power[place(data.b?.team.id)];
  if (!a || !b) return null;
  const lines: [string, number, number, (n: number) => string][] = [
    ["Power", a.power, b.power, score],
    ["Ataque", a.attack, b.attack, String],
    ["Defensa", a.defence, b.defence, String],
    ["Momento", a.form, b.form, signed],
  ];
  return (
    <section data-power-duel className={box} aria-labelledby="duel-title">
      {label}
      <h2
        id="duel-title"
        className="mt-1 font-sans text-xl font-extrabold tracking-tight sm:text-2xl"
      >
        Fuerza de cada equipo
      </h2>
      <table className="mt-4 w-full table-fixed text-center">
        <thead>
          <tr className="align-top text-sm">
            {[a, b]
              .map((r) => (
                <th key={r.id} scope="col">
                  <span className="flex flex-col items-center gap-1.5">
                    <TeamCrest name={r.name} className="size-12" />
                    <span className="max-w-full break-words">{r.name}</span>
                    <span className="text-xs font-semibold text-analytics-muted">
                      N.º {place(r.id) + 1} de {data.power.length}
                    </span>
                  </span>
                </th>
              ))
              .flatMap((cell, i) => (i ? [<td key="mid" />, cell] : [cell]))}
          </tr>
        </thead>
        <tbody>
          {lines.map(([name, x, y, show]) => (
            <tr key={name}>
              {[x, y]
                .map((n, i) => (
                  <td key={i} className="border-t border-analytics-line py-2">
                    <span
                      className={`inline-block border-b-4 px-1 font-display text-3xl leading-tight tabular-nums ${n > (i ? x : y) ? "border-analytics-gold" : "border-transparent"}`}
                    >
                      {show(n)}
                    </span>
                  </td>
                ))
                .flatMap((cell, i) =>
                  i
                    ? [
                        <th
                          key="name"
                          scope="row"
                          className="border-t border-analytics-line text-xs font-semibold text-analytics-muted sm:text-sm"
                        >
                          {name}
                        </th>,
                        cell,
                      ]
                    : [cell],
                )}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-analytics-muted">
        La línea dorada señala el valor más alto. No usa los filtros de muestra ni condición.
      </p>
      <PowerNotes least={Math.min(a.sample, b.sample)} />
    </section>
  );
}
