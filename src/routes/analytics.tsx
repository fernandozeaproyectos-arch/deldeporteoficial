import { createFileRoute, Link } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useState } from "react";
import {
  Activity,
  Archive,
  ArrowUpRight,
  BarChart3,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  GitCompareArrows,
  Info,
  TrendingUp,
} from "lucide-react";
import { leagueLogo } from "@/lib/football-leagues";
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
  type Baseline,
  GOAL_LINES,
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
const LATEST_CUT = Math.max(...Object.values(ARCHIVE_COVERAGE).map((c) => Date.parse(c.last)));
/** An archive more than four months behind the newest one is flagged, not hidden. */
const isStale = (league: number) =>
  !!ARCHIVE_COVERAGE[league] &&
  LATEST_CUT - Date.parse(ARCHIVE_COVERAGE[league].last) > 120 * 86_400_000;
/** Sequential brand-green scale for heat maps; 0–100 intensity. */
const heat = (value: number) => ({
  background: `color-mix(in srgb, #098926 ${value > 90 ? 100 : Math.round(4 + value * 0.9)}%, #FFFFFF)`,
  color: value > 90 ? "#FFFFFF" : "#0E1217",
});
const sectionLabel = "text-[11px] font-extrabold uppercase tracking-[0.18em] text-analytics-signal";

/** Portal logos are keyed by its own league ids; only Colombia differs in the archive. */
const logoFor = (league: number) => leagueLogo(league === 239 ? 242 : league);

function LeagueLogo({ league, className = "size-5" }: { league: number; className?: string }) {
  return (
    <img
      key={league}
      src={logoFor(league)}
      alt=""
      loading="lazy"
      decoding="async"
      onError={(e) => { e.currentTarget.style.visibility = "hidden"; }}
      className={`analytics-pop shrink-0 object-contain ${className}`}
    />
  );
}

const LeagueContext = createContext<{ league: number; change: (league: number) => void }>({ league: 2, change: () => {} });

/** Visible competition label that doubles as a native selector in every block. */
function LeagueSwitch() {
  const { league, change } = useContext(LeagueContext);
  return (
    <span className="relative inline-flex min-h-9 max-w-full items-center gap-2 rounded-full border border-analytics-signal bg-white py-1 pl-2 pr-2.5 text-xs font-bold text-[#0E1217] transition-shadow hover:shadow-[0_0_0_3px_rgb(9_137_38/0.18)] focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-analytics-gold">
      <LeagueLogo league={league} className="size-6" />
      <span aria-hidden="true" className="truncate">{ANALYTICS_LEAGUES.find((l) => l.id === league)?.name}</span>
      <ChevronDown className="size-4 shrink-0 text-analytics-signal" aria-hidden="true" />
      <select
        aria-label="Cambiar competición"
        value={league}
        onChange={(e) => change(Number(e.target.value))}
        className="absolute inset-0 size-full cursor-pointer text-base opacity-0"
      >
        {ANALYTICS_LEAGUES.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select>
    </span>
  );
}

function BlockLabel({ children, gold = false }: { children: string; gold?: boolean }) {
  return (
    <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-2">
      <LeagueSwitch />
      <p className={gold ? sectionLabel.replace("text-analytics-signal", "text-analytics-gold") : sectionLabel}>{children}</p>
    </div>
  );
}

/** Counts up to a figure; assistive technology and reduced motion get the final value. */
function CountUp({ value, digits = 0 }: { value: number; digits?: number }) {
  const [shown, setShown] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setShown(value);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 900));
      setShown(t === 1 ? value : value * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <>
      <span aria-hidden="true">{fmt(shown, digits)}</span>
      <span className="sr-only">{fmt(value, digits)}</span>
    </>
  );
}

/** Decorative pitch: drawn once per competition, then rests. */
function HeroPitch() {
  return (
    <svg aria-hidden="true" viewBox="0 0 520 260" preserveAspectRatio="xMaxYMid slice" className="analytics-pitch pointer-events-none !absolute inset-y-0 right-0 h-full w-full opacity-35 md:w-1/2 md:opacity-80">
      <g fill="none" stroke="#098926" strokeWidth="2">
        <rect pathLength="1" x="20" y="16" width="480" height="228" rx="4" />
        <path pathLength="1" d="M260 16V244" />
        <circle pathLength="1" cx="260" cy="130" r="42" />
        <path pathLength="1" d="M500 62H416V198H500M500 98H464V162H500" />
        <path pathLength="1" d="M20 62H104V198H20M20 98H56V162H20" />
      </g>
      <path className="analytics-shot" pathLength="1" d="M150 200Q300 20 496 122" fill="none" stroke="#DE9300" strokeWidth="2.5" />
      <circle className="analytics-ball" r="7" fill="#FFFFFF" />
      <circle className="analytics-goal" cx="496" cy="122" r="12" fill="none" stroke="#DE9300" strokeWidth="2.5" />
    </svg>
  );
}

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
    // Keep the page height (and scroll) while another competition loads.
    placeholderData: keepPreviousData,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const data = q.data;
  const changeLeague = (league: number) =>
    update({ league, season: undefined, teamA: undefined, teamB: undefined, fixture: undefined });

  return (
    <LeagueContext.Provider value={{ league: filters.league, change: changeLeague }}>
    <div className="min-h-screen">
      <SiteHeader />
      <main className="min-w-0 bg-analytics-bg text-analytics-ink">
        <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-7">
          <section className="analytics-console analytics-rise relative overflow-hidden rounded-2xl border border-analytics-line px-4 py-5 sm:px-7 sm:py-6">
            <HeroPitch key={filters.league} />
            <div className="relative grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-analytics-gold/60 bg-analytics-gold/10 text-analytics-gold">
                    <Activity className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-extrabold tracking-tight">DelDeporte Analytics</p>
                      <span className="rounded-full border border-analytics-gold/60 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-analytics-gold">
                        Beta
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-analytics-muted">Fútbol · inteligencia de archivo</p>
                  </div>
                </div>
                <h1 className="mt-5 max-w-3xl font-display text-4xl font-normal leading-none tracking-wide sm:text-6xl">
                  Inteligencia avanzada <span className="text-analytics-gold">detrás de cada jugada.</span>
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
                  className="flex items-center gap-1.5 rounded-full border border-analytics-signal bg-analytics-signal px-3 py-2 text-xs font-bold text-analytics-signal-ink transition-colors hover:bg-analytics-signal/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal"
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
                      changeLeague(l.id);
                    }}
                    className={`group flex min-w-0 flex-col justify-start rounded-xl border px-3 py-3 text-left motion-safe:transition-all motion-safe:hover:-translate-y-1 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal ${active ? "border-analytics-signal bg-analytics-signal/10" : "border-analytics-line bg-analytics-panel hover:border-analytics-signal/60 hover:bg-analytics-panel-strong"}`}
                  >
                    <span className="flex flex-col items-start gap-2 sm:flex-row sm:items-center sm:gap-3">
                      <span className={`flex size-14 shrink-0 items-center justify-center rounded-lg border bg-white p-1.5 motion-safe:transition-transform motion-safe:group-hover:scale-110 ${active ? "border-analytics-signal" : "border-analytics-line"}`}>
                        <LeagueLogo league={l.id} className="size-full" />
                      </span>
                      <span className="min-w-0">
                        <span className="block break-words text-sm font-bold leading-tight">{l.name}</span>
                        <span className="mt-1 block text-xs text-analytics-muted">{l.region}</span>
                      </span>
                    </span>
                    {ARCHIVE_COVERAGE[l.id] && (
                      <span className="mt-2 block w-full border-t border-analytics-line/70 pt-2 text-[11px] font-medium text-analytics-muted">
                        Hasta {day(ARCHIVE_COVERAGE[l.id].last + "T12:00:00Z")}
                        {isStale(l.id) && (
                          <span className="mt-1 flex items-center gap-1.5 font-semibold text-analytics-ink">
                            <span aria-hidden="true" className="size-1.5 rounded-full bg-analytics-gold" /> Archivo antiguo
                          </span>
                        )}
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
            <div key={data.league.id} aria-busy={q.isPlaceholderData} className={`analytics-blocks transition-opacity ${q.isPlaceholderData ? "opacity-50" : ""}`}>
              {tab === "trends" && <MatchHub data={data} onFixture={id => { setTab("compare"); update({fixture:id,teamA:undefined,teamB:undefined,venue:"all"}); }} />}
              {tab === "trends" && data.baseline?.matches > 0 && <LeagueProfile baseline={data.baseline} name={data.league.name} last={data.coverage.last} />}
              {tab === "trends" && <VisualDashboard data={data} onTeam={(id) => { setTab("compare"); update({teamA:id, teamB:undefined, fixture:undefined}); }} />}
              <section className="mt-6" aria-labelledby="coverage-title">
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <BlockLabel>Corte de información</BlockLabel>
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
                        <span aria-hidden="true" className="font-sans tabular-nums text-[10px] text-analytics-signal">0{index + 1}</span>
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
                        <BlockLabel>Comparativa directa</BlockLabel>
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
                      <BlockLabel>Historial cruzado</BlockLabel>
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
                      <BlockLabel>Rankings descriptivos</BlockLabel>
                      <h2 id="radar-title" className="mt-1 flex items-center gap-2 font-sans text-xl font-extrabold tracking-tight sm:text-2xl">
                        <TrendingUp className="size-5 text-analytics-signal" aria-hidden="true" /> Radar Analytics
                      </h2>
                      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-analytics-muted">
                        {filters.window} encuentros disponibles por equipo · muestra completa para cada ranking. Selecciona un equipo para abrir el comparador.
                      </p>
                    </div>
                    <span className="rounded-full border border-analytics-signal/30 bg-analytics-signal/10 px-3 py-1.5 text-xs font-semibold text-analytics-ink">Histórico · {day(data.coverage.last)}</span>
                  </div>
                  <div className="grid gap-3 md:grid-cols-2">
                    {data.radar.map((metric, metricIndex) => {
                      const max = Math.max(...metric.entries.map((entry) => entry.value), 0);
                      return (
                        <article key={metric.id} className={panel}>
                          <div className="flex items-start justify-between gap-3 border-b border-analytics-line pb-3">
                            <div className="min-w-0">
                              <p className="font-sans tabular-nums text-[10px] font-bold uppercase tracking-widest text-analytics-signal">Métrica {String(metricIndex + 1).padStart(2, "0")} · {data.league.name}</p>
                              <h3 className="mt-1 font-sans text-base font-extrabold leading-tight tracking-tight">{metric.label}</h3>
                              <p className="mt-1 text-xs text-analytics-muted">{metric.unit === "%" ? "Frecuencia de encuentros" : metric.unit}{metric.lowerIsBetter ? " · menos es mejor" : ""}{metric.leaders > 1 ? ` · ${metric.leaders} equipos empatados en el primer lugar` : ""}</p>
                            </div>
                            <span className="flex size-11 shrink-0 items-center justify-center rounded-lg border border-analytics-line bg-white p-1">
                              <LeagueLogo league={data.league.id} className="size-full" />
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
                                  <span className="font-sans tabular-nums text-xs text-analytics-muted tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                                  <span className="min-w-0">
                                    <span className="block break-words text-sm font-semibold group-hover:text-analytics-signal">{entry.team.name}</span>
                                    <span className="mt-0.5 block text-[11px] text-analytics-muted">{entry.sample} partidos · hasta {day(entry.last)}</span>
                                  </span>
                                  <span className="font-sans text-lg font-extrabold text-analytics-signal tabular-nums">
                                    {fmt(entry.value, 2)}{metric.unit === "%" ? "%" : ""}
                                  </span>
                                  {metric.entries.length > 1 && (
                                    <span aria-hidden="true" className="col-span-full ml-[30px] h-1 overflow-hidden rounded-full bg-analytics-line/50">
                                      <span className="analytics-grow block h-full rounded-full bg-analytics-signal/70" style={{ width: `${max > 0 ? (entry.value / max) * 100 : 0}%` }} />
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
                    Rankings descriptivos del archivo, no posiciones oficiales, recomendaciones de apuestas ni probabilidades de resultados futuros. Solo compiten equipos con partidos en la temporada más reciente de la selección. Cambia la condición a local o visitante para estudiar ese rendimiento.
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
                <p className="mt-2">
                  <strong className="text-analytics-ink">+18 · Juego responsable.</strong> Si apuestas, usa estos datos solo como contexto: no incluyen cuotas, lesiones ni alineaciones, y una muestra corta puede cambiar con un solo partido.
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
            </div>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
    </LeagueContext.Provider>
  );
}

function MatchHub({ data, onFixture }: { data: Analysis; onFixture: (id: number) => void }) {
  const base = data.baseline;
  const rates: Record<string, number | null | undefined> = {
    over25: base?.lines.find((l) => l.line === 2.5)?.rate,
    btts: base?.bothScoredRate,
    clean: base?.cleanSheetRate,
  };
  const phrase: Record<string, string> = {
    over25: "con más de 2.5 goles",
    btts: "con gol de ambos equipos",
    clean: "sin recibir gol",
  };
  const findings = data.radar.filter((m) => m.id in phrase && m.entries.length);
  return (
    <section className="analytics-console relative mt-5 min-w-0 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-6">
      <div>
        <BlockLabel gold>{data.upcoming.length ? "Match Center" : "Data Lab"}</BlockLabel>
        <h2 className="mt-1 font-display text-3xl font-normal tracking-wide sm:text-4xl">
          {data.upcoming.length ? "Próximos encuentros disponibles" : "Hallazgos del archivo"}
        </h2>
        {data.upcoming.length ? (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {data.upcoming.slice(0, 6).map((m) => (
              <button
                key={m.fixture_id}
                type="button"
                onClick={() => onFixture(m.fixture_id)}
                className="min-w-0 rounded-xl border border-analytics-line bg-analytics-panel-strong p-3 text-left transition-colors hover:border-analytics-gold focus-visible:outline-2 focus-visible:outline-analytics-gold"
              >
                <span className="block text-xs text-analytics-muted">{when(m.kickoff_at)}</span>
                <strong className="block break-words">{m.home_team_name} vs. {m.away_team_name}</strong>
                <span className="text-xs font-semibold text-analytics-gold">Abrir análisis histórico →</span>
              </button>
            ))}
          </div>
        ) : (
          <p className="mt-2 max-w-3xl text-sm text-analytics-muted">
            No hay próximos encuentros en esta consulta. Esto no confirma que no haya partidos programados: revisa el{" "}
            <Link to="/calendario" className="font-semibold text-analytics-gold underline underline-offset-2">calendario</Link>.
            El radar y el comparador siguen disponibles.
          </p>
        )}
        {findings.length ? (
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {findings.map((m) => {
              const e = m.entries[0];
              const rate = rates[m.id];
              return (
                <article key={m.id} className="min-w-0 rounded-xl border border-analytics-line bg-analytics-panel-strong p-4">
                  <p className="text-xs font-semibold text-analytics-muted">{m.label}</p>
                  <p className="mt-2 font-display text-5xl leading-none tabular-nums">
                    <CountUp value={Math.round((e.value * e.sample) / 100)} />
                    <span className="text-2xl text-analytics-muted"> de {e.sample}</span>
                  </p>
                  <p className="mt-2 break-words text-sm">
                    <strong>{e.team.name}</strong> {phrase[m.id]}.
                  </p>
                  <div aria-hidden="true" className="relative mt-3 h-2 rounded-full bg-analytics-line">
                    <span className="analytics-grow block h-full rounded-full bg-analytics-signal" style={{ width: `${e.value}%` }} />
                    {rate != null && <span className="absolute -top-1 h-4 w-0.5 bg-analytics-gold" style={{ left: `${rate}%` }} />}
                  </div>
                  <p className="mt-2 text-xs text-analytics-muted">
                    {fmt(e.value)}%{rate != null && <> · promedio del archivo {fmt(rate)}%</>}
                  </p>
                  <p className="mt-1 text-xs text-analytics-muted">
                    {m.leaders > 1 && `Empatado con ${m.leaders - 1} ${m.leaders === 2 ? "equipo" : "equipos"} más · `}hasta {day(e.last)}
                  </p>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 text-sm text-analytics-muted">Ningún equipo reúne la ventana completa con estos filtros. Prueba una ventana menor.</p>
        )}
        <p className="mt-3 text-xs text-analytics-muted">
          Línea dorada: promedio de la competición en el mismo archivo. Son conteos de partidos ya jugados, no pronósticos.
        </p>
      </div>
    </section>
  );
}

function LeagueProfile({ baseline: b, name, last }: { baseline: Baseline; name: string; last: string | null }) {
  const max = Math.max(1, ...b.scores.flat());
  const label = (n: number) => (n === 5 ? "5+" : String(n));
  const top = b.scores
    .flatMap((row, h) => row.map((n, a) => ({ h, a, n })))
    .filter((x) => x.h < 5 && x.a < 5 && x.n > 0)
    .sort((x, y) => y.n - x.n)
    .slice(0, 3);
  const outcome: [string, number, string][] = [
    ["Local", b.homeWinRate ?? 0, "bg-analytics-signal"],
    ["Empate", b.drawRate ?? 0, "bg-analytics-draw"],
    ["Visitante", b.awayWinRate ?? 0, "bg-analytics-gold"],
  ];
  return (
    <section className={panel + " mt-5"} aria-labelledby="league-profile-title">
      <BlockLabel>Perfil de la competición</BlockLabel>
      <h2 id="league-profile-title" className="mt-1 font-display text-3xl font-normal tracking-wide">Cómo se juega: {name}</h2>
      <p className="text-xs text-analytics-muted">
        {b.matches} partidos del archivo seleccionado · hasta {day(last)} · frecuencias observadas, no pronósticos
      </p>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div className="min-w-0">
          <h3 className="font-sans text-sm font-extrabold">Resultado final</h3>
          <div aria-hidden="true" className="mt-2 flex h-4 gap-0.5">
            {outcome.map(([k, v, c]) => <span key={k} className={`h-full rounded-sm ${c}`} style={{ width: `${v}%` }} />)}
          </div>
          <dl className="mt-2 grid grid-cols-3 gap-2">
            {outcome.map(([k, v, c]) => (
              <div key={k}>
                <dt className="flex items-center gap-1.5 text-xs text-analytics-muted"><span aria-hidden="true" className={`size-2 rounded-full ${c}`} />{k}</dt>
                <dd className="font-display text-3xl tabular-nums"><CountUp value={v} digits={1} />%</dd>
              </div>
            ))}
          </dl>
          <h3 className="mt-5 font-sans text-sm font-extrabold">Total de goles por partido</h3>
          <p className="text-xs text-analytics-muted">Promedio: {fmt(b.goalsAvg, 2)} goles · ambos equipos anotan: {fmt(b.bothScoredRate)}%</p>
          <dl className="mt-3 space-y-2.5">
            {b.lines.map(({ line, rate }) => (
              <div key={line} className="grid grid-cols-[88px_minmax(0,1fr)_52px] items-center gap-2 text-xs sm:text-sm">
                <dt className="font-semibold">Más de {line}</dt>
                <dd aria-hidden="true" className="h-2.5 rounded-full bg-analytics-line/50"><span className="analytics-grow block h-full rounded-full bg-analytics-signal" style={{ width: `${rate ?? 0}%` }} /></dd>
                <dd className="text-right font-extrabold tabular-nums">{fmt(rate)}%</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="min-w-0">
          <h3 className="font-sans text-sm font-extrabold">Mapa de calor de marcadores</h3>
          <p className="text-xs text-analytics-muted">Porcentaje de partidos con cada marcador. Filas: goles del local; columnas: goles del visitante.</p>
          <table className="mt-3 w-full table-fixed border-separate border-spacing-0.5 text-center text-[11px] tabular-nums sm:text-xs">
            <caption className="sr-only">Frecuencia de marcadores finales en {b.matches} partidos</caption>
            <thead>
              <tr>
                <th scope="col" className="text-[10px] font-semibold text-analytics-muted">L \ V</th>
                {b.scores.map((_, a) => <th key={a} scope="col" className="py-1 font-bold">{label(a)}</th>)}
              </tr>
            </thead>
            <tbody>
              {b.scores.map((row, h) => (
                <tr key={h}>
                  <th scope="row" className="font-bold">{label(h)}</th>
                  {row.map((n, a) => (
                    <td key={a} title={`${label(h)}-${label(a)}: ${n} de ${b.matches} partidos`} className="analytics-cell rounded py-2.5 font-semibold" style={{ ...heat((n / max) * 100), animationDelay: `${(h + a) * 45}ms` }}>
                      {n ? fmt((n / b.matches) * 100) : "–"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-analytics-muted">
            Más repetidos: {top.map((x) => `${x.h}-${x.a} (${x.n} partidos)`).join(" · ")}
          </p>
        </div>
      </div>
    </section>
  );
}

function VisualDashboard({ data, onTeam }: { data: Analysis; onTeam: (id: number) => void }) {
  const metrics = data.radar.filter((m) => m.entries.length > 0);
  const [selected, setSelected] = useState("");
  const metric = metrics.find((m) => m.id === selected) ?? metrics[0];
  if (!metric) return null;
  const suffix = metric.unit === "%" ? "%" : "";
  const max = suffix ? 100 : Math.max(1, ...metric.entries.map((e) => e.value));
  const leader = metric.entries[0];
  return (
    <section className={panel + " mt-5"} aria-labelledby="trends-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <BlockLabel>Centro de inteligencia deportiva</BlockLabel>
          <h2 id="trends-title" className="mt-1 font-display text-3xl font-normal tracking-wide">Tendencias por equipo</h2>
          <p className="text-xs text-analytics-muted">Frecuencias observadas, no pronósticos · corte {day(data.coverage.last)}</p>
        </div>
        <label className="w-full text-xs font-semibold text-analytics-muted sm:w-72">
          Indicador
          <select className={control + " mt-1"} value={metric.id} onChange={(e) => setSelected(e.target.value)}>
            {metrics.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col justify-center rounded-xl border border-analytics-line border-l-4 border-l-analytics-signal bg-analytics-panel p-4">
          <p className="mb-2 flex items-center gap-2 text-xs font-bold">
            <LeagueLogo league={data.league.id} className="size-6" /> {data.league.name} · {metric.label}
          </p>
          <p className="text-xs text-analytics-muted">
            {metric.leaders > 1 ? `Uno de ${metric.leaders} equipos empatados en el primer lugar` : "Primer equipo del ranking"}
          </p>
          <p className="mt-2 break-words font-display text-3xl">{leader.team.name}</p>
          <p className="mt-1 font-display text-6xl leading-none text-analytics-signal tabular-nums"><CountUp value={leader.value} digits={2} />{suffix}</p>
          <p className="mt-2 text-xs text-analytics-muted">
            {suffix ? `${Math.round((leader.value * leader.sample) / 100)} de ${leader.sample} partidos` : `${metric.unit} · ${leader.sample} partidos`}
            {metric.lowerIsBetter && " · menos es mejor"}
          </p>
        </div>
        <div className="min-w-0 space-y-2">
          {metric.entries.map((e, i) => (
            <button key={e.team.id} type="button" onClick={() => onTeam(e.team.id)} className="block w-full min-w-0 rounded-lg p-1.5 text-left hover:bg-analytics-panel-strong focus-visible:outline-2 focus-visible:outline-analytics-signal">
              <span className="flex items-baseline justify-between gap-2 text-sm">
                <span className="min-w-0 break-words font-semibold">{e.team.name}</span>
                <strong className="shrink-0 tabular-nums">{fmt(e.value, 2)}{suffix}</strong>
              </span>
              <span className="mt-1 block h-3 overflow-hidden rounded bg-analytics-line/50">
                <span key={metric.id} className={"analytics-grow block h-full rounded " + (i === 0 ? "bg-analytics-signal" : "bg-analytics-gold")} style={{ width: `${Math.max(0, Math.min(100, (e.value / max) * 100))}%` }} />
              </span>
            </button>
          ))}
          <p className="text-xs text-analytics-muted">
            {leader.sample} partidos por equipo · escala de 0 a {fmt(max, 2)}{suffix}. Selecciona un equipo para comparar.
          </p>
        </div>
      </div>
    </section>
  );
}

function GoalLines({ a, b, baseline }: { a: NonNullable<Analysis["a"]>; b: NonNullable<Analysis["b"]>; baseline?: Baseline }) {
  const sides = [a, b];
  if (sides.some((x) => !x.summary.sample)) return null;
  const rows: { label: string; hit: (g: Game) => boolean; league: number | null | undefined }[] = [
    ...GOAL_LINES.map((line) => ({
      label: `Más de ${line}`,
      hit: (g: Game) => g.gf + g.ga > line,
      league: baseline?.lines.find((l) => l.line === line)?.rate,
    })),
    { label: "Ambos anotan", hit: (g: Game) => g.gf > 0 && g.ga > 0, league: baseline?.bothScoredRate },
  ];
  return (
    <section className="mt-6" aria-labelledby="lines-title">
      <h3 id="lines-title" className="font-display text-2xl font-normal tracking-wide">Líneas de gol</h3>
      <p className="text-xs text-analytics-muted">
        Partidos que superaron cada línea (Over). El resto quedó por debajo (Under). Compara cada equipo con el promedio de la competición.
      </p>
      <table className="mt-3 w-full table-fixed border-separate border-spacing-1 text-center text-xs tabular-nums sm:text-sm">
        <thead>
          <tr className="align-bottom">
            <th scope="col" className="w-[27%] text-left font-semibold text-analytics-muted">Goles del partido</th>
            {sides.map((x, i) => (
              <th key={x.team.id} scope="col" className={`break-words border-b-4 px-1 pb-1 font-bold ${i ? "border-analytics-gold" : "border-analytics-signal"}`}>{x.team.name}</th>
            ))}
            <th scope="col" className="w-[19%] border-b-4 border-analytics-line pb-1 font-bold">Liga</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th scope="row" className="py-2 text-left font-semibold">{row.label}</th>
              {sides.map((x) => {
                const n = x.summary.games.filter(row.hit).length;
                const rate = (n / x.summary.sample) * 100;
                return (
                  <td key={x.team.id} className="rounded-md py-2" style={heat(rate)}>
                    <strong>{fmt(rate)}%</strong> <span className="block text-[11px] sm:inline">{n} de {x.summary.sample}</span>
                  </td>
                );
              })}
              <td className="rounded-md py-2 font-semibold" style={heat(row.league ?? 0)}>{row.league == null ? "—" : `${fmt(row.league)}%`}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-analytics-muted">
        Con {a.summary.sample} partidos, uno solo mueve {fmt(100 / a.summary.sample)} puntos porcentuales. Son conteos del pasado, no la probabilidad de que vuelva a ocurrir.
      </p>
    </section>
  );
}

function GoalMatrix({ summary, name }: { summary: Summary; name: string }) {
  if (!summary.games.length) return null;
  const games = [...summary.games].reverse();
  return (
    <article className="min-w-0 rounded-xl border border-analytics-line p-3 sm:p-4">
      <h3 className="break-words font-sans text-sm font-bold">{name} · mapa de goles</h3>
      <div className="mt-3 grid grid-cols-5 gap-1">
        {games.map((g) => (
          <div key={g.id} title={`${g.opponent} · ${g.gf}-${g.ga} · ${day(g.date)}`} className="rounded p-2 text-center text-sm font-bold tabular-nums" style={heat(Math.min(g.gf + g.ga, 5) * 20)}>
            {g.gf + g.ga}
            <span className="block text-[11px] font-normal">{g.gf}-{g.ga}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-1 text-[11px] text-analytics-muted">
        <span className="mr-1">Goles totales</span>
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <span key={n} className="flex h-5 w-6 items-center justify-center rounded-sm font-semibold" style={heat(n * 20)}>{n === 5 ? "5+" : n}</span>
        ))}
      </div>
      <p className="mt-2 text-xs text-analytics-muted">Debajo, el marcador visto desde el equipo. De más antiguo a más reciente.</p>
    </article>
  );
}

function ResultDonut({ summary, name }: { summary: Summary; name: string }) {
  if (!summary.sample) return null;
  const parts: [string, number, string][] = [
    ["Ganados", summary.wins, "#098926"],
    ["Empatados", summary.draws, "#DE9300"],
    ["Perdidos", summary.losses, "#0E1217"],
  ];
  return (
    <article className="min-w-0 rounded-xl border border-analytics-line p-3 sm:p-4">
      <h3 className="break-words font-sans text-sm font-bold">{name}</h3>
      <svg viewBox="0 0 140 140" className="mx-auto mt-2 w-full max-w-40" role="img" aria-label={`${name}: ${parts.map(([k, n]) => `${n} ${k.toLowerCase()}`).join(", ")}`}>
        {parts.map(([k, n, color], i) => {
          const share = (n / summary.sample) * 100;
          const start = (parts.slice(0, i).reduce((sum, p) => sum + p[1], 0) / summary.sample) * 100;
          // A small surface gap separates segments unless one fills the ring.
          const length = share === 100 ? 100 : Math.max(0, share - 1);
          return n ? <circle key={`${k}-${name}`} className="analytics-arc" cx="70" cy="70" r="55" pathLength="100" fill="none" stroke={color} strokeWidth="14" strokeDasharray={`${length} ${100 - length}`} strokeDashoffset={-start} transform="rotate(-90 70 70)" /> : null;
        })}
        <text x="70" y="74" textAnchor="middle" fontSize="28" fill="currentColor" className="font-display">{fmt(summary.winRate)}%</text>
        <text x="70" y="90" textAnchor="middle" fontSize="11" fill="currentColor">Victorias</text>
      </svg>
      <ul className="mt-2 flex flex-wrap justify-center gap-x-3 gap-y-1 text-xs">
        {parts.map(([k, n, color]) => (
          <li key={k} className="flex items-center gap-1.5"><span aria-hidden="true" className="size-2 rounded-full" style={{ background: color }} />{k} {n}</li>
        ))}
      </ul>
    </article>
  );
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
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {[a, b].map(({ team, summary: x }, i) => (
          <article key={team.id} className={`min-w-0 rounded-2xl border border-t-4 bg-analytics-panel p-4 sm:p-5 ${i ? "border-analytics-gold" : "border-analytics-signal"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`rounded-full border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest ${i ? "border-analytics-gold text-analytics-ink" : "border-analytics-signal text-analytics-signal"}`}>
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
                <dd className={`mt-1 font-sans text-2xl font-extrabold tabular-nums ${i ? "text-analytics-ink" : "text-analytics-signal"}`}>{fmt(x.pointsAvg, 2)}</dd>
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
      <GoalLines a={a} b={b} baseline={data.baseline} />
      <div className="mt-5 grid grid-cols-2 gap-2"><ResultDonut summary={s} name={a.team.name}/><ResultDonut summary={t} name={b.team.name}/></div>
      <div className="mt-3 grid gap-2 md:grid-cols-2"><GoalMatrix summary={s} name={a.team.name}/><GoalMatrix summary={t} name={b.team.name}/></div>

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
        <polyline className="analytics-line" pathLength="1" points={points.join(" ")} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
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
        <span className="text-right font-extrabold text-analytics-ink tabular-nums">{fmt(b, 2)}{b === null ? "" : suffix}</span>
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
