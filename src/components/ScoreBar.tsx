import { tr } from "@/lib/i18n/core";
import { Link } from "@tanstack/react-router";
import { useBoard } from "./FootballFixtures";
import {
  HEADER_LABEL,
  type BoardState,
  type Fixture,
  boardLabel,
  boardState,
  headerState,
  isStale,
} from "@/lib/football";

export function ScoreBar() {
  const { fixtures, pending, isLoading, isError, now } = useBoard();
  const shown = fixtures.slice(0, 4);
  const header = headerState(fixtures, now);

  if (!isLoading && shown.length === 0) {
    return (
      <div className={`${!isError && pending.length === 0 ? "hidden md:block " : ""}border-y border-border bg-card`}>
        <div className="mx-auto max-w-[1400px] px-4 py-2.5 text-xs text-muted-foreground">
          {isError ? tr("No pudimos actualizar los marcadores") : pending.length > 0 ? tr("Marcadores pendientes de actualización") : tr("No hay eventos en vivo en este momento")}
        </div>
      </div>
    );
  }

  return (
    <div className="border-y border-border bg-card">
      <div className="mx-auto flex max-w-[1400px] items-stretch">
        {header && (
          <div className="hidden md:flex shrink-0 items-center gap-2 border-r border-border bg-primary px-4 text-[11px] font-bold uppercase tracking-widest text-primary-foreground">
            {header === "live" && (
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
              </span>
            )}
            {header !== "live" && pending.length > 0 ? tr("Actualización demorada") : tr(HEADER_LABEL[header])}
          </div>
        )}

        <div className="min-w-0 flex-1 overflow-x-auto">
          <div className="flex items-stretch divide-x divide-border">
            {isLoading && (
              <div className="px-4 py-2.5 text-xs text-muted-foreground">{tr("Cargando marcadores…")}</div>
            )}
            {shown.map((f) => (
              <ScoreCell
                key={f.fixture_id}
                fixture={f}
                state={boardState(f, now) ?? "prox"}
                stale={isStale(f, now)}
              />
            ))}
          </div>
        </div>

        <Link
          to="/en-vivo"
          aria-label={tr("Ver todos los partidos")}
          className="flex shrink-0 items-center border-l border-border px-3 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground hover:text-primary"
        >{tr("Ver todos →")}</Link>
      </div>
    </div>
  );
}

function ScoreCell({
  fixture: f,
  state,
  stale,
}: {
  fixture: Fixture;
  state: BoardState;
  stale: boolean;
}) {
  const showScore = state !== "prox";
  return (
    <div className="shrink-0 px-3 py-1.5 min-w-[180px]">
      <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
        <span className="truncate">{f.league_name}</span>
        <span className={state === "live" && !stale ? "font-bold text-red-600" : "font-bold"}>
          {state === "live" && !stale && "● "}
          {boardLabel(f, state, stale)}
        </span>
      </div>
      <Row name={f.home_team_name} logo={f.home_team_logo} score={showScore ? f.home_score : null} />
      <Row name={f.away_team_name} logo={f.away_team_logo} score={showScore ? f.away_score : null} />
      {stale && (
        <div className="text-[10px] text-muted-foreground">{tr("Actualización demorada")}</div>
      )}
    </div>
  );
}

function Row({
  name,
  logo,
  score,
}: {
  name: string;
  logo: string | null;
  score: number | null;
}) {
  return (
    <div className="flex items-center gap-1.5 text-xs leading-snug">
      {logo ? (
        <img src={logo} alt="" className="h-4 w-4 object-contain" loading="lazy" />
      ) : (
        <span className="inline-block h-4 w-4 rounded-sm bg-muted" />
      )}
      <span className="flex-1 truncate font-medium">{name}</span>
      {score !== null && <span className="font-display font-bold tabular-nums">{score}</span>}
    </div>
  );
}
