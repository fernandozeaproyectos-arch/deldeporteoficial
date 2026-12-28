import { tr } from "@/lib/i18n/core";
import { ShareButton } from "@/components/share/ShareButton";
import { titleCard } from "@/lib/share-cards";
import { LEAGUE_SLUGS } from "@/lib/analytics/leagues";
import { useState, type ReactNode } from "react";
import { ShieldAlert, Trophy } from "lucide-react";
import { FINISHED, type Analysis } from "@/lib/analytics/football";
import type { OutlookRow } from "@/lib/analytics/outlook-model";
import { chance, day, fmt } from "@/lib/analytics/format";
import { Club, TeamCrest } from "./Club";

/** Dark-surface scale: brand green for goals, gold for going down; white text stays legible. */
const shade = (key: string, value: number) => ({
  background: `color-mix(in srgb, ${key === "down" ? "#DE9300" : "#098926"} ${Math.round(value * (key === "down" ? 0.45 : 0.9))}%, #171D24)`,
});
type Key = "title" | "top" | "playoff" | "down";

function Bars({
  rows,
  field,
  color,
  onTeam,
}: {
  rows: OutlookRow[];
  field: Key;
  color: string;
  onTeam: (name: string) => void;
}) {
  return (
    <ol className="mt-3 space-y-1">
      {rows.map((r) => (
        <li key={r.name}>
          <button
            type="button"
            onClick={() => onTeam(r.name)}
            className="block w-full min-w-0 rounded-lg p-1.5 text-left hover:bg-analytics-panel-strong focus-visible:outline-2 focus-visible:outline-analytics-gold"
          >
            <span className="flex items-center justify-between gap-3 text-sm">
              <Club name={r.name} className="font-semibold" crest="size-7" />
              <strong className="shrink-0 font-display text-2xl font-normal leading-none tabular-nums">
                {chance(r[field])}
              </strong>
            </span>
            <span
              aria-hidden="true"
              className="mt-1.5 block h-2 overflow-hidden rounded-full bg-analytics-line"
            >
              <span
                className={`analytics-grow block h-full rounded-full ${color}`}
                style={{ width: `${r[field]}%` }}
              />
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}

export function SeasonOutlook({
  data,
  label,
  onTeam,
}: {
  data: Analysis;
  label: ReactNode;
  onTeam: (id: number) => void;
}) {
  const [sort, setSort] = useState<Key | "expected">("title");
  const outlook = data.outlook;
  const box =
    "analytics-console relative mt-5 min-w-0 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-6";
  const title = (
    <h2
      id="outlook-title"
      className="mt-1 font-display text-3xl font-normal tracking-wide sm:text-4xl"
    >
      {outlook?.kind === "league" || !outlook ? tr("Título y descenso") : tr("Camino al título")}
    </h2>
  );
  const ended = data.archive && FINISHED[data.league.id];
  if (!outlook && ended)
    return (
      <section className={box} aria-labelledby="outlook-title">
        {label}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h2 id="outlook-title" className="mt-1 font-display text-3xl font-normal tracking-wide sm:text-4xl">{tr("Campeón {0}", [ended.season])}</h2>
            <p className="mt-2 max-w-2xl text-sm text-analytics-muted">{tr("La temporada {0} ya terminó, así que no hay probabilidades de título que estimar. Compara a los equipos con todos sus resultados.", [ended.season])}</p>
          </div>
          <button type="button" onClick={() => { const team = data.teams.find((t) => t.name === ended.champion); if (team) onTeam(team.id); }} className="flex min-h-11 items-center gap-3 rounded-xl border border-analytics-gold bg-analytics-panel-strong p-3 text-left transition-transform motion-safe:hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-gold">
            <TeamCrest name={ended.champion} className="size-14" />
            <span className="min-w-0 text-xs text-analytics-muted">{data.league.name}<strong className="block font-display text-2xl font-normal leading-tight text-analytics-ink">{ended.champion}</strong></span>
          </button>
        </div>
      </section>
    );
  if (!outlook)
    return (
      <section className={box} aria-labelledby="outlook-title">
        <div>
          {label}
          {title}
          <p className="mt-2 max-w-3xl text-sm text-analytics-muted">{tr("Sin probabilidades para {0}: {1} Preferimos no mostrar una cifra antes que inventarla.", [data.league.name, data.archive
              ? tr("su archivo termina el {0} y no incluye la temporada actual.", [day(data.coverage.last)])
              : tr("nuestro modelo todavía no contempla su formato de torneos y eliminatorias.")])}</p>
        </div>
      </section>
    );
  const league = outlook.kind === "league";
  const open = (name: string) => {
    const id = outlook.ids[name];
    if (id) onTeam(id);
  };
  const hasPlayoff = league && outlook.rows.some((r) => r.playoff > 0);
  const columns: [Key | "expected", string][] = [
    ["title", tr("Campeón")],
    ["top", league ? tr("Top 4") : tr("Top 8")],
    ...(league
      ? hasPlayoff
        ? ([["playoff", tr("Promoción")]] as [Key, string][])
        : []
      : ([["playoff", tr("Puestos 9 a 24")]] as [Key, string][])),
    ["down", league ? tr("Descenso") : tr("Eliminado en fase liga")],
    ["expected", tr("Puntos esperados")],
  ];
  const by = (key: Key) =>
    [...outlook.rows].sort(
      (a, b) =>
        b[key] - a[key] || (key === "down" ? a.expected - b.expected : b.expected - a.expected),
    );
  const rows = [...outlook.rows].sort((a, b) => b[sort] - a[sort] || b.expected - a.expected);
  const favourite = by("title")[0];
  /** League phase over: who is out is a fact, not an estimate. */
  const drawn = !league && outlook.rows.every((r) => r.down === 0 || r.down === 100);
  return (
    <section className={box} aria-labelledby="outlook-title">
      <div>
        {label}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            {title}
            <p className="mt-1 max-w-2xl text-sm text-analytics-muted">{tr("Estimación de un modelo que simula {0} veces lo que falta de la temporada {1}-{2}. Datos hasta {3}; no usa los filtros de arriba.", [fmt(outlook.runs), outlook.season, String(outlook.season + 1).slice(2), day(outlook.asOf + "T12:00:00Z")])}</p>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-analytics-gold bg-analytics-panel-strong p-3">
            <TeamCrest name={favourite.name} className="size-14" />
            <p className="min-w-0 text-xs text-analytics-muted">{tr("Mayor probabilidad de título")}<strong className="block font-display text-2xl font-normal leading-tight text-analytics-ink">
                {favourite.name} · {chance(favourite.title)}
              </strong>
            </p>
          </div>
        </div>
        <ShareButton className="mt-4" label={tr("Compartir probabilidades")} card={() => titleCard(data)} text={tr("¿Quién ganará {0}? Estas son las probabilidades según el modelo de DelDeporte.", [data.league.name])} path={`/analytics/${LEAGUE_SLUGS[data.league.id]}`} />
        <div className="mt-5 grid gap-5 lg:grid-cols-2">
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 font-sans text-sm font-extrabold">
              <Trophy className="size-5 text-analytics-gold" aria-hidden="true" />{tr(" Ganar {0}", [league ? tr("la liga") : tr("la {0}", [data.league.name])])}</h3>
            <Bars
              rows={by("title").slice(0, 6)}
              field="title"
              color="bg-analytics-signal"
              onTeam={open}
            />
          </div>
          <div className="min-w-0">
            <h3 className="flex items-center gap-2 font-sans text-sm font-extrabold">
              <ShieldAlert className="size-5 text-analytics-gold" aria-hidden="true" />{" "}
              {league ? tr("Descender") : drawn ? tr("Los siguientes candidatos") : tr("Quedar eliminado en la fase liga")}
            </h3>
            <Bars
              rows={drawn ? by("title").slice(6, 12) : by("down").slice(0, 6)}
              field={drawn ? "title" : "down"}
              color="bg-analytics-gold"
              onTeam={open}
            />
          </div>
        </div>
        <details className="mt-4 rounded-xl border border-analytics-line p-3">
          <summary className="min-h-8 cursor-pointer text-sm font-extrabold">{tr("Ver los {0} equipos", [rows.length])}</summary>
          <div
            className="mt-2 overflow-x-auto"
            tabIndex={0}
            role="region"
            aria-label={tr("Probabilidades por equipo")}
          >
            <table
              data-outlook
              className="w-full min-w-[640px] border-separate border-spacing-0 text-center text-xs tabular-nums"
            >
              <thead>
                <tr>
                  <th
                    scope="col"
                    className="sticky left-0 z-10 w-36 bg-analytics-panel px-2 text-left sm:w-56"
                  >{tr("Equipo")}</th>
                  <th scope="col" className="px-1">{tr("PJ")}</th>
                  <th scope="col" className="px-1">{tr("Puntos")}</th>
                  {columns.map(([key, name]) => (
                    <th
                      key={key}
                      scope="col"
                      aria-sort={sort === key ? "descending" : "none"}
                      className={`border-b-4 ${sort === key ? "border-analytics-gold" : "border-transparent"}`}
                    >
                      <button
                        type="button"
                        onClick={() => setSort(key)}
                        className="min-h-11 w-full px-1 font-bold leading-tight hover:text-analytics-gold focus-visible:outline-2 focus-visible:outline-analytics-gold"
                      >
                        {name}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.name}>
                    <th
                      scope="row"
                      className="sticky left-0 z-10 border-t border-analytics-line bg-analytics-panel px-2 py-2 text-left font-semibold"
                    >
                      <Club name={r.name} />
                    </th>
                    <td className="border-t border-analytics-line">{r.played}</td>
                    <td className="border-t border-analytics-line">{r.points}</td>
                    {columns.map(([key]) => (
                      <td
                        key={key}
                        className="border-t border-analytics-line"
                        style={key === "expected" ? undefined : shade(key, r[key])}
                      >
                        {key === "expected" ? fmt(r.expected) : chance(r[key])}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
        <p className="mt-4 text-xs leading-relaxed text-analytics-muted">
          <strong className="text-analytics-ink">{tr("Cómo leerlo:")}</strong>{tr(" 20% significa que ocurrió en 1 de cada 5 simulaciones; no es una certeza ni una recomendación de apuesta. El modelo solo conoce marcadores: ignora lesiones, fichajes, sanciones y calendario. {0} +18, juega con responsabilidad.", [league
            ? tr("Desempata por diferencia de goles, aunque el reglamento pueda usar otro criterio{0}. Si falta algún marcador en el archivo, ese partido se simula.", [hasPlayoff ? tr("; «Promoción» es el puesto que defiende la categoría en una eliminatoria") : ""])
            : drawn ? tr("Es menos fiable que en las ligas: hay pocos partidos por equipo y los cruces todavía no se han sorteado, así que se simulan según las reglas de emparejamiento.") + (data.league.id === 848 ? " " + tr("Además, al probarlo con partidos pasados de esta competición apenas mejoró a las frecuencias medias: tómalo solo como orientación.") : "") : tr("Es menos fiable que en las ligas: hay pocos partidos por equipo y los rivales que faltan se sortean al azar, porque el archivo no incluye el calendario.")])}</p>
      </div>
    </section>
  );
}
