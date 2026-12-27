import { tr } from "@/lib/i18n/core";
import type { Game } from "@/lib/analytics/football";
import { day } from "@/lib/analytics/format";
import { Club } from "./Club";

export function GameList({ games, name }: { games: Game[]; name: string }) {
  if (!games.length)
    return <p className="mt-3 rounded-xl border border-dashed border-analytics-line p-4 text-sm text-analytics-muted">{tr("Sin resultados confirmados.")}</p>;
  return (
    <ul className="mt-3 divide-y divide-analytics-line overflow-hidden rounded-xl border border-analytics-line bg-analytics-panel-strong">
      {games.map((g) => (
        <li key={g.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3 text-sm">
          <div className="min-w-0">
            <p className="font-semibold"><Club name={g.opponent} /></p>
            <p className="mt-0.5 text-xs text-analytics-muted">{day(g.date)} · {g.venue === "home" ? tr("Local") : tr("Visitante")}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="font-sans text-lg font-extrabold tabular-nums" aria-label={tr("Marcador desde la perspectiva de {0}: {1} a {2}", [name, g.gf, g.ga])}>
              {g.gf}–{g.ga}
            </span>
            <span className={`flex size-7 items-center justify-center rounded-md text-xs font-extrabold text-analytics-result-ink ${g.result === "G" ? "bg-analytics-win" : g.result === "E" ? "bg-analytics-draw" : "bg-analytics-loss"}`}>
              {tr(g.result)}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
