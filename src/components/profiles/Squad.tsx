import { countryName, tr } from "@/lib/i18n/core";
import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { LINES, type Line } from "@/lib/profiles/clubs";
import type { SquadRow } from "@/lib/profiles/profiles.server";

type Sort = "no" | "age" | "height" | "name";
const SORTS: [Sort, string][] = [["no", "Dorsal"], ["age", "Más jóvenes"], ["height", "Más altos"], ["name", "Nombre"]];
const select = "min-h-11 w-full min-w-0 rounded-xl border border-analytics-line bg-analytics-panel px-3 text-sm font-semibold";

export function Squad({ players }: { players: SquadRow[] }) {
  const [line, setLine] = useState<Line | "">("");
  const [country, setCountry] = useState("");
  const [sort, setSort] = useState<Sort>("no");
  const countries = useMemo(() => [...new Set(players.flatMap((p) => p.countries.slice(0, 1)))].sort((a, b) => a.localeCompare(b, "es")), [players]);
  const shown = useMemo(() => players
    .filter((p) => (!line || p.line === line) && (!country || p.countries[0] === country))
    .sort((a, b) => (sort === "name" ? a.name.localeCompare(b.name, "es") : sort === "height" ? (b.height ?? 0) - (a.height ?? 0) : (a[sort] ?? 999) - (b[sort] ?? 999))), [players, line, country, sort]);
  return (
    <>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-3">
        <label className="text-xs text-analytics-muted">{tr("Posición")}<select className={select} value={line} onChange={(e) => setLine(e.target.value as Line | "")}><option value="">{tr("Todas")}</option>{LINES.map(([id, name]) => <option key={id} value={id}>{tr(name)}</option>)}</select>
        </label>
        <label className="text-xs text-analytics-muted">{tr("Nacionalidad")}<select className={select} value={country} onChange={(e) => setCountry(e.target.value)}><option value="">{tr("Todas")}</option>{countries.map((c) => <option key={c} value={c}>{countryName(c)}</option>)}</select>
        </label>
        <label className="col-span-2 text-xs text-analytics-muted sm:col-span-1">{tr("Ordenar por")}<select className={select} value={sort} onChange={(e) => setSort(e.target.value as Sort)}>{SORTS.map(([id, name]) => <option key={id} value={id}>{tr(name)}</option>)}</select>
        </label>
      </div>
      <p className="sr-only" role="status">{tr("{0} jugadores", [shown.length])}</p>
      {LINES.map(([id, name]) => {
        const group = shown.filter((p) => p.line === id);
        return group.length ? (
          <section key={id} className="mt-5" aria-label={tr(name)}>
            <h3 className="border-b-2 border-analytics-signal pb-1 font-display text-2xl tracking-wide">{tr(name)} <span className="text-analytics-muted">{group.length}</span></h3>
            <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{group.map((p) => <li key={p.slug} className="min-w-0"><PlayerRow p={p} /></li>)}</ul>
          </section>
        ) : null;
      })}
      {!shown.length && <p className="mt-5 text-sm text-analytics-muted">{tr("Ningún jugador cumple los dos filtros.")}</p>}
    </>
  );
}
export function PlayerRow({ p }: { p: SquadRow }) {
  return (
    <Link to="/jugadores/$slug" params={{ slug: p.slug }} data-player className="group flex min-h-16 min-w-0 items-center gap-3 rounded-xl border border-analytics-line bg-analytics-panel-strong p-2.5 transition-colors hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-[#0E1217] font-display text-2xl leading-none text-white tabular-nums" aria-label={p.no ? tr("Dorsal {0}", [p.no]) : undefined}>{p.no ?? "–"}</span>
      <span className="min-w-0">
        <strong className="block break-words text-[15px] leading-tight group-hover:text-analytics-signal">{p.name}</strong>
        <span className="block text-xs text-analytics-muted">{[countryName(p.countries[0]), tr("{0} años", [p.age]), p.height && `${(p.height / 100).toFixed(2)} m`].filter(Boolean).join(" · ")}</span>
      </span>
    </Link>
  );
}
