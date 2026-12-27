import { tr } from "@/lib/i18n/core";
import { Suspense, lazy, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { queryOptions, useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ChartNoAxesColumn } from "lucide-react";

import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";
import { MATCH_LEAGUES, matchSlug } from "@/lib/analytics/match-link";
import { filterByLeague, fixtureLeague } from "@/lib/football-leagues";
import { isFutureFixture } from "@/lib/football-refresh-policy";
import {
  type BoardState,
  type Fixture,
  boardFixtures,
  boardLabel,
  boardState,
  formatKickoff,
  isFinished,
  isLive,
  isStale,
  pendingBoardFixtures,
  statusText,
  unconfirmedFixtures,
  useUserTimeZone,
} from "@/lib/football";

// Loaded only when a comparison is opened: the header shares this file on every page.
const LiveCompare = lazy(() => import("@/components/analytics/LiveCompare"));

const FIELDS =
  "fixture_id, league_id, league_name, league_logo, country, season, round, kickoff_at, status_short, status_long, elapsed, home_team_name, home_team_logo, away_team_name, away_team_logo, home_score, away_score, venue, updated_at, finished_at";

type Mode = "live" | "results" | "calendar" | "board";

async function loadFixtures(mode: Mode, leagueId: number | null = null): Promise<Fixture[]> {
  const now = new Date();
  let q = supabase.from("football_fixtures").select(FIELDS);
  if (leagueId !== null) q = q.eq("league_id", fixtureLeague(leagueId));
  if (mode === "board") {
    q = q
      .gte("kickoff_at", new Date(now.getTime() - 6 * 3600_000).toISOString())
      .lte("kickoff_at", new Date(now.getTime() + 60 * 60_000).toISOString())
      .order("kickoff_at", { ascending: true })
      .limit(80);
  } else if (mode === "results") {
    q = q
      .in("status_short", ["FT", "AET", "PEN"])
      .lte("kickoff_at", now.toISOString())
      .order("kickoff_at", { ascending: false })
      .limit(40);
  } else if (mode === "calendar") {
    q = q
      .gte("kickoff_at", new Date(new Date(now).setHours(0, 0, 0, 0)).toISOString())
      .lt("kickoff_at", new Date(new Date(now).setHours(0, 0, 0, 0) + 3 * 86_400_000).toISOString())
      .order("kickoff_at", { ascending: true })
      .limit(300);
  } else {
    q = q
      .gte("kickoff_at", new Date(now.getTime() - 6 * 3600_000).toISOString())
      .lte("kickoff_at", new Date(now.getTime() + 24 * 3600_000).toISOString())
      .order("kickoff_at", { ascending: true })
      .limit(60);
  }
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return (data ?? []) as unknown as Fixture[];
}

/**
 * Consulta compartida. Los loaders de ruta la precargan en el servidor para que
 * el HTML inicial ya traiga los partidos (o el mensaje real de que no hay).
 */
export function fixturesQuery(mode: Mode, leagueId: number | null = null) {
  return queryOptions({
    queryKey: leagueId === null ? ["football-fixtures", mode] : ["football-fixtures", mode, leagueId],
    queryFn: () => loadFixtures(mode, leagueId),
    refetchInterval: mode === "live" || mode === "board" ? 30_000 : 300_000,
    staleTime: 15_000,
  });
}

export function useFixtures(mode: Mode, leagueId: number | null = null) {
  return useQuery(fixturesQuery(mode, leagueId));
}

/**
 * Tablero compartido: mismos partidos (PROX, EN VIVO, FIN) para el ticker,
 * /en-vivo, "Coberturas en directo" y el bloque "En vivo ahora" de /resultados.
 * Una sola consulta a Supabase; nunca llama a API-Football.
 */
/**
 * Instante estable: SSR y el primer render del navegador comparten un valor
 * determinista de React Query (instante de lectura, no de actualización del marcador);
 * tras montar se usa la hora real.
 */
export function useStableNow(dataUpdatedAt: number) {
  const [mounted, setMounted] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    setMounted(true);
    const id = setInterval(() => setTick((t) => t + 1), 30_000);
    return () => clearInterval(id);
  }, []);
  return useMemo(() => {
    if (!mounted) return dataUpdatedAt;
    return Date.now();
  }, [mounted, tick, dataUpdatedAt]);
}

export function useBoard() {
  const { data, dataUpdatedAt, isLoading, isError } = useFixtures("board");
  const all = data ?? [];
  const lastUpdate = all.reduce<string | null>(
    (acc, f) => (!acc || f.updated_at > acc ? f.updated_at : acc),
    null,
  );
  const stable = useStableNow(dataUpdatedAt);
  const now = stable || Date.now();
  const fixtures = boardFixtures(all, now);
  const unconfirmed = unconfirmedFixtures(all, now);
  const pending = pendingBoardFixtures(all, now);
  return { fixtures, unconfirmed, pending, isLoading, isError, lastUpdate, now };
}



export function BoardPill({
  fixture: f,
  state,
  stale = false,
}: {
  fixture: Fixture;
  state: BoardState;
  stale?: boolean;
}) {
  const liveNow = state === "live" && !stale;
  return (
    <span
      className={cn(
        "shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
        liveNow && "bg-red-600 text-white",
        state === "live" && stale && "bg-secondary text-foreground/70",
        state === "fin" && "bg-muted text-muted-foreground",
        state === "prox" && "bg-secondary text-foreground/70",
      )}
    >
      {liveNow && "● "}
      {boardLabel(f, state, stale)}
    </span>
  );
}

/** Fila del tablero con marcador parcial y estado PROX / EN VIVO / FIN. */
export function BoardRow({ fixture: f, now = Date.now(), children }: { fixture: Fixture; now?: number; children?: ReactNode }) {
  const state = boardState(f, now) ?? "prox";
  const stale = isStale(f, now);
  const showScore = state !== "prox";
  return (
    <li className="px-2 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {f.league_logo && (
            <img src={f.league_logo} alt="" width={14} height={14} className="h-3.5 w-3.5 object-contain" loading="lazy" />
          )}
          <span className="truncate">{f.league_name}</span>
        </span>
        <BoardPill fixture={f} state={state} stale={stale} />
      </div>
      <div className="mt-2 grid gap-1">
        <TeamLine
          name={f.home_team_name}
          logo={f.home_team_logo}
          score={showScore ? f.home_score : null}
        />
        <TeamLine
          name={f.away_team_name}
          logo={f.away_team_logo}
          score={showScore ? f.away_score : null}
        />
      </div>
      <div className="mt-1.5 text-[11px]">
        <MatchTime iso={f.kickoff_at} />
      </div>
      {f.status_long?.startsWith("ESPN: ") && (
        <p className="mt-1 text-[11px] text-muted-foreground">{tr("Fuente de respaldo: ESPN")}</p>
      )}
      {stale && (
        <p className="mt-1 text-[11px] text-muted-foreground">{tr("Actualización demorada")}</p>
      )}
      {children}
    </li>
  );
}

/** Scoreboard rows with the comparison of both clubs below. The first match opens by itself; the rest wait for a tap. */
function LiveMatches({ board, now }: { board: Fixture[]; now: number }) {
  const [chosen, setChosen] = useState<Record<number, boolean>>({});
  const tz = useUserTimeZone();
  // Kept while it stays on the board, so a new kick-off does not close what someone is reading.
  const lead = useRef<number | null>(null);
  if (!board.some((f) => f.fixture_id === lead.current))
    lead.current = board.find((f) => MATCH_LEAGUES.has(f.league_id))?.fixture_id ?? null;
  return (
    <ul className="divide-y divide-border">
      {board.map((f) => {
        const id = f.fixture_id;
        if (!MATCH_LEAGUES.has(f.league_id)) return <BoardRow key={id} fixture={f} now={now} />;
        const toggle = (open: boolean) => setChosen((c) => ({ ...c, [id]: open }));
        if (!(chosen[id] ?? id === lead.current))
          return (
            <BoardRow key={id} fixture={f} now={now}>
              <button
                type="button"
                onClick={() => toggle(true)}
                aria-expanded="false"
                aria-label={tr("Ver comparador de {0} y {1}", [f.home_team_name, f.away_team_name])}
                className="mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-full border border-primary px-4 text-xs font-bold text-primary hover:bg-primary hover:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <ChartNoAxesColumn className="size-4" aria-hidden="true" />{tr(" Ver comparador")}</button>
            </BoardRow>
          );
        const state = boardState(f, now) ?? "prox";
        const stale = isStale(f, now);
        return (
          <Suspense key={id} fallback={<BoardRow fixture={f} now={now} />}>
            <LiveCompare fixture={f} state={state} pill={<BoardPill fixture={f} state={state} stale={stale} />} onClose={() => toggle(false)}>
              {state === "prox" ? <MatchTime iso={f.kickoff_at} /> : tz && <>{tr("Marcador actualizado a las {0}, hora local", [formatKickoff(f.updated_at, tz, false)])}</>}
              {stale && tr(" · Actualización demorada")}
              {f.status_long?.startsWith("ESPN: ") && tr(" · Fuente de respaldo: ESPN")}
            </LiveCompare>
          </Suspense>
        );
      })}
    </ul>
  );
}

/** Lista del tablero reutilizable. `onlyLive` para el bloque "En vivo ahora". */
export function LiveBoard({
  onlyLive = false,
  emptyText,
  note,
  leagueId = null,
}: {
  onlyLive?: boolean;
  emptyText?: string;
  note?: string;
  leagueId?: number | null;
}) {
  const { fixtures, isLoading, isError, lastUpdate, now } = useBoard();
  const tz = useUserTimeZone();
  const list = filterByLeague(onlyLive ? fixtures.filter(isLive) : fixtures, leagueId);

  if (isLoading) return <p className="px-2 py-6 text-sm text-muted-foreground">{tr("Cargando partidos…")}</p>;
  if (isError || list.length === 0)
    return emptyText ? <p className="px-2 py-6 text-sm text-muted-foreground">{emptyText}</p> : null;

  return (
    <div>
      {note && <p className="px-2 pb-2 text-[11px] uppercase tracking-wider text-muted-foreground">{note}</p>}
      <ul className="divide-y divide-border">
        {list.map((f) => (
          <BoardRow key={f.fixture_id} fixture={f} now={now} />
        ))}
      </ul>
      {lastUpdate && tz && (
        <p className="px-2 pb-1 pt-2 text-[11px] text-muted-foreground">{tr("Última actualización: {0} · Hora local", [formatKickoff(lastUpdate, tz, false)])}</p>
      )}
    </div>
  );
}

export function MatchTime({
  iso,
  withDate = true,
  tbd = false,
}: {
  iso: string;
  withDate?: boolean;
  tbd?: boolean;
}) {
  const tz = useUserTimeZone();
  if (tbd) return <span className="text-muted-foreground">{tr("Horario por confirmar")}</span>;
  if (!tz) return <span className="tabular-nums text-muted-foreground">—</span>;
  return (
    <span className="tabular-nums text-muted-foreground">{tr("{0} · Hora local", [formatKickoff(iso, tz, withDate)])}</span>
  );
}

export function FixtureRow({ fixture: f }: { fixture: Fixture }) {
  const live = isLive(f);
  const done = isFinished(f);
  const showScore = live || done;
  return (
    <li className="px-2 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {f.league_logo && (
            <img src={f.league_logo} alt="" width={14} height={14} className="h-3.5 w-3.5 object-contain" loading="lazy" />
          )}
          <span className="truncate">{f.league_name}</span>
        </span>
        <span
          className={cn(
            "shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
            live && "bg-red-600 text-white",
            done && "bg-muted text-muted-foreground",
            !live && !done && "bg-secondary text-foreground/70",
          )}
        >
          {live && "● "}
          {statusText(f)}
        </span>
      </div>
      <div className="mt-2 grid gap-1">
        <TeamLine
          name={f.home_team_name}
          logo={f.home_team_logo}
          score={showScore ? f.home_score : null}
        />
        <TeamLine
          name={f.away_team_name}
          logo={f.away_team_logo}
          score={showScore ? f.away_score : null}
        />
      </div>
      <div className="mt-1.5 text-[11px]">
        <MatchTime iso={f.kickoff_at} tbd={f.status_short === "TBD"} />
      </div>
      {f.status_long?.startsWith("ESPN: ") && (
        <p className="mt-1 text-[11px] text-muted-foreground">{tr("Fuente de respaldo: ESPN")}</p>
      )}
      {(f.status_short === "NS" || isFinished(f)) && MATCH_LEAGUES.has(f.league_id) && (
        <Link
          to="/analytics/partido/$slug"
          params={{ slug: matchSlug(f.home_team_name, f.away_team_name, f.fixture_id) }}
          aria-label={tr("Análisis de {0} vs. {1}", [f.home_team_name, f.away_team_name])}
          className="mt-1 inline-flex min-h-9 items-center gap-1.5 text-xs font-bold text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-primary"
        >
          <ChartNoAxesColumn className="size-4" aria-hidden="true" />{tr(" Ver análisis")}</Link>
      )}
    </li>
  );
}

function TeamLine({
  name,
  logo,
  score,
}: {
  name: string;
  logo: string | null;
  score: number | null;
}) {
  return (
    <div className="flex items-center gap-2">
      {logo ? (
        <img src={logo} alt="" width={20} height={20} className="h-5 w-5 object-contain" loading="lazy" />
      ) : (
        <span className="inline-block h-5 w-5 rounded bg-muted" />
      )}
      <span className="flex-1 truncate text-sm font-medium">{name}</span>
      {score !== null && (
        <span className="font-display text-base font-bold tabular-nums">{score}</span>
      )}
    </div>
  );
}


/** Lista de partidos según la sección. Diseño reutilizado del sitio. */
export function FootballFixtures({ mode, leagueId = null, compare = false }: { mode: Mode; leagueId?: number | null; /** Comparison of both clubs under each live score. */ compare?: boolean }) {
  const { data, dataUpdatedAt, isLoading, isError } = useFixtures(mode, leagueId);
  const tz = useUserTimeZone();
  const fixtures = data ?? [];
  const stable = useStableNow(dataUpdatedAt);

  if (isLoading) return <p className="px-2 py-6 text-sm text-muted-foreground">{tr("Cargando partidos…")}</p>;
  if (isError)
    return (
      <p className="px-2 py-6 text-sm text-muted-foreground">{tr("No pudimos mostrar los partidos en este momento.")}</p>
    );

  if (mode === "live") {
    const now = stable || Date.now();

    const board = boardFixtures(fixtures, now);
    const boardIds = new Set(board.map((f) => f.fixture_id));
    const pending = pendingBoardFixtures(fixtures, now);
    const upcoming = fixtures
      .filter((f) => !boardIds.has(f.fixture_id) && isFutureFixture(f, now))
      .sort((a, b) => a.kickoff_at.localeCompare(b.kickoff_at))
      .slice(0, 8);
    const lastUpdate = fixtures.reduce<string | null>(
      (acc, f) => (!acc || f.updated_at > acc ? f.updated_at : acc),
      null,
    );

    return (
      <div>
        {board.length === 0 ? (
          <p className="px-2 py-4 text-sm text-muted-foreground">
            {pending.length > 0 ? tr("Marcadores en espera de actualización.") : tr("No hay partidos en vivo en este momento")}
          </p>
        ) : compare ? (
          <LiveMatches board={board} now={now} />
        ) : (
          <ul className="divide-y divide-border">
            {board.map((f) => (
              <BoardRow key={f.fixture_id} fixture={f} now={now} />
            ))}
          </ul>
        )}

        {pending.length > 0 && (
          <div className="mt-3 border-t border-border px-2 pt-3">
            <h3 className="text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{tr("Pendientes de confirmación")}</h3>
            <p className="mt-1 text-xs text-muted-foreground">{tr("La fuente de marcadores presenta demoras. No se muestran minutos ni resultados sin confirmar.")}</p>
            <ul className="mt-2 divide-y divide-border">
              {pending.map((f) => (
                <li key={f.fixture_id} className="py-2">
                  <p className="text-[11px] uppercase text-muted-foreground">{f.league_name}</p>
                  <p className="text-sm font-medium">{tr("{0} vs. {1}", [f.home_team_name, f.away_team_name])}</p>
                  <p className="text-[11px]"><MatchTime iso={f.kickoff_at} /></p>
                </li>
              ))}
            </ul>
          </div>
        )}

        {upcoming.length > 0 && (
          <>
            <h3 className="mt-3 border-t border-border px-2 pt-3 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{tr("Próximos partidos")}</h3>
            <ul className="divide-y divide-border">
              {upcoming.map((f) => (
                <FixtureRow key={f.fixture_id} fixture={f} />
              ))}
            </ul>
          </>
        )}

        {lastUpdate && tz && (
          <p className="px-2 pb-1 pt-2 text-[11px] text-muted-foreground">{tr("Última actualización: {0} · Hora local", [formatKickoff(lastUpdate, tz, false)])}</p>
        )}
      </div>
    );
  }

  if (fixtures.length === 0)
    return (
      <p className="px-2 py-6 text-sm text-muted-foreground">
        {mode === "results"
          ? tr("Todavía no hay resultados recientes.")
          : tr("No hay partidos programados por ahora.")}
      </p>
    );

  return (
    <ul className="divide-y divide-border">
      {fixtures.map((f) => (
        <FixtureRow key={f.fixture_id} fixture={f} />
      ))}
    </ul>
  );
}
