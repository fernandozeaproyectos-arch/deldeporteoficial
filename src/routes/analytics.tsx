import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  Activity,
  Archive,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  ChevronRight,
  GitCompareArrows,
  Info,
  TrendingUp,
} from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import {
  ANALYTICS_LEAGUES,
  type Analysis,
  type AnalysisFilters,
  type Summary,
  type Game,
  type Venue,
  type WindowSize,
} from "@/lib/analytics/football";
import { analyticsPageFilters, analyticsPageSearch } from "@/lib/analytics/query";
import { ARCHIVE_COVERAGE } from "@/lib/analytics/archive-catalog";

export const Route = createFileRoute("/analytics")({
  validateSearch: analyticsPageSearch,
  head: () => ({
    meta: [
      { title: "DelDeporte Analytics | Comparador y análisis de fútbol" },
      {
        name: "description",
        content:
          "Compara equipos, analiza rendimiento, goles, rachas y tendencias de archivos históricos de fútbol, con fecha de corte y fuente.",
      },
      { property: "og:title", content: "DelDeporte Analytics" },
      { property: "og:description", content: "Inteligencia avanzada detrás de cada jugada." },
    ],
    links: [{ rel: "canonical", href: "https://deldeporte.com/analytics" }],
  }),
  component: AnalyticsPage,
});

const fmt = (n: number | null, digits = 1) =>
  n === null ? "—" : new Intl.NumberFormat("es-MX", { maximumFractionDigits: digits }).format(n);
const day = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("es-MX", {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "America/Mexico_City",
      }).format(new Date(value))
    : "—";
const when = (value: string) =>
  new Intl.DateTimeFormat("es-MX", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Mexico_City",
  }).format(new Date(value));
const panel = "min-w-0 rounded-2xl border border-analytics-line bg-analytics-panel p-4 sm:p-6";
const control =
  "min-w-0 w-full rounded-xl border border-analytics-line bg-analytics-panel-strong px-3 py-3 text-sm font-semibold text-analytics-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal";
const sectionLabel = "text-[11px] font-extrabold uppercase tracking-[0.18em] text-analytics-signal";

async function requestAnalytics(filters: AnalysisFilters): Promise<Analysis> {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(filters))
    if (value !== undefined) q.set(key, String(value));
  const res = await fetch(`/api/public/analytics/football?${q}`);
  if (!res.ok) throw Error("No pudimos consultar el historial.");
  return res.json();
}

function AnalyticsPage() {
  const filters = analyticsPageFilters(Route.useSearch());
  const navigate = Route.useNavigate();
  const [tab, setTab] = useState<"compare" | "trends">("trends");
  const update = (values: Partial<AnalysisFilters>) =>
    navigate({ search: (old) => ({ ...old, ...values }), replace: true, resetScroll: false });
  const q = useQuery({
    queryKey: ["sports-analytics", filters],
    queryFn: () => requestAnalytics(filters),
    staleTime: 120_000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const data = q.data;

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="min-w-0 bg-analytics-bg text-analytics-ink">
        <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-7">
          <section className="analytics-hero analytics-rise relative overflow-hidden rounded-2xl border border-analytics-line px-4 py-5 sm:px-7 sm:py-6">
            <div className="relative grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-analytics-signal/40 bg-analytics-signal/10 text-analytics-signal">
                    <Activity className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-extrabold tracking-tight">DelDeporte Analytics</p>
                      <span className="rounded-full border border-analytics-signal/40 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-analytics-signal">
                        Beta
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-analytics-muted">Fútbol · inteligencia de archivo</p>
                  </div>
                </div>
                <h1 className="mt-5 max-w-3xl font-display text-3xl font-extrabold leading-[1.08] tracking-[-0.035em] sm:text-5xl">
                  Inteligencia avanzada <span className="text-analytics-signal">detrás de cada jugada.</span>
                </h1>
                <p className="mt-3 max-w-2xl text-sm leading-relaxed text-analytics-muted sm:text-base">
                  Rendimiento, tendencias y comparativas construidas únicamente con marcadores confirmados.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 md:justify-end">
                <span className="rounded-full border border-analytics-line bg-analytics-panel/70 px-3 py-2 text-xs font-semibold text-analytics-muted">
                  10 competiciones
                </span>
                <Link
                  to="/resultados"
                  className="flex items-center gap-1.5 rounded-full border border-analytics-signal/50 bg-analytics-signal/10 px-3 py-2 text-xs font-bold text-analytics-signal transition-colors hover:bg-analytics-signal hover:text-analytics-signal-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal"
                >
                  Resultados <ArrowUpRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </section>

          <div role="status" className="mt-3 flex items-start gap-3 rounded-xl border border-analytics-line bg-analytics-panel/60 px-4 py-3 text-xs leading-relaxed text-analytics-muted sm:text-sm">
            <Archive className="mt-0.5 size-4 shrink-0 text-analytics-signal" aria-hidden="true" />
            <p>
              <strong className="text-analytics-ink">Archivo de resultados, no información en vivo.</strong>{" "}
              Analiza marcadores de fuentes abiertas. La fecha de corte varía por liga; no son pronósticos ni representan necesariamente la actualidad deportiva.
            </p>
          </div>

          <section className="mt-6" aria-labelledby="analytics-leagues-title">
            <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className={sectionLabel}>Explora el archivo</p>
                <h2 id="analytics-leagues-title" className="mt-1 flex items-center gap-2 font-sans text-xl font-extrabold tracking-tight sm:text-2xl">
                  <BarChart3 className="size-5 text-analytics-signal" aria-hidden="true" /> Competiciones
                </h2>
              </div>
              <p className="text-xs text-analytics-muted">Cobertura y corte específicos por liga</p>
            </div>
            <div className="grid grid-cols-2 gap-2 min-[430px]:grid-cols-3 md:grid-cols-5">
              {ANALYTICS_LEAGUES.map((l) => {
                const active = filters.league === l.id;
                return (
                  <button
                    key={l.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setTab("trends");
                      update({
                        league: l.id,
                        season: undefined,
                        teamA: undefined,
                        teamB: undefined,
                        fixture: undefined,
                      });
                    }}
                    className={`group min-w-0 rounded-xl border px-3 py-3 text-left motion-safe:transition-all motion-safe:hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal ${active ? "border-analytics-signal bg-analytics-signal/10" : "border-analytics-line bg-analytics-panel hover:border-analytics-signal/60 hover:bg-analytics-panel-strong"}`}
                  >
                    <span className="flex items-start gap-2">
                      <span aria-hidden="true" className={`mt-1 size-2 shrink-0 rounded-full ${active ? "bg-analytics-signal" : "bg-analytics-line group-hover:bg-analytics-signal/60"}`} />
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-bold leading-tight">{l.name}</span>
                        <span className="mt-1 block text-xs text-analytics-muted">{l.region}</span>
                      </span>
                    </span>
                    {ARCHIVE_COVERAGE[l.id] && (
                      <span className="mt-2 block border-t border-analytics-line/70 pt-2 text-[11px] font-medium text-analytics-muted">
                        Hasta {day(ARCHIVE_COVERAGE[l.id].last + "T12:00:00Z")}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </section>

          <section className={panel + " mt-5"} aria-label="Configuración del análisis">
            <div className="grid grid-cols-2 gap-1 rounded-xl border border-analytics-line bg-analytics-bg p-1" aria-label="Vista de análisis">
              <button
                type="button"
                aria-pressed={tab === "compare"}
                onClick={() => setTab("compare")}
                className={`flex min-w-0 items-center justify-center gap-2 rounded-lg px-2 py-2.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-analytics-signal sm:text-sm ${tab === "compare" ? "bg-analytics-signal text-analytics-signal-ink" : "text-analytics-muted hover:bg-analytics-panel-strong hover:text-analytics-ink"}`}
              >
                <GitCompareArrows className="size-4 shrink-0" aria-hidden="true" /> Comparador
              </button>
              <button
                type="button"
                aria-pressed={tab === "trends"}
                onClick={() => setTab("trends")}
                className={`flex min-w-0 items-center justify-center gap-2 rounded-lg px-2 py-2.5 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-analytics-signal sm:text-sm ${tab === "trends" ? "bg-analytics-signal text-analytics-signal-ink" : "text-analytics-muted hover:bg-analytics-panel-strong hover:text-analytics-ink"}`}
              >
                <TrendingUp className="size-4 shrink-0" aria-hidden="true" /> Radar Analytics
              </button>
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <label className="min-w-0 text-xs font-semibold text-analytics-muted">
                Ventana histórica
                <select
                  className={control + " mt-1.5"}
                  value={filters.window}
                  onChange={(e) => update({ window: Number(e.target.value) as WindowSize })}
                >
                  {[5, 10, 20].map((n) => (
                    <option key={n} value={n}>Últimos {n} disponibles</option>
                  ))}
                </select>
              </label>
              <label className="min-w-0 text-xs font-semibold text-analytics-muted">
                Condición
                <select
                  className={control + " mt-1.5"}
                  value={filters.venue}
                  onChange={(e) => update({ venue: e.target.value as Venue })}
                >
                  <option value="all">Todas</option>
                  <option value="home">Local</option>
                  <option value="away">Visitante</option>
                </select>
              </label>
              <label className="min-w-0 text-xs font-semibold text-analytics-muted">
                Temporada del archivo
                <select
                  className={control + " mt-1.5"}
                  value={filters.season ?? ""}
                  onChange={(e) =>
                    update({
                      season: e.target.value ? Number(e.target.value) : undefined,
                      fixture: undefined,
                      teamA: undefined,
                      teamB: undefined,
                    })
                  }
                >
                  <option value="">Historial disponible</option>
                  {[...new Set([...(data?.seasons ?? []), ...(filters.season ? [filters.season] : [])])].map((n) => (
                    <option key={n} value={n}>
                      {[253, 128, 239].includes(filters.league) ? n : `${n}/${String(n + 1).slice(-2)}`}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </section>

          {q.isPending ? (
            <section className={panel + " mt-5 flex items-center gap-3"}>
              <Activity className="size-5 shrink-0 text-analytics-signal motion-safe:animate-pulse" aria-hidden="true" />
              <p role="status" className="text-sm text-analytics-muted">Consultando el historial deportivo…</p>
            </section>
          ) : q.isError || !data ? (
            <section className={panel + " mt-5"}>
              <p role="alert">No pudimos cargar el análisis. Los datos no se sustituyen por estimaciones.</p>
              <button
                type="button"
                onClick={() => q.refetch()}
                className="mt-4 rounded-xl bg-analytics-signal px-4 py-2.5 text-sm font-bold text-analytics-signal-ink transition-colors hover:bg-analytics-signal/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal"
              >
                Reintentar
              </button>
            </section>
          ) : (
            <>
              {tab === "trends" && <MatchHub data={data} onFixture={id => { setTab("compare"); update({fixture:id,teamA:undefined,teamB:undefined,venue:"all"}); }} />}
              {tab === "trends" && <VisualDashboard data={data} onTeam={(id) => { setTab("compare"); update({teamA:id, teamB:undefined, fixture:undefined}); }} />}
              <section className="mt-6" aria-labelledby="coverage-title">
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <p className={sectionLabel}>Corte de información</p>
                    <h2 id="coverage-title" className="mt-1 font-sans text-xl font-extrabold tracking-tight">Cobertura del análisis</h2>
                  </div>
                  <span className="rounded-full border border-analytics-line px-3 py-1 text-[11px] font-semibold text-analytics-muted">Solo marcadores confirmados</span>
                </div>
                <dl className="grid grid-cols-2 gap-2 md:grid-cols-4">
                  {[
                    ["Partidos válidos", String(data.coverage.matches)],
                    ["Equipos identificados", String(data.coverage.teams)],
                    ["Desde", day(data.coverage.first)],
                    ["Último marcador", day(data.coverage.last)],
                  ].map(([label, value], index) => (
                    <div key={label} className="min-w-0 rounded-xl border border-analytics-line bg-analytics-panel p-3 sm:p-4">
                      <dt className="flex items-center gap-2 text-[11px] font-medium text-analytics-muted">
                        <span aria-hidden="true" className="font-mono text-[10px] text-analytics-signal">0{index + 1}</span>
                        {label}
                      </dt>
                      <dd className="mt-2 break-words font-sans text-xl font-extrabold tracking-tight text-analytics-ink tabular-nums sm:text-2xl">{value}</dd>
                    </div>
                  ))}
                </dl>
              </section>

              {data.archive && (
                <p className="mt-3 text-xs leading-relaxed text-analytics-muted sm:text-sm">
                  Historial parcial y archivado hasta {day(data.coverage.last)}. La ausencia de partidos posteriores no significa que no se hayan disputado. Para actividad actual consulta <Link to="/resultados" className="font-semibold text-analytics-signal underline underline-offset-2">Resultados</Link>.
                </p>
              )}
              {data.coverage.truncated && (
                <p className="mt-3 text-sm text-analytics-muted">
                  Se alcanzó el límite de registros recientes de esta consulta; el historial visible es parcial.
                </p>
              )}

              {tab === "compare" ? (
                <>
                  {data.upcoming.length > 0 && (
                    <section className={panel + " mt-5"}>
                      <h2 className="flex items-center gap-2 font-sans text-xl font-extrabold tracking-tight sm:text-2xl">
                        <CalendarDays className="size-5 text-analytics-signal" aria-hidden="true" /> Análisis previo
                      </h2>
                      <p className="mt-1 text-sm text-analytics-muted">Próximos encuentros guardados · hora del centro de México</p>
                      <div className="mt-4 grid gap-2 sm:grid-cols-2">
                        {data.upcoming.map((m) => (
                          <button
                            type="button"
                            key={m.fixture_id}
                            aria-pressed={data.fixture?.fixture_id === m.fixture_id}
                            onClick={() => update({ fixture: m.fixture_id, teamA: undefined, teamB: undefined, venue: "all" })}
                            className={`flex min-w-0 items-center gap-2 rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-analytics-signal ${data.fixture?.fixture_id === m.fixture_id ? "border-analytics-signal bg-analytics-signal/10" : "border-analytics-line bg-analytics-panel-strong hover:border-analytics-signal/60"}`}
                          >
                            <div className="min-w-0 flex-1">
                              <span className="block break-words text-sm font-bold">{m.home_team_name} vs. {m.away_team_name}</span>
                              <span className="text-xs text-analytics-muted">{when(m.kickoff_at)}</span>
                            </div>
                            <ChevronRight className="size-4 shrink-0 text-analytics-signal" aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                  {data.requestedFixtureUnavailable && (
                    <p role="status" className="mt-3 text-sm text-analytics-muted">
                      El partido seleccionado ya no está disponible como próximo encuentro. Mostramos la comparación general.
                    </p>
                  )}
                  <section className={panel + " mt-5"}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className={sectionLabel}>Comparativa directa</p>
                        <h2 className="mt-1 font-sans text-xl font-extrabold tracking-tight sm:text-2xl">
                          {data.fixture ? "Comparación previa al partido" : "Comparación de equipos"}
                        </h2>
                      </div>
                      {data.fixture && (
                        <button className="text-sm font-bold text-analytics-signal underline underline-offset-2" onClick={() => update({ fixture: undefined })}>
                          Comparación libre
                        </button>
                      )}
                    </div>
                    {data.teams.length < 2 ? (
                      <p className="mt-4 text-sm text-analytics-muted">Todavía no hay información suficiente para comparar dos equipos.</p>
                    ) : (
                      <>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          {(["a", "b"] as const).map((side) => (
                            <label key={side} className="min-w-0 text-xs font-semibold text-analytics-muted">
                              {side === "a" ? "Equipo A" : "Equipo B"}
                              <select
                                className={control + " mt-1.5"}
                                value={data[side]?.team.id ?? ""}
                                onChange={(e) =>
                                  update({
                                    teamA: side === "a" ? Number(e.target.value) : data.a?.team.id,
                                    teamB: side === "b" ? Number(e.target.value) : data.b?.team.id,
                                    fixture: undefined,
                                  })
                                }
                              >
                                {data.teams
                                  .filter((t) => t.id !== data[side === "a" ? "b" : "a"]?.team.id)
                                  .map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                              </select>
                            </label>
                          ))}
                        </div>
                        {data.a && data.b && <Comparison data={data} />}
                      </>
                    )}
                  </section>
                  {data.a && data.b && (
                    <section className={panel + " mt-5"}>
                      <p className={sectionLabel}>Historial cruzado</p>
                      <h2 className="mt-1 font-sans text-xl font-extrabold tracking-tight sm:text-2xl">Enfrentamientos directos</h2>
                      <p className="mt-1 text-sm text-analytics-muted">Historial de esta competición y temporada seleccionada, sin filtro de localía.</p>
                      {data.h2h.length ? (
                        <GameList games={data.h2h} name={data.a.team.name} />
                      ) : (
                        <p className="mt-4 text-sm text-analytics-muted">No tenemos enfrentamientos directos confirmados entre estos equipos en el historial seleccionado.</p>
                      )}
                    </section>
                  )}
                </>
              ) : (
                <section className="mt-6" aria-labelledby="radar-title">
                  <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className={sectionLabel}>Rankings descriptivos</p>
                      <h2 id="radar-title" className="mt-1 flex items-center gap-2 font-sans text-xl font-extrabold tracking-tight sm:text-2xl">
                        <TrendingUp className="size-5 text-analytics-signal" aria-hidden="true" /> Radar Analytics
                      </h2>
                      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-analytics-muted">
                        {filters.window} encuentros disponibles por equipo · muestra completa para cada ranking. Selecciona un equipo para abrir el comparador.
                      </p>
                    </div>
                    <span className="rounded-full border border-analytics-signal/30 bg-analytics-signal/10 px-3 py-1.5 text-xs font-semibold text-analytics-signal">Histórico · {day(data.coverage.last)}</span>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    {data.radar.map((metric, metricIndex) => {
                      const max = Math.max(...metric.entries.map((entry) => entry.value), 0);
                      return (
                        <article key={metric.id} className={panel}>
                          <div className="flex items-start justify-between gap-3 border-b border-analytics-line pb-3">
                            <div className="min-w-0">
                              <p className="font-mono text-[10px] font-bold tracking-widest text-analytics-signal">MÉTRICA {String(metricIndex + 1).padStart(2, "0")}</p>
                              <h3 className="mt-1 font-sans text-base font-extrabold leading-tight tracking-tight">{metric.label}</h3>
                              <p className="mt-1 text-xs text-analytics-muted">{metric.unit === "%" ? "Frecuencia de encuentros" : metric.unit}</p>
                            </div>
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-analytics-line bg-analytics-panel-strong text-analytics-signal">
                              <BarChart3 className="size-4" aria-hidden="true" />
                            </span>
                          </div>
                          {metric.entries.length === 0 ? (
                            <div className="mt-4 rounded-xl border border-dashed border-analytics-line bg-analytics-bg/50 p-4">
                              <p className="text-sm text-analytics-muted">Muestra insuficiente para este indicador.</p>
                            </div>
                          ) : (
                            <div className="mt-2 divide-y divide-analytics-line/70">
                              {metric.entries.map((entry, i) => (
                                <button
                                  type="button"
                                  key={entry.team.id}
                                  onClick={() => {
                                    setTab("compare");
                                    update({ teamA: entry.team.id, teamB: undefined, fixture: undefined });
                                  }}
                                  className="group grid w-full min-w-0 grid-cols-[22px_minmax(0,1fr)_auto] items-center gap-x-2 gap-y-2 rounded-lg px-1 py-3 text-left transition-colors hover:bg-analytics-panel-strong focus-visible:outline-2 focus-visible:outline-analytics-signal"
                                >
                                  <span className="font-mono text-xs text-analytics-muted tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                                  <span className="min-w-0">
                                    <span className="block break-words text-sm font-semibold group-hover:text-analytics-signal">{entry.team.name}</span>
                                    <span className="mt-0.5 block text-[11px] text-analytics-muted">{entry.sample} partidos · hasta {day(entry.last)}</span>
                                  </span>
                                  <span className="font-sans text-lg font-extrabold text-analytics-signal tabular-nums">
                                    {fmt(entry.value, 2)}{metric.unit === "%" ? "%" : ""}
                                  </span>
                                  {metric.entries.length > 1 && (
                                    <span aria-hidden="true" className="col-span-full ml-[30px] h-1 overflow-hidden rounded-full bg-analytics-line/50">
                                      <span className="block h-full rounded-full bg-analytics-signal/70 transition-[width]" style={{ width: `${max > 0 ? (entry.value / max) * 100 : 0}%` }} />
                                    </span>
                                  )}
                                </button>
                              ))}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-analytics-muted">
                    Rankings descriptivos del archivo, no posiciones oficiales, recomendaciones de apuestas ni probabilidades de resultados futuros. Cambia la condición a local o visitante para estudiar ese rendimiento.
                  </p>
                </section>
              )}

              <section className="mt-5 rounded-2xl border border-analytics-line bg-analytics-panel/60 p-4 text-xs leading-relaxed text-analytics-muted sm:p-5">
                <h2 className="flex items-center gap-2 font-sans text-sm font-extrabold text-analytics-ink">
                  <Info className="size-4 text-analytics-signal" aria-hidden="true" /> Fuente y metodología
                </h2>
                <p className="mt-2">
                  {data.source} {data.methodology} Los archivos pueden omitir jornadas; una racha termina al agotarse el historial disponible y puede ser mayor en la realidad.
                </p>
                <p className="mt-2">
                  Archivo consultado el {data.archive?.retrieved ?? "No disponible"}; último marcador {day(data.coverage.last)}. Los indicadores describen el pasado; no predicen el resultado futuro.
                </p>
                {data.archive && (
                  <div className="mt-3 space-y-2 border-t border-analytics-line pt-3">
                    <p>
                      Fuentes: <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noreferrer" className="font-semibold text-analytics-signal underline underline-offset-2">CC0 1.0</a>
                      {data.archive.license !== "CC0-1.0" && <> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="font-semibold text-analytics-signal underline underline-offset-2">CC BY 4.0</a> · Datos: <a href="https://jingbifen.net" target="_blank" rel="noreferrer" className="font-semibold text-analytics-signal underline underline-offset-2">Jingbifen (jingbifen.net)</a>. Fechas convertidas de Beijing a la jornada europea; nombres normalizados y registros repetidos excluidos.</>}
                      · datos de archivo, no de la API de resultados en vivo.
                    </p>
                    {data.archive.sources.map((src) => (
                      <p key={`${src.repo}/${src.path}/${src.blob}`} className="break-words">
                        <a target="_blank" rel="noreferrer" href={`https://github.com/${src.repo}/blob/${src.license ? "HEAD" : "master"}/${src.path}`} className="text-analytics-signal underline underline-offset-2">{src.repo} / {src.path}</a> · {src.rows} marcadores incorporados de {src.totalEntries} registros {src.license ? "de la competición; CC BY 4.0" : "del archivo; CC0"}
                      </p>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}

function MatchHub({data,onFixture}:{data:Analysis;onFixture:(id:number)=>void}) {
  return <section className={panel+" mt-5"}>
    <p className={sectionLabel}>{data.upcoming.length ? "Match Center" : "Data Lab"}</p>
    <h2 className="mt-1 font-display text-3xl">{data.upcoming.length ? "Próximos encuentros disponibles" : "Explora las tendencias históricas"}</h2>
    {data.upcoming.length ? <div className="mt-3 grid gap-2 sm:grid-cols-2">{data.upcoming.slice(0,6).map(m=><button key={m.fixture_id} type="button" onClick={()=>onFixture(m.fixture_id)} className="rounded-xl border border-analytics-line p-3 text-left hover:bg-analytics-panel-strong"><span className="block text-xs text-analytics-muted">{when(m.kickoff_at)}</span><strong className="block break-words">{m.home_team_name} vs. {m.away_team_name}</strong><span className="text-xs text-analytics-signal">Abrir análisis histórico →</span></button>)}</div> : <p className="mt-2 text-sm text-analytics-muted">No hay próximos encuentros en esta consulta. Esto no confirma que no haya partidos programados. El radar y el comparador siguen disponibles.</p>}
    <div className="mt-4 grid gap-2 sm:grid-cols-3">{data.radar.filter(m=>["over25","btts","clean"].includes(m.id)&&m.entries.length).map(m=>{const e=m.entries[0];return <article key={m.id} className="rounded-xl border border-analytics-line bg-analytics-panel-strong p-3"><p className="text-xs font-semibold">{m.label}</p><p className="mt-2 font-display text-4xl text-analytics-signal">{fmt(e.value)}%</p><p className="break-words font-bold">{e.team.name}</p><p className="text-xs text-analytics-muted">{e.sample} partidos · hasta {day(e.last)}</p></article>})}</div>
    <p className="mt-3 text-xs text-analytics-muted">Hallazgos del archivo seleccionado; no son pronósticos.</p>
  </section>;
}

function VisualDashboard({ data, onTeam }: { data: Analysis; onTeam: (id: number) => void }) {
  const metrics = data.radar.filter(m => m.entries.length > 0);
  const [selected, setSelected] = useState("");
  const metric = metrics.find(m => m.id === selected) ?? metrics[0];
  if (!metric) return null;
  const max = metric.unit === "%" ? 100 : Math.max(1, ...metric.entries.map(e => e.value));
  return <section className={panel + " mt-5"} aria-label="Panel gráfico histórico">
    <p className={sectionLabel}>Centro de inteligencia deportiva</p>
    <h2 className="mt-1 font-display text-3xl">Tendencias del archivo</h2>
    <p className="text-xs text-analytics-muted">Frecuencias observadas, no pronósticos · corte {day(data.coverage.last)}</p>
    <label className="mt-4 block text-xs font-semibold">Indicador
      <select className={control + " mt-1"} value={metric.id} onChange={e => setSelected(e.target.value)}>
        {metrics.map(m => <option key={m.id} value={m.id}>{m.label}</option>)}
      </select>
    </label>
    <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
      <div className="rounded-xl border border-analytics-line bg-analytics-panel-strong p-4">
        <p className="text-xs text-analytics-muted">Primer equipo del ranking</p>
        <p className="mt-2 break-words font-display text-2xl">{metric.entries[0].team.name}</p>
        <p className="mt-2 font-display text-5xl text-analytics-signal tabular-nums">{fmt(metric.entries[0].value,2)}{metric.unit === "%" ? "%" : ""}</p>
        <p className="mt-2 text-xs text-analytics-muted">{metric.entries[0].sample} partidos · {metric.label}</p>
      </div>
      <div className="space-y-3">
        {metric.entries.slice(0,5).map((e,i) => <button key={e.team.id} type="button" onClick={() => onTeam(e.team.id)} className="block w-full min-w-0 rounded-lg p-1 text-left hover:bg-analytics-panel-strong focus-visible:outline-2 focus-visible:outline-analytics-signal">
          <span className="flex items-baseline justify-between gap-2 text-sm"><span className="min-w-0 break-words font-semibold">{e.team.name}</span><strong className="shrink-0 tabular-nums">{fmt(e.value,2)}{metric.unit === "%" ? "%" : ""}</strong></span>
          <span className="mt-1 block h-5 overflow-hidden rounded bg-analytics-panel-strong"><span className={"block h-full rounded " + (i===0 ? "bg-analytics-signal" : "bg-analytics-gold")} style={{width: Math.max(0,Math.min(100,e.value/max*100))+"%"}} /></span>
          <span className="text-[11px] text-analytics-muted">{e.sample} partidos</span>
        </button>)}
        <p className="text-xs text-analytics-muted">Escala: 0 a {fmt(max,2)}{metric.unit === "%" ? "%" : ""}. Selecciona un equipo para comparar.</p>
      </div>
    </div>
  </section>;
}

function GoalMatrix({summary,name}:{summary:Summary;name:string}) {
  if (!summary.games.length) return null;
  const games=[...summary.games].reverse();
  return <article className="min-w-0 rounded-xl border border-analytics-line p-3">
    <h3 className="break-words font-bold">{name} · goles por encuentro</h3>
    <div className="mt-3 grid grid-cols-5 gap-1">{games.map(g=>{const total=g.gf+g.ga;return <div key={g.id} title={g.opponent+" · "+g.gf+"-"+g.ga+" · "+day(g.date)} className="rounded p-2 text-center text-xs font-bold" style={{background:total>=3?"#098926":total===2?"#DE9300":total===1?"#CDE7D1":"#F0F3F0",color:total>=3?"#FFFFFF":"#0E1217"}}>{total}<span className="block text-[10px] font-normal">{g.gf}-{g.ga}</span></div>})}</div>
    <p className="mt-2 text-xs text-analytics-muted">Total de goles · marcador del equipo · antiguo a reciente. Verde: 3 o más; dorado: 2.</p>
    <p className="mt-2 text-xs">Under 2.5: {fmt(games.filter(g=>g.gf+g.ga<3).length/games.length*100)}% · Over 3.5: {fmt(games.filter(g=>g.gf+g.ga>=4).length/games.length*100)}% · n={games.length}</p>
  </article>;
}

function ResultDonut({summary,name}:{summary:Summary;name:string}) {
  if (!summary.sample) return null;
  const parts=[summary.wins,summary.draws,summary.losses];
  const colors=["#098926","#DE9300","#0E1217"];
  let offset=0;
  return <article className="min-w-0 rounded-xl border border-analytics-line p-3">
    <h3 className="break-words font-bold">{name}</h3>
    <svg viewBox="0 0 140 140" className="mx-auto w-full max-w-40" role="img" aria-label={name+": "+parts.join(", ")+" ganados, empatados, perdidos"}>
      {parts.map((n,i)=>{const length=n/summary.sample*100;const start=offset;offset+=length;return <circle key={i} cx="70" cy="70" r="51" pathLength="100" fill="none" stroke={colors[i]} strokeWidth="15" strokeDasharray={length+" "+(100-length)} strokeDashoffset={-start} transform="rotate(-90 70 70)"/>})}
      <text x="70" y="69" textAnchor="middle" fontSize="23" fontWeight="bold" fill="currentColor">{fmt(summary.winRate)}%</text><text x="70" y="85" textAnchor="middle" fontSize="10" fill="currentColor">Victorias</text>
    </svg>
    <p className="text-center text-xs">G {parts[0]} · E {parts[1]} · P {parts[2]} · n={summary.sample}</p>
  </article>;
}

function Comparison({ data }: { data: Analysis }) {
  const a = data.a!,
    b = data.b!,
    s = a.summary,
    t = b.summary;
  const count = (v: number, n: number) => (n ? String(v) : "—");
  const metrics: [string, number | null, number | null, string?][] = [
    ["Puntos por partido", s.pointsAvg, t.pointsAvg],
    ["Victorias", s.winRate, t.winRate, "%"],
    ["Goles a favor por partido", s.gfAvg, t.gfAvg],
    ["Goles en contra por partido", s.gaAvg, t.gaAvg],
    ["Porterías a cero", s.cleanSheetRate, t.cleanSheetRate, "%"],
    ["Partidos con gol anotado", s.scoringRate, t.scoringRate, "%"],
    ["Partidos sin perder", s.unbeatenRate, t.unbeatenRate, "%"],
    ["Más de 2.5 goles", s.over25Rate, t.over25Rate, "%"],
    ["Más de 1.5 goles", s.over15Rate, t.over15Rate, "%"],
    ["Ambos equipos anotan", s.bothScoredRate, t.bothScoredRate, "%"],
    ["Empates", s.drawRate, t.drawRate, "%"],
    ["Victorias como local", s.homeWinRate, t.homeWinRate, "%"],
    ["Victorias como visitante", s.awayWinRate, t.awayWinRate, "%"],
  ];

  return (
    <>
      <div className="mt-5 grid grid-cols-2 gap-2"><ResultDonut summary={s} name={a.team.name}/><ResultDonut summary={t} name={b.team.name}/></div>
      <div className="mt-3 grid gap-2 md:grid-cols-2"><GoalMatrix summary={s} name={a.team.name}/><GoalMatrix summary={t} name={b.team.name}/></div>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {[a, b].map(({ team, summary: x }, i) => (
          <article key={team.id} className={`min-w-0 rounded-2xl border bg-analytics-panel-strong p-4 sm:p-5 ${i ? "border-analytics-gold/50" : "border-analytics-signal/50"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`rounded-full border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest ${i ? "border-analytics-gold/50 text-analytics-gold" : "border-analytics-signal/50 text-analytics-signal"}`}>
                Equipo {i ? "B" : "A"}
              </span>
              <span className="text-[11px] text-analytics-muted">Muestra: {x.sample}/{x.requested} · {x.totalAvailable} disponibles</span>
            </div>
            <h3 className="mt-3 break-words font-sans text-xl font-extrabold tracking-tight sm:text-2xl">{team.name}</h3>
            <p className="mt-1 text-xs text-analytics-muted">{day(x.first)} – {day(x.last)}</p>
            {x.sample < x.requested && <p className="mt-2 text-xs font-semibold text-analytics-muted">Historial insuficiente para la ventana completa.</p>}

            <dl className="mt-4 grid grid-cols-3 gap-2 border-y border-analytics-line py-4">
              <div className="min-w-0">
                <dt className="text-[10px] leading-tight text-analytics-muted">Puntos / partido</dt>
                <dd className={`mt-1 font-sans text-2xl font-extrabold tabular-nums ${i ? "text-analytics-gold" : "text-analytics-signal"}`}>{fmt(x.pointsAvg, 2)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] leading-tight text-analytics-muted">Victorias</dt>
                <dd className="mt-1 font-sans text-2xl font-extrabold tabular-nums">{x.winRate === null ? "—" : `${fmt(x.winRate)}%`}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] leading-tight text-analytics-muted">Dif. de goles</dt>
                <dd className="mt-1 font-sans text-2xl font-extrabold tabular-nums">{count(x.goalDifference, x.sample)}</dd>
              </div>
            </dl>

            <FormSparkline games={x.games} name={team.name} side={i ? "b" : "a"} />

            <div className="mt-4">
              <p className="text-[11px] font-semibold text-analytics-muted">Forma reciente · más reciente primero</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {x.games.length ? (
                  x.games.map((g) => (
                    <span
                      key={g.id}
                      title={`${g.opponent}, ${g.gf}-${g.ga}`}
                      aria-label={`${g.result === "G" ? "Ganado" : g.result === "E" ? "Empatado" : "Perdido"} contra ${g.opponent}, ${g.gf}-${g.ga}`}
                      className={`flex size-7 items-center justify-center rounded-md text-xs font-extrabold text-analytics-result-ink ${g.result === "G" ? "bg-analytics-win" : g.result === "E" ? "bg-analytics-draw" : "bg-analytics-loss"}`}
                    >
                      {g.result}
                    </span>
                  ))
                ) : (
                  <span className="rounded-lg border border-dashed border-analytics-line px-3 py-2 text-sm text-analytics-muted">Sin partidos</span>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
      <p className="mt-3 text-xs text-analytics-muted">G = ganado · E = empatado · P = perdido · más reciente primero.</p>

      <div className="mt-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="font-sans text-base font-extrabold tracking-tight">Comparativa por indicador</h3>
          <span className="text-[10px] font-bold uppercase tracking-widest text-analytics-muted">A · B</span>
        </div>
        <div className="space-y-5">
          {metrics.map(([label, x, y, suffix]) => <Metric key={label} label={label} a={x} b={y} suffix={suffix} />)}
        </div>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {[a, b].map(({ team, summary: x }, i) => (
          <section key={team.id} className="min-w-0 rounded-xl border border-analytics-line bg-analytics-panel-strong p-4">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className={`size-2 rounded-full ${i ? "bg-analytics-gold" : "bg-analytics-signal"}`} />
              <h3 className="break-words font-sans font-extrabold">{team.name}</h3>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
              {[
                ["Ganados", count(x.wins, x.sample)],
                ["Empatados", count(x.draws, x.sample)],
                ["Perdidos", count(x.losses, x.sample)],
                ["Goles anotados", count(x.gf, x.sample)],
                ["Goles recibidos", count(x.ga, x.sample)],
                ["Diferencia", count(x.goalDifference, x.sample)],
                ["Ambos anotaron", count(x.bothScored, x.sample)],
                ["Sin marcar", count(x.failedToScore, x.sample)],
                ["Racha de victorias", count(x.winStreak, x.sample)],
                ["Racha sin derrota", count(x.unbeatenStreak, x.sample)],
                ["Racha anotando", count(x.scoringStreak, x.sample)],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0 border-b border-analytics-line/60 pb-2">
                  <dt className="text-xs text-analytics-muted">{k}</dt>
                  <dd className="mt-0.5 font-sans text-lg font-extrabold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 rounded-lg border border-analytics-line bg-analytics-bg/60 p-3 text-xs leading-relaxed text-analytics-muted">
              <strong className="text-analytics-ink">Parciales:</strong> {x.halfSample}/{x.sample} partidos con marcador al descanso.
              {x.halfSample ? <p className="mt-1">Gol en primera mitad: {fmt(x.firstHalfGoalRate)}% · Gol en segunda mitad: {fmt(x.secondHalfGoalRate)}%</p> : <p className="mt-1">Sin parciales confirmados.</p>}
            </div>
            <div className="mt-3 text-xs leading-relaxed text-analytics-muted">
              Local: {x.home.sample} partidos ({x.home.wins}G / {x.home.draws}E / {x.home.losses}P) · Visitante: {x.away.sample} partidos ({x.away.wins}G / {x.away.draws}E / {x.away.losses}P)
            </div>
          </section>
        ))}
      </div>

      <section className="mt-5 rounded-xl border border-analytics-signal/30 bg-analytics-signal/5 p-4">
        <h3 className="flex items-center gap-2 font-sans font-extrabold">
          <Activity className="size-4 text-analytics-signal" aria-hidden="true" /> Lectura de los datos
        </h3>
        <div className="mt-2 space-y-2 text-sm leading-relaxed text-analytics-muted">
          <p>{interpret(a.team.name, s, b.team.name, t)}</p>
          {[a, b].map(({ team, summary: x }) =>
            x.previous ? (
              <p key={team.id}>
                {team.name}: {fmt(x.pointsAvg, 2)} puntos por partido en los últimos {x.sample}, frente a {fmt(x.previous.pointsAvg, 2)} en los {x.previous.sample} anteriores.
              </p>
            ) : null,
          )}
          {(!s.previous || !t.previous) && (
            <p className="text-xs">La evolución frente al periodo anterior solo se muestra cuando existen dos ventanas completas del mismo tamaño.</p>
          )}
        </div>
      </section>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {[a, b].map((x) => (
          <section key={x.team.id} className="min-w-0">
            <h3 className="break-words font-sans font-extrabold">Últimos partidos de {x.team.name}</h3>
            <GameList games={x.summary.games} name={x.team.name} />
          </section>
        ))}
      </div>
    </>
  );
}

function FormSparkline({ games, name, side }: { games: Game[]; name: string; side: "a" | "b" }) {
  if (games.length < 2) return null;
  const values = [...games].reverse().map((g) => (g.result === "G" ? 3 : g.result === "E" ? 1 : 0));
  const width = 260;
  const height = 64;
  const pad = 6;
  const points = values.map((value, index) => {
    const x = pad + (index / (values.length - 1)) * (width - pad * 2);
    const y = height - pad - (value / 3) * (height - pad * 2);
    return `${x},${y}`;
  });
  const last = points.at(-1)?.split(",").map(Number);

  return (
    <figure className={`mt-4 ${side === "a" ? "text-analytics-signal" : "text-analytics-gold"}`}>
      <svg viewBox={`0 0 ${width} ${height}`} className="h-16 w-full" role="img" aria-label={`Puntos por encuentro de ${name}, del más antiguo al más reciente: ${values.join(", ")}`}>
        <line x1={pad} x2={width - pad} y1={height - pad} y2={height - pad} className="stroke-analytics-line" strokeWidth="1" />
        <line x1={pad} x2={width - pad} y1={height / 2} y2={height / 2} className="stroke-analytics-line" strokeWidth="1" strokeDasharray="3 5" />
        <polyline points={points.join(" ")} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {last && <circle cx={last[0]} cy={last[1]} r="4" fill="currentColor" />}
      </svg>
      <figcaption className="mt-1 flex items-center justify-between gap-2 text-[10px] text-analytics-muted">
        <span>Puntos por encuentro</span>
        <span>Más antiguo → reciente</span>
      </figcaption>
    </figure>
  );
}

function Metric({ label, a, b, suffix = "" }: { label: string; a: number | null; b: number | null; suffix?: string }) {
  const comparable = a !== null && b !== null;
  const max = Math.max(a ?? 0, b ?? 0, 1);
  return (
    <div>
      <div className="mb-2 grid grid-cols-[52px_minmax(0,1fr)_52px] items-center gap-2 text-xs sm:grid-cols-[80px_minmax(0,1fr)_80px] sm:text-sm">
        <span className="font-extrabold text-analytics-signal tabular-nums">{fmt(a, 2)}{a === null ? "" : suffix}</span>
        <span className="break-words text-center leading-tight text-analytics-muted">{label}</span>
        <span className="text-right font-extrabold text-analytics-gold tabular-nums">{fmt(b, 2)}{b === null ? "" : suffix}</span>
      </div>
      {comparable ? (
        <div aria-hidden="true" className="grid grid-cols-2 gap-1.5">
          <div className="flex h-1.5 justify-end rounded-full bg-analytics-line/50">
            <div className="rounded-full bg-analytics-signal" style={{ width: `${((a ?? 0) / max) * 100}%` }} />
          </div>
          <div className="flex h-1.5 rounded-full bg-analytics-line/50">
            <div className="rounded-full bg-analytics-gold" style={{ width: `${((b ?? 0) / max) * 100}%` }} />
          </div>
        </div>
      ) : (
        <p className="text-center text-[10px] text-analytics-muted">Sin datos comparables para ambos equipos.</p>
      )}
    </div>
  );
}

function interpret(an: string, a: Summary, bn: string, b: Summary) {
  if (!a.sample || !b.sample)
    return "No existen suficientes resultados de ambos equipos para una comparación estadística.";
  if (a.sample !== b.sample || a.sample < a.requested || b.sample < b.requested)
    return `Muestras parciales: ${an} (${a.sample} partidos) y ${bn} (${b.sample}). Consulta los promedios con cautela; no son ventanas completas equivalentes.`;
  const first = (a.pointsAvg ?? 0) > (b.pointsAvg ?? 0);
  if (a.pointsAvg === b.pointsAvg)
    return `Ambos equipos registran ${fmt(a.pointsAvg, 2)} puntos por partido dentro de la muestra de ${a.sample} encuentros. Sus perfiles de goles y porterías a cero permiten ampliar la comparación.`;
  return `${first ? an : bn} registra más puntos por encuentro en esta ventana de ${a.sample} partidos (${fmt(first ? a.pointsAvg : b.pointsAvg, 2)} frente a ${fmt(first ? b.pointsAvg : a.pointsAvg, 2)}). Es una diferencia observada, no una predicción del próximo encuentro.`;
}

function GameList({ games, name }: { games: Game[]; name: string }) {
  if (!games.length)
    return <p className="mt-3 rounded-xl border border-dashed border-analytics-line p-4 text-sm text-analytics-muted">Sin resultados confirmados.</p>;
  return (
    <ul className="mt-3 divide-y divide-analytics-line overflow-hidden rounded-xl border border-analytics-line bg-analytics-panel-strong">
      {games.map((g) => (
        <li key={g.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3 text-sm">
          <div className="min-w-0">
            <p className="break-words font-semibold">{g.opponent}</p>
            <p className="mt-0.5 text-xs text-analytics-muted">{day(g.date)} · {g.venue === "home" ? "Local" : "Visitante"}</p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="font-sans text-lg font-extrabold tabular-nums" aria-label={`Marcador desde la perspectiva de ${name}: ${g.gf} a ${g.ga}`}>
              {g.gf}–{g.ga}
            </span>
            <span className={`flex size-7 items-center justify-center rounded-md text-xs font-extrabold text-analytics-result-ink ${g.result === "G" ? "bg-analytics-win" : g.result === "E" ? "bg-analytics-draw" : "bg-analytics-loss"}`}>
              {g.result}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
