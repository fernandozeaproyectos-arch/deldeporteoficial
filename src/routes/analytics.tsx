import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import {
  Activity,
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
      { property: "og:url", content: "https://deldeporte.com/analytics" },
      { property: "og:image", content: "https://deldeporte.com/analytics-og.jpg" },
      { property: "og:image:secure_url", content: "https://deldeporte.com/analytics-og.jpg" },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "675" },
      { property: "og:image:alt", content: "DelDeporte Analytics: estadísticas, tendencias y análisis deportivo." },
      { name: "twitter:title", content: "DelDeporte Analytics" },
      { name: "twitter:description", content: "Inteligencia avanzada detrás de cada jugada." },
      { name: "twitter:image", content: "https://deldeporte.com/analytics-og.jpg" },
      { name: "twitter:image:alt", content: "DelDeporte Analytics: estadísticas, tendencias y análisis deportivo." },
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
const panel = "min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-6";
const control =
  "min-w-0 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm font-semibold text-foreground focus-visible:outline-2 focus-visible:outline-primary";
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
      <main className="mx-auto max-w-7xl px-3 py-6 sm:px-6 sm:py-9">
        <section className="relative overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 p-5 text-white sm:p-9">
          <div
            aria-hidden="true"
            className="absolute -right-14 -top-20 h-72 w-72 rounded-full bg-red-600/20 blur-3xl"
          />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="mb-2 flex items-center gap-2 text-sm font-bold text-red-400">
                <Activity className="size-4" /> DelDeporte · Beta de Analytics
              </p>
              <h1 className="font-display text-4xl leading-none tracking-wide sm:text-6xl">
                ANALYTICS<span className="text-red-500">.</span>
              </h1>
              <p className="mt-3 text-base text-zinc-300 sm:text-xl">
                Inteligencia avanzada detrás de cada jugada.
              </p>
            </div>
            <Link
              to="/resultados"
              className="flex items-center gap-1.5 rounded-full border border-zinc-700 px-3 py-2 text-xs font-semibold hover:border-red-400"
            >
              Resultados <ArrowUpRight className="size-4" />
            </Link>
          </div>
        </section>
        <div role="status" className="mt-4 flex items-start gap-2 rounded-xl border border-border bg-secondary/40 p-3 text-sm">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" />
          <p><strong>Archivo de resultados, no información en vivo.</strong> Analiza marcadores de fuentes abiertas. La fecha de corte varía por liga; no son pronósticos ni representan necesariamente la actualidad deportiva.</p>
        </div>
        <section className="mt-6" aria-label="Competiciones prioritarias">
          <h2 className="mb-3 flex items-center gap-2 font-display text-xl sm:text-2xl">
            <BarChart3 className="size-5 text-primary" /> Competiciones
          </h2>
          <div className="grid grid-cols-2 gap-2 min-[430px]:grid-cols-3 md:grid-cols-5">
            {ANALYTICS_LEAGUES.map((l) => (
              <button
                key={l.id}
                type="button"
                aria-pressed={filters.league === l.id}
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
                className={`min-w-0 rounded-xl border px-3 py-3 text-left transition-colors ${filters.league === l.id ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/50"}`}
              >
                <span className="block break-words text-sm font-bold leading-tight">{l.name}</span>
                <span className="mt-1 block text-xs text-muted-foreground">{l.region}</span>
                {ARCHIVE_COVERAGE[l.id] && <span className="mt-1 block text-[11px] font-medium text-muted-foreground">Hasta {day(ARCHIVE_COVERAGE[l.id].last+"T12:00:00Z")}</span>}
              </button>
            ))}
          </div>
        </section>
        <div className="mt-6 flex flex-wrap gap-2 border-b border-border pb-3">
          <button
            type="button"
            aria-pressed={tab === "compare"}
            onClick={() => setTab("compare")}
            className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold ${tab === "compare" ? "bg-primary text-primary-foreground" : "bg-secondary"}`}
          >
            <GitCompareArrows className="size-4" /> Comparador
          </button>
          <button
            type="button"
            aria-pressed={tab === "trends"}
            onClick={() => setTab("trends")}
            className={`flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-bold ${tab === "trends" ? "bg-primary text-primary-foreground" : "bg-secondary"}`}
          >
            <TrendingUp className="size-4" /> Radar Analytics
          </button>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <label className="min-w-0 text-xs font-semibold text-muted-foreground">
            Ventana histórica
            <select
              className={control + " mt-1"}
              value={filters.window}
              onChange={(e) => update({ window: Number(e.target.value) as WindowSize })}
            >
              {[5, 10, 20].map((n) => (
                <option key={n} value={n}>
                  Últimos {n} disponibles
                </option>
              ))}
            </select>
          </label>
          <label className="min-w-0 text-xs font-semibold text-muted-foreground">
            Condición
            <select
              className={control + " mt-1"}
              value={filters.venue}
              onChange={(e) => update({ venue: e.target.value as Venue })}
            >
              <option value="all">Todas</option>
              <option value="home">Local</option>
              <option value="away">Visitante</option>
            </select>
          </label>
          <label className="min-w-0 text-xs font-semibold text-muted-foreground">
            Temporada del archivo
            <select
              className={control + " mt-1"}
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
              {[
                ...new Set([...(data?.seasons ?? []), ...(filters.season ? [filters.season] : [])]),
              ].map((n) => (
                <option key={n} value={n}>
                  {[253,128,239].includes(filters.league) ? n : `${n}/${String(n+1).slice(-2)}`}
                </option>
              ))}
            </select>
          </label>
        </div>
        {q.isPending ? (
          <section className={panel + " mt-5"}>
            <p role="status" className="text-muted-foreground">
              Consultando el historial deportivo…
            </p>
          </section>
        ) : q.isError || !data ? (
          <section className={panel + " mt-5"}>
            <p role="alert">
              No pudimos cargar el análisis. Los datos no se sustituyen por estimaciones.
            </p>
            <button
              type="button"
              onClick={() => q.refetch()}
              className="mt-3 rounded-lg bg-primary px-4 py-2 font-bold text-primary-foreground"
            >
              Reintentar
            </button>
          </section>
        ) : (
          <>
            <div className="mt-5 grid grid-cols-2 gap-2 md:grid-cols-4">
              {[
                ["Partidos válidos", String(data.coverage.matches)],
                ["Equipos identificados", String(data.coverage.teams)],
                ["Desde", day(data.coverage.first)],
                ["Último marcador", day(data.coverage.last)],
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="min-w-0 rounded-xl border border-border bg-card p-3 sm:p-4"
                >
                  <p className="text-xs text-muted-foreground">{label}</p>
                  <p className="mt-1 break-words font-bold tabular-nums sm:text-xl">{value}</p>
                </div>
              ))}
            </div>
            {data.archive && <p className="mt-3 text-sm text-muted-foreground">Historial parcial y archivado hasta {day(data.coverage.last)}. La ausencia de partidos posteriores no significa que no se hayan disputado. Para actividad actual consulta <Link to="/resultados" className="font-semibold text-primary underline">Resultados</Link>.</p>}
            {data.coverage.truncated && (
              <p className="mt-3 text-sm text-muted-foreground">
                Se alcanzó el límite de registros recientes de esta consulta; el historial visible
                es parcial.
              </p>
            )}
            {tab === "compare" ? (
              <>
                {data.upcoming.length > 0 && (
                  <section className={panel + " mt-5"}>
                    <h2 className="flex items-center gap-2 font-display text-2xl">
                      <CalendarDays className="size-5 text-primary" /> Análisis previo
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Próximos encuentros guardados · hora del centro de México
                    </p>
                    <div className="mt-4 grid gap-2 sm:grid-cols-2">
                      {data.upcoming.map((m) => (
                        <button
                          type="button"
                          key={m.fixture_id}
                          aria-pressed={data.fixture?.fixture_id === m.fixture_id}
                          onClick={() =>
                            update({
                              fixture: m.fixture_id,
                              teamA: undefined,
                              teamB: undefined,
                              venue: "all",
                            })
                          }
                          className={`flex min-w-0 items-center gap-2 rounded-xl border p-3 text-left ${data.fixture?.fixture_id === m.fixture_id ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
                        >
                          <div className="min-w-0 flex-1">
                            <span className="block break-words font-bold text-sm">
                              {m.home_team_name} vs. {m.away_team_name}
                            </span>
                            <span className="text-xs text-muted-foreground">
                              {when(m.kickoff_at)}
                            </span>
                          </div>
                          <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                        </button>
                      ))}
                    </div>
                  </section>
                )}
                {data.requestedFixtureUnavailable && (
                  <p role="status" className="mt-3 text-sm text-muted-foreground">
                    El partido seleccionado ya no está disponible como próximo encuentro. Mostramos
                    la comparación general.
                  </p>
                )}
                <section className={panel + " mt-5"}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="font-display text-2xl sm:text-3xl">
                      {data.fixture ? "Comparación previa al partido" : "Comparación de equipos"}
                    </h2>
                    {data.fixture && (
                      <button
                        className="text-sm font-bold text-primary underline"
                        onClick={() => update({ fixture: undefined })}
                      >
                        Comparación libre
                      </button>
                    )}
                  </div>
                  {data.teams.length < 2 ? (
                    <p className="mt-4 text-sm text-muted-foreground">
                      Todavía no hay información suficiente para comparar dos equipos.
                    </p>
                  ) : (
                    <>
                      <div className="mt-4 grid grid-cols-2 gap-2 sm:gap-4">
                        {(["a", "b"] as const).map((side) => (
                          <label
                            key={side}
                            className="min-w-0 text-xs font-semibold text-muted-foreground"
                          >
                            {side === "a" ? "Equipo A" : "Equipo B"}
                            <select
                              className={control + " mt-1"}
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
                                .map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.name}
                                  </option>
                                ))}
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
                    <h2 className="font-display text-2xl">Enfrentamientos directos</h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      Historial de esta competición y temporada seleccionada, sin filtro de localía.
                    </p>
                    {data.h2h.length ? (
                      <GameList games={data.h2h} name={data.a.team.name} />
                    ) : (
                      <p className="mt-4 text-sm text-muted-foreground">
                        No tenemos enfrentamientos directos confirmados entre estos equipos en el
                        historial seleccionado.
                      </p>
                    )}
                  </section>
                )}
              </>
            ) : (
              <section className="mt-5">
                <div className="mb-4 flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="flex items-center gap-2 font-display text-2xl sm:text-3xl">
                      <TrendingUp className="size-5 text-primary" /> Radar Analytics
                    </h2>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {filters.window} encuentros disponibles por equipo · muestra completa para cada ranking.
                      Selecciona un equipo para abrir el comparador.
                    </p>
                  </div>
                  <span className="rounded-full border border-border px-3 py-1 text-xs font-semibold">Histórico · {day(data.coverage.last)}</span>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  {data.radar.map(metric => (
                    <article key={metric.id} className={panel}>
                      <h3 className="font-bold text-base leading-tight">{metric.label}</h3>
                      <p className="mt-1 text-xs text-muted-foreground">{metric.unit === "%" ? "Frecuencia de encuentros" : metric.unit}</p>
                      {metric.entries.length === 0 ? (
                        <p className="mt-3 text-sm text-muted-foreground">Muestra insuficiente para este indicador.</p>
                      ) : <div className="mt-3 divide-y divide-border">
                        {metric.entries.map((entry,i) => (
                          <button type="button" key={entry.team.id} onClick={() => {setTab("compare"); update({teamA:entry.team.id,teamB:undefined,fixture:undefined});}} className="grid w-full min-w-0 grid-cols-[18px_minmax(0,1fr)_auto] items-center gap-2 py-2.5 text-left hover:bg-secondary/50">
                            <span className="text-xs text-muted-foreground tabular-nums">{i+1}</span>
                            <span className="min-w-0">
                              <span className="block break-words text-sm font-semibold">{entry.team.name}</span>
                              <span className="block text-[11px] text-muted-foreground">{entry.sample} partidos · hasta {day(entry.last)}</span>
                            </span>
                            <span className="font-bold text-primary tabular-nums">{fmt(entry.value,2)}{metric.unit === "%" ? "%" : ""}</span>
                          </button>
                        ))}
                      </div>}
                    </article>
                  ))}
                </div>
                <p className="mt-3 text-xs text-muted-foreground">Rankings descriptivos del archivo, no posiciones oficiales, recomendaciones de apuestas ni probabilidades de resultados futuros. Cambia la condición a local o visitante para estudiar ese rendimiento.</p>
              </section>
            )}
            <section className="mt-5 rounded-xl border border-border bg-secondary/40 p-4 text-xs leading-relaxed text-muted-foreground">
              <h2 className="flex items-center gap-2 font-bold text-foreground">
                <Info className="size-4" /> Fuente y metodología
              </h2>
              <p className="mt-2">
                {data.source} {data.methodology} Los archivos pueden omitir jornadas; una racha termina al agotarse el historial disponible y puede ser mayor en la realidad.
              </p>
              <p className="mt-2">
                Archivo consultado el {data.archive?.retrieved ?? "No disponible"}; último marcador {day(data.coverage.last)}.
                Los indicadores describen el pasado; no predicen el resultado futuro.
              </p>
              {data.archive && <div className="mt-2 space-y-1">
                <p>Fuentes: <a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noreferrer" className="font-semibold underline">CC0 1.0</a>{data.archive.license !== "CC0-1.0" && <> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="font-semibold underline">CC BY 4.0</a> · Datos: <a href="https://jingbifen.net" target="_blank" rel="noreferrer" className="font-semibold underline">Jingbifen (jingbifen.net)</a>. Fechas convertidas de Beijing a la jornada europea; nombres normalizados y registros repetidos excluidos.</>} · datos de archivo, no de la API de resultados en vivo.</p>
                {data.archive.sources.map(src => <p key={`${src.repo}/${src.path}/${src.blob}`}><a target="_blank" rel="noreferrer" href={`https://github.com/${src.repo}/blob/${src.license ? "HEAD" : "master"}/${src.path}`} className="underline">{src.repo} / {src.path}</a> · {src.rows} marcadores incorporados de {src.totalEntries} registros {src.license ? "de la competición; CC BY 4.0" : "del archivo; CC0"}</p>)}
              </div>}
            </section>
          </>
        )}
      </main>
      <SiteFooter />
    </div>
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
      <div className="mt-5 grid grid-cols-2 gap-2 sm:gap-4">
        {[a, b].map(({ team, summary: x }, i) => (
          <div
            key={team.id}
            className={`min-w-0 rounded-xl border p-3 sm:p-4 ${i ? "border-blue-500/30 bg-blue-500/5" : "border-primary/30 bg-primary/5"}`}
          >
            <h3 className="break-words text-base font-bold sm:text-lg">{team.name}</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Muestra: {x.sample}/{x.requested} · {x.totalAvailable} disponibles
            </p>
            {x.sample < x.requested && (
              <p className="mt-1 text-xs font-semibold text-muted-foreground">
                Historial insuficiente para la ventana completa.
              </p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              {day(x.first)} – {day(x.last)}
            </p>
            <div className="mt-3 flex flex-wrap gap-1">
              {x.games.length ? (
                x.games.map((g) => (
                  <span
                    key={g.id}
                    title={`${g.opponent}, ${g.gf}-${g.ga}`}
                    className={`flex size-6 items-center justify-center rounded text-xs font-bold text-white ${g.result === "G" ? "bg-emerald-700" : g.result === "E" ? "bg-zinc-600" : "bg-red-700"}`}
                  >
                    {g.result}
                  </span>
                ))
              ) : (
                <span className="text-sm text-muted-foreground">Sin partidos</span>
              )}
            </div>
          </div>
        ))}
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        G = ganado · E = empatado · P = perdido · más reciente primero.
      </p>
      <div className="mt-5 space-y-4">
        {metrics.map(([label, x, y, suffix]) => (
          <Metric key={label} label={label} a={x} b={y} suffix={suffix} />
        ))}
      </div>
      <div className="mt-5 grid gap-2 sm:grid-cols-2">
        {[a, b].map(({ team, summary: x }) => (
          <div key={team.id} className="min-w-0 rounded-xl border border-border p-3">
            <h3 className="break-words font-bold">{team.name}</h3>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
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
                <div key={k} className="min-w-0">
                  <dt className="text-xs text-muted-foreground">{k}</dt>
                  <dd className="font-bold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-3 rounded-lg bg-secondary/50 p-3 text-xs leading-relaxed">
              <strong>Parciales:</strong> {x.halfSample}/{x.sample} partidos con marcador al descanso.
              {x.halfSample ? <p>Gol en primera mitad: {fmt(x.firstHalfGoalRate)}% · Gol en segunda mitad: {fmt(x.secondHalfGoalRate)}%</p> : <p>Sin parciales confirmados.</p>}
            </div>
            <div className="mt-3 border-t border-border pt-3 text-xs text-muted-foreground">
              Local: {x.home.sample} partidos ({x.home.wins}G / {x.home.draws}E / {x.home.losses}P)
              · Visitante: {x.away.sample} partidos ({x.away.wins}G / {x.away.draws}E /{" "}
              {x.away.losses}P)
            </div>
          </div>
        ))}
      </div>
      <section className="mt-5 rounded-xl border border-primary/25 bg-primary/5 p-4">
        <h3 className="flex items-center gap-2 font-bold">
          <Activity className="size-4 text-primary" /> Lectura de los datos
        </h3>
        <div className="mt-2 space-y-2 text-sm leading-relaxed">
          <p>{interpret(a.team.name, s, b.team.name, t)}</p>
          {[a, b].map(({ team, summary: x }) =>
            x.previous ? (
              <p key={team.id}>
                {team.name}: {fmt(x.pointsAvg, 2)} puntos por partido en los últimos {x.sample},
                frente a {fmt(x.previous.pointsAvg, 2)} en los {x.previous.sample} anteriores.
              </p>
            ) : null,
          )}
          {(!s.previous || !t.previous) && (
            <p className="text-xs text-muted-foreground">
              La evolución frente al periodo anterior solo se muestra cuando existen dos ventanas
              completas del mismo tamaño.
            </p>
          )}
        </div>
      </section>
      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        {[a, b].map((x) => (
          <section key={x.team.id} className="min-w-0">
            <h3 className="font-bold">Últimos partidos de {x.team.name}</h3>
            <GameList games={x.summary.games} name={x.team.name} />
          </section>
        ))}
      </div>
    </>
  );
}
function Metric({
  label,
  a,
  b,
  suffix = "",
}: {
  label: string;
  a: number | null;
  b: number | null;
  suffix?: string;
}) {
  const max = Math.max(a ?? 0, b ?? 0, 1);
  return (
    <div>
      <div className="mb-1 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2 text-xs sm:text-sm">
        <span className="font-bold tabular-nums">
          {fmt(a, 2)}
          {a === null ? "" : suffix}
        </span>
        <span className="text-center text-muted-foreground">{label}</span>
        <span className="font-bold tabular-nums">
          {fmt(b, 2)}
          {b === null ? "" : suffix}
        </span>
      </div>
      <div aria-hidden="true" className="grid grid-cols-2 gap-1">
        <div className="flex h-2.5 justify-end rounded-full bg-muted">
          <div
            className="rounded-full bg-primary"
            style={{ width: `${((a ?? 0) / max) * 100}%` }}
          />
        </div>
        <div className="flex h-2.5 rounded-full bg-muted">
          <div
            className="rounded-full bg-blue-600"
            style={{ width: `${((b ?? 0) / max) * 100}%` }}
          />
        </div>
      </div>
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
    return <p className="mt-3 text-sm text-muted-foreground">Sin resultados confirmados.</p>;
  return (
    <ul className="mt-3 divide-y divide-border rounded-xl border border-border">
      {games.map((g) => (
        <li
          key={g.id}
          className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 p-3 text-sm"
        >
          <div className="min-w-0">
            <p className="break-words font-semibold">{g.opponent}</p>
            <p className="text-xs text-muted-foreground">
              {day(g.date)} · {g.venue === "home" ? "Local" : "Visitante"}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span
              className="tabular-nums font-bold"
              aria-label={`Marcador desde la perspectiva de ${name}: ${g.gf} a ${g.ga}`}
            >
              {g.gf}–{g.ga}
            </span>
            <span
              className={`flex size-6 items-center justify-center rounded text-xs font-bold text-white ${g.result === "G" ? "bg-emerald-700" : g.result === "E" ? "bg-zinc-600" : "bg-red-700"}`}
            >
              {g.result}
            </span>
          </div>
        </li>
      ))}
    </ul>
  );
}
