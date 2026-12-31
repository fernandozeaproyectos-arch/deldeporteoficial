import { tr } from "@/lib/i18n/core";
import { createFileRoute, Link, useMatches, useParams } from "@tanstack/react-router";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  GitCompareArrows,
  Info,
} from "lucide-react";
import { leagueLogo } from "@/lib/football-leagues";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import {
  ANALYTICS_LEAGUES,
  PROVIDER_LEAGUES,
  type AnalysisFilters,
  type Summary,
  type Game,
  type Venue,
  type WindowSize,
  type Baseline,
  FINISHED,
  seasonLabel,
} from "@/lib/analytics/football";
import type { PublicAnalysis as Analysis } from "@/lib/analytics/public-view";
import { analyticsPageFilters, analyticsPageSearch } from "@/lib/analytics/query";
import { day, fmt, heat, kickoffTime, when } from "@/lib/analytics/format";
import { Club, TeamCrest } from "@/components/analytics/Club";
import { SeasonOutlook } from "@/components/analytics/SeasonOutlook";
import { PowerDuel, PowerRanking } from "@/components/analytics/PowerRanking";
import { MarketTable, OddsCalculator, ShareComparison } from "@/components/analytics/BettingTools";
import { matchSlug } from "@/lib/analytics/match-link";
import { stickyHeader } from "@/lib/site-chrome";
import { ViewBar, ViewCards, ViewInvite, type AnalyticsView } from "@/components/analytics/ViewSwitch";
import { GameList } from "@/components/analytics/GameList";
import { LeagueClubs } from "@/components/profiles/ClubLinks";
import { PlannedMatches } from "@/components/analytics/PlannedMatches";
import { KeepReading } from "@/components/analytics/KeepReading";
import { ARCHIVE_COVERAGE } from "@/lib/analytics/archive-catalog";
import { isStale, LEAGUE_SLUGS, leagueBySlug } from "@/lib/analytics/leagues";
import type { FirstAnalysis } from "@/lib/analytics/first-analysis";
import type { TitleRace } from "@/lib/analytics/page.functions";
import { LeagueSummary, TitleRaces } from "@/components/analytics/LeagueSummary";
import { SportTabs } from "@/components/analytics/SportTabs";

/** Frame shared by /analytics and /analytics/<liga>: it stays mounted between
 * competitions. Titles, canonicals and first data live in the child routes. */
export const Route = createFileRoute("/analytics")({
  validateSearch: analyticsPageSearch,
  head: () => ({
    meta: [
      { property: "og:image", content: "https://deldeporte.com/analytics-og.jpg" },
      { property: "og:image:secure_url", content: "https://deldeporte.com/analytics-og.jpg" },
      { property: "og:image:type", content: "image/jpeg" },
      { property: "og:image:width", content: "1200" },
      { property: "og:image:height", content: "675" },
      { property: "og:image:alt", content: tr("DelDeporte Analytics: estadísticas, tendencias y análisis deportivo.") },
      { name: "twitter:image", content: "https://deldeporte.com/analytics-og.jpg" },
      { name: "twitter:image:alt", content: tr("DelDeporte Analytics: estadísticas, tendencias y análisis deportivo.") },
    ],
  }),
  component: AnalyticsPage,
});

const panel = "min-w-0 rounded-2xl border border-analytics-line bg-analytics-panel p-4 sm:p-6";
const control =
  "min-w-0 w-full rounded-xl border border-analytics-line bg-analytics-panel-strong px-2 py-3 text-sm font-semibold sm:px-3 text-analytics-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal";
const SHORT: Record<string, string> = {
  form: "Puntos", attack: "Goles a favor", defense: "Goles en contra", over25: "Más de 2.5", btts: "Ambos anotan",
  draw: "Empates", clean: "Sin recibir", unbeaten: "Sin perder", firstHalf: "Gol 1.er T", secondHalf: "Gol 2.º T",
};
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
        aria-label={tr("Cambiar competición")}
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

let hydrated = false;

/** Counts up to a figure; assistive technology and reduced motion get the final value. */
function CountUp({ value, digits = 0 }: { value: number; digits?: number }) {
  // The first HTML already shows the figure; counting starts with later changes.
  const [shown, setShown] = useState(() => (hydrated ? 0 : value));
  const first = useRef(!hydrated);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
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
  if (!res.ok) throw Error(tr("No pudimos consultar el historial."));
  return res.json();
}

function AnalyticsPage() {
  const search = Route.useSearch();
  const { liga } = useParams({ strict: false });
  const own = leagueBySlug(liga);
  const filters = analyticsPageFilters(own ? { ...search, league: own.id } : search);
  const league = ANALYTICS_LEAGUES.find((l) => l.id === filters.league)!;
  const navigate = Route.useNavigate();
  const loaded = useMatches({
    select: (matches) => matches.at(-1)?.loaderData as { first?: FirstAnalysis; races?: TitleRace } | undefined,
  });
  const first = loaded?.first;
  useEffect(() => {
    hydrated = true;
  }, []);
  const [tab, setTab] = useState<AnalyticsView>(
    // A shared comparison opens directly in the comparator.
    filters.teamA || filters.fixture ? "compare" : "trends",
  );
  const update = ({ league: next = filters.league, ...values }: Partial<AnalysisFilters>) =>
    // The hub keeps its address until a competition is chosen.
    !own && search.league === undefined && next === filters.league
      ? navigate({ to: "/analytics", search: (old) => ({ ...old, ...values }), replace: true, resetScroll: false })
      : navigate({
          to: "/analytics/$liga",
          params: { liga: LEAGUE_SLUGS[next] },
          search: (old) => ({ ...old, ...values, league: undefined }),
          replace: true,
          resetScroll: false,
        });
  const q = useQuery({
    queryKey: ["sports-analytics", filters],
    queryFn: () => requestAnalytics(filters),
    staleTime: 120_000,
    initialData: first && JSON.stringify(first.filters) === JSON.stringify(filters) ? first.data : undefined,
    // Keep the page height (and scroll) while another competition loads.
    placeholderData: keepPreviousData,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const data = q.data;
  const cards = useRef<HTMLDivElement>(null);
  const blocks = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLDivElement>(null);
  /** Opens a view and, when the reader is further down, takes them to its start. */
  const openView = (next: AnalyticsView) => {
    setTab(next);
    requestAnimationFrame(() => {
      const header = stickyHeader()?.offsetHeight ?? 0;
      const top = blocks.current?.getBoundingClientRect().top ?? 0;
      if (top >= header) return;
      blocks.current?.focus({ preventScroll: true });
      window.scrollTo({ top: top + window.scrollY - header, behavior: "instant" });
    });
  };
  const compareTeam = (id: number) => {
    openView("compare");
    update({ teamA: id, teamB: undefined, fixture: undefined });
  };
  const comparePair = (teamA: number, teamB: number) => {
    openView("compare");
    update({ teamA, teamB, fixture: undefined });
  };
  const strip = useRef<HTMLDivElement>(null);
  // Centre the active league inside its strip without moving the page.
  useEffect(() => {
    const row = strip.current;
    const active = row?.querySelector<HTMLElement>("[aria-current=page]");
    if (row && active) row.scrollLeft = active.offsetLeft - (row.clientWidth - active.clientWidth) / 2;
  }, [filters.league]);
  const changeLeague = (league: number) =>
    update({ league, season: undefined, teamA: undefined, teamB: undefined, fixture: undefined });

  return (
    <LeagueContext.Provider value={{ league: filters.league, change: changeLeague }}>
    <div className="min-h-screen">
      <SiteHeader />
      <main className="min-w-0 bg-analytics-bg text-analytics-ink">
        <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-7">
          <SportTabs current="futbol" />
          <section className="analytics-console analytics-rise relative overflow-hidden rounded-b-2xl rounded-tr-none border border-analytics-line px-4 py-4 sm:px-7 sm:py-5">
            <HeroPitch key={filters.league} />
            <div className="relative grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-analytics-gold/60 bg-analytics-gold/10 text-analytics-gold">
                    <Activity className="size-5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-extrabold tracking-tight">{tr("DelDeporte Analytics")}</p>
                      <span className="rounded-full border border-analytics-gold/60 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-analytics-gold">{tr("Beta")}</span>
                    </div>
                    <p className="mt-0.5 text-xs text-analytics-muted">{tr("Fútbol · inteligencia de datos")}</p>
                  </div>
                </div>
                <h1 className="mt-3 max-w-3xl font-display text-3xl font-normal leading-none tracking-wide sm:text-5xl">
                  {own || search.league ? (
                    <>{league.name}: <span className="text-analytics-gold">{PROVIDER_LEAGUES.has(league.id) || FINISHED[league.id] || isStale(league.id) ? tr("estadísticas, goles y rachas") : tr("estadísticas y probabilidades")}</span></>
                  ) : (
                    <>{tr("Inteligencia avanzada ")}<span className="text-analytics-gold">{tr("detrás de cada jugada.")}</span></>
                  )}
                </h1>
                <p className="mt-2 max-w-2xl text-xs leading-relaxed text-analytics-muted sm:text-sm">
                  <strong className="text-analytics-ink">{tr("Resultados confirmados, no información en vivo.")}</strong> <span className="max-[359px]:hidden">{PROVIDER_LEAGUES.has(league.id) ? tr("Temporada más reciente disponible.") : tr("Marcadores de fuentes abiertas.")}</span>
                </p>
              </div>
              <div className="hidden flex-wrap items-center gap-2 md:flex md:justify-end">
                <span className="rounded-full border border-analytics-line bg-analytics-panel/70 px-3 py-2 text-xs font-semibold text-analytics-muted">{tr("{0} competiciones", [ANALYTICS_LEAGUES.length])}</span>
                <Link
                  to="/resultados"
                  className="flex items-center gap-1.5 rounded-full border border-analytics-signal bg-analytics-signal px-3 py-2 text-xs font-bold text-analytics-signal-ink transition-colors hover:bg-analytics-signal/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal"
                >{tr("Resultados ")}<ArrowUpRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </section>

          <section className="mt-4" aria-labelledby="analytics-leagues-title">
            <h2 id="analytics-leagues-title" className="mb-2 font-sans text-sm font-extrabold">{tr("Elige una competición")}</h2>
            <div ref={strip} className="relative -mx-3 flex gap-2 overflow-x-auto px-3 pb-2 pt-1 sm:-mx-6 sm:px-6 xl:mx-0 xl:grid xl:grid-cols-8 xl:overflow-visible xl:px-0">
              {ANALYTICS_LEAGUES.map((l) => {
                const active = filters.league === l.id;
                return (
                  <Link
                    key={l.id}
                    to="/analytics/$liga"
                    params={{ liga: LEAGUE_SLUGS[l.id] }}
                    search={{ window: search.window, venue: search.venue }}
                    replace
                    resetScroll={false}
                    aria-current={active ? "page" : undefined}
                    className={`group flex w-28 shrink-0 flex-col items-center justify-start rounded-xl border px-2 py-2.5 text-center xl:w-auto motion-safe:transition-all motion-safe:hover:-translate-y-1 hover:shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal ${active ? "border-analytics-signal bg-analytics-signal/10" : "border-analytics-line bg-analytics-panel hover:border-analytics-signal/60 hover:bg-analytics-panel-strong"}`}
                  >
                    <span className="flex flex-col items-center gap-1.5">
                      <span className={`flex size-12 shrink-0 items-center justify-center rounded-lg border bg-white p-1.5 motion-safe:transition-transform motion-safe:group-hover:scale-110 ${active ? "border-analytics-signal" : "border-analytics-line"}`}>
                        <LeagueLogo league={l.id} className="size-full" />
                      </span>
                      <span className="min-w-0">
                        <span className="block break-words text-xs font-bold leading-tight">{l.name}</span>
                        <span className="sr-only">{tr(l.region)}</span>
                      </span>
                    </span>
                    {PROVIDER_LEAGUES.has(l.id) ? (
                      <span className="mt-1 block text-[11px] font-medium text-analytics-muted">{tr("Temporada actual")}</span>
                    ) : ARCHIVE_COVERAGE[l.id] && (
                      <span className="mt-1 block text-[11px] font-medium text-analytics-muted">{tr("Hasta {0}", [day(ARCHIVE_COVERAGE[l.id].last + "T12:00:00Z")])}{isStale(l.id) && (
                          <span className="mt-0.5 flex items-center justify-center gap-1 font-semibold text-analytics-ink">
                            <span aria-hidden="true" className="size-1.5 rounded-full bg-analytics-gold" />{tr(" Archivo antiguo")}</span>
                        )}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </section>

          <ViewCards ref={cards} view={tab} onChange={openView} />

          <section className="mt-3 rounded-2xl border border-analytics-line p-3 sm:p-4" aria-label={tr("Configuración del análisis")}>
            <div className="grid grid-cols-[1fr_1.15fr_1fr] gap-2 sm:grid-cols-3 sm:gap-3">
              <label className="min-w-0 text-xs font-semibold text-analytics-muted">{tr("Últimos partidos")}<select
                  className={control + " mt-1.5"}
                  value={filters.window}
                  onChange={(e) => update({ window: Number(e.target.value) as WindowSize })}
                >
                  {[5, 10, 20].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </label>
              <label className="min-w-0 text-xs font-semibold text-analytics-muted">{tr("Condición")}<select
                  className={control + " mt-1.5"}
                  value={tab === "trends" && filters.venue === "split" ? "all" : filters.venue}
                  onChange={(e) => update({ venue: e.target.value as Venue })}
                >
                  <option value="all">{tr("Todas")}</option>
                  <option value="home">{tr("Local")}</option>
                  <option value="away">{tr("Visitante")}</option>
                  {tab === "compare" && <option value="split">{tr("Local vs. visita")}</option>}
                </select>
              </label>
              <label className="min-w-0 text-xs font-semibold text-analytics-muted">{tr("Temporada")}<select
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
                  <option value="">{PROVIDER_LEAGUES.has(filters.league) ? tr("Actual") : tr("Todas")}</option>
                  {[...new Set([...(data?.seasons ?? []), ...(filters.season ? [filters.season] : [])])].map((n) => (
                    <option key={n} value={n}>
                      {seasonLabel(filters.league, n)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            {filters.window === 5 && (
              <p className="mt-2 flex items-start gap-2 text-xs text-analytics-muted">
                <span aria-hidden="true" className="mt-1 size-2 shrink-0 rounded-full bg-analytics-gold" />{tr(" Muestra pequeña: con 5 partidos, uno solo mueve 20 puntos porcentuales.")}</p>
            )}
          </section>

          {q.isPending ? (
            <section className={panel + " mt-5 flex items-center gap-3"}>
              <Activity className="size-5 shrink-0 text-analytics-signal motion-safe:animate-pulse" aria-hidden="true" />
              <p role="status" className="text-sm text-analytics-muted">{tr("Consultando el historial deportivo…")}</p>
            </section>
          ) : q.isError || !data ? (
            <section className={panel + " mt-5"}>
              <p role="alert">{tr("No pudimos cargar el análisis. Los datos no se sustituyen por estimaciones.")}</p>
              <button
                type="button"
                onClick={() => q.refetch()}
                className="mt-4 rounded-xl bg-analytics-signal px-4 py-2.5 text-sm font-bold text-analytics-signal-ink transition-colors hover:bg-analytics-signal/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal"
              >{tr("Reintentar")}</button>
            </section>
          ) : (
            <div key={data.league.id} ref={blocks} tabIndex={-1} aria-busy={q.isPlaceholderData} className={`analytics-blocks outline-none transition-opacity ${q.isPlaceholderData ? "opacity-50" : ""}`}>
              {tab === "trends" && <MatchHub data={data} onTeam={compareTeam} onPair={comparePair} />}
              {tab === "trends" && <LeagueClubs league={data.league.id} />}
              {tab === "trends" && <PowerRanking data={data} label={<BlockLabel>{tr("Índices propios")}</BlockLabel>} onTeam={compareTeam} />}
              {tab === "trends" && <SeasonOutlook key={data.league.id} data={data} label={<BlockLabel gold>{tr("Modelo estadístico")}</BlockLabel>} onTeam={compareTeam} />}
              {tab === "trends" && <RankingSection data={data} onTeam={compareTeam} />}
              {tab === "trends" && data.baseline?.matches > 0 && <LeagueProfile baseline={data.baseline} name={data.league.name} last={data.coverage.last} />}
              {tab === "trends" && data.teams.length > 1 && (
                <ViewInvite title={tr("¿Tienes un partido en mente?")} text={tr("Enfrenta a dos equipos: 17 mercados, calculadora de cuotas e historial entre ambos.")} action={tr("Abrir el Comparador")} onClick={() => openView("compare")} />
              )}
              {tab === "compare" ? (
                <>
                  {data.upcoming.length > 0 && (
                    <section className={panel + " mt-5"}>
                      <h2 className="flex items-center gap-2 font-sans text-xl font-extrabold tracking-tight sm:text-2xl">
                        <CalendarDays className="size-5 text-analytics-signal" aria-hidden="true" />{tr(" Análisis previo")}</h2>
                      <p className="mt-1 text-sm text-analytics-muted">{tr("Próximos encuentros guardados · hora del centro de México")}</p>
                      <div className="mt-4 grid gap-2 sm:grid-cols-2">
                        {data.upcoming.map((m) => (
                          <button
                            type="button"
                            key={m.fixture_id}
                            aria-pressed={data.fixture?.fixture_id === m.fixture_id}
                            onClick={() => update({ fixture: m.fixture_id, teamA: undefined, teamB: undefined, venue: "split" })}
                            className={`flex min-w-0 items-center gap-2 rounded-xl border p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-analytics-signal ${data.fixture?.fixture_id === m.fixture_id ? "border-analytics-signal bg-analytics-signal/10" : "border-analytics-line bg-analytics-panel-strong hover:border-analytics-signal/60"}`}
                          >
                            <div className="min-w-0 flex-1">
                              <span className="block break-words text-sm font-bold">{tr("{0} vs. {1}", [m.home_team_name, m.away_team_name])}</span>
                              <span className="text-xs text-analytics-muted">{kickoffTime(m.kickoff_at)}</span>
                            </div>
                            <ChevronRight className="size-4 shrink-0 text-analytics-signal" aria-hidden="true" />
                          </button>
                        ))}
                      </div>
                    </section>
                  )}
                  {data.requestedFixtureUnavailable && (
                    <p role="status" className="mt-3 text-sm text-analytics-muted">{tr("El partido seleccionado ya no está disponible como próximo encuentro. Mostramos la comparación general.")}</p>
                  )}
                  <section className={panel + " mt-5"}>
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <BlockLabel>{tr("Comparativa directa")}</BlockLabel>
                        <h2 className="mt-1 font-sans text-xl font-extrabold tracking-tight sm:text-2xl">
                          {data.fixture ? tr("Comparación previa al partido") : tr("Comparación de equipos")}
                        </h2>
                      </div>
                      {data.fixture && (
                        <button className="text-sm font-bold text-analytics-signal underline underline-offset-2" onClick={() => update({ fixture: undefined })}>{tr("Comparación libre")}</button>
                      )}
                    </div>
                    {data.teams.length < 2 ? (
                      <p className="mt-4 text-sm text-analytics-muted">{tr("Todavía no hay información suficiente para comparar dos equipos.")}</p>
                    ) : (
                      <>
                        <div className="mt-4 grid gap-3 sm:grid-cols-2">
                          {(["a", "b"] as const).map((side) => (
                            <label key={side} className="min-w-0 text-xs font-semibold text-analytics-muted">
                              {side === "a" ? tr("Equipo A") : tr("Equipo B")}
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
                        {data.a && data.b && (
                          <button
                            type="button"
                            onClick={() => update({ teamA: data.b!.team.id, teamB: data.a!.team.id, fixture: undefined })}
                            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-analytics-line px-4 text-sm font-bold transition-colors hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-gold"
                          >
                            <GitCompareArrows className="size-4 text-analytics-signal" aria-hidden="true" />{tr(" Intercambiar equipos")}</button>
                        )}
                        {data.a && data.b && <Comparison data={data} />}
                      </>
                    )}
                  </section>
                  <PowerDuel data={data} label={<BlockLabel>{tr("Índices propios")}</BlockLabel>} />
                  {data.a && data.b && (
                    <section className={panel + " mt-5"}>
                      <BlockLabel>{tr("Historial cruzado")}</BlockLabel>
                      <h2 className="mt-1 font-sans text-xl font-extrabold tracking-tight sm:text-2xl">{tr("Enfrentamientos directos")}</h2>
                      <p className="mt-1 text-sm text-analytics-muted">{tr("Historial de esta competición y temporada seleccionada, sin filtro de localía.")}</p>
                      {data.visibleResults !== null && data.h2hRecord.sample > 0 && (
                        <p className="mt-3 text-sm">
                          <strong>{data.h2hRecord.sample} {data.h2hRecord.sample === 1 ? "partido" : "partidos"}:</strong>{tr(" {0} ganados por {1}, {2} empatados y {3} ganados por {4}. Goles: {5}-{6}.", [data.h2hRecord.wins, data.a.team.name, data.h2hRecord.draws, data.h2hRecord.losses, data.b.team.name, data.h2hRecord.gf, data.h2hRecord.ga])}</p>
                      )}
                      {data.h2h.length > 0 && <GameList games={data.h2h} name={data.a.team.name} />}
                      {data.h2hRecord.sample === 0 && (
                        <p className="mt-4 text-sm text-analytics-muted">{tr("No tenemos enfrentamientos directos confirmados entre estos equipos en el historial seleccionado.")}</p>
                      )}
                    </section>
                  )}
                  <ViewInvite title={tr("¿Y el resto de {0}?", [data.league.name])} text="Hallazgos, camino al título y ranking de todos los equipos." action="Ver toda la liga" onClick={() => openView("trends")} />
                </>
              ) : null}

              {tab === "trends" && <LeagueSummary data={data} label={<BlockLabel>{tr("En pocas palabras")}</BlockLabel>} />}
              {tab === "trends" && !own && !!loaded?.races?.length && <TitleRaces races={loaded.races} />}

              <section className="mt-6" aria-labelledby="coverage-title">
                <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                  <div>
                    <BlockLabel>{tr("Corte de información")}</BlockLabel>
                    <h2 id="coverage-title" className="mt-1 font-sans text-xl font-extrabold tracking-tight">{tr("Cobertura del análisis")}</h2>
                  </div>
                  <span className="rounded-full border border-analytics-line px-3 py-1 text-[11px] font-semibold text-analytics-muted">{tr("Solo marcadores confirmados")}</span>
                </div>
                <dl className="grid grid-cols-2 gap-2 md:grid-cols-4">
                  {[
                    [tr("Partidos válidos"), String(data.coverage.matches)],
                    [tr("Equipos identificados"), String(data.coverage.teams)],
                    [tr("Desde"), day(data.coverage.first)],
                    [tr("Último marcador"), day(data.coverage.last)],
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

              {data.archive && !FINISHED[data.league.id] && (
                <p className="mt-3 text-xs leading-relaxed text-analytics-muted sm:text-sm">{tr("Historial parcial y archivado hasta {0}. La ausencia de partidos posteriores no significa que no se hayan disputado. Para actividad actual consulta ", [day(data.coverage.last)])}<Link to="/resultados" className="font-semibold text-analytics-signal underline underline-offset-2">{tr("Resultados")}</Link>.
                </p>
              )}
              {data.coverage.truncated && (
                <p className="mt-3 text-sm text-analytics-muted">{tr("Se alcanzó el límite de registros recientes de esta consulta; el historial visible es parcial.")}</p>
              )}


              <section className="mt-4 min-w-0 rounded-2xl border border-analytics-line bg-analytics-panel/60 p-3 text-xs leading-relaxed text-analytics-muted sm:mt-5 sm:p-5">
                <h2 className="flex items-center gap-2 font-sans text-sm font-extrabold text-analytics-ink">
                  <Info className="size-4 shrink-0 text-analytics-signal" aria-hidden="true" />{tr(" Fuente y metodología")}</h2>
                <p className="mt-2">{tr(data.source)}</p>
                {data.archive && (
                  <p className="mt-1 break-words">{tr("Licencias: ")}<a href="https://creativecommons.org/publicdomain/zero/1.0/" target="_blank" rel="noreferrer" className="font-semibold text-analytics-signal underline underline-offset-2">{tr("CC0 1.0")}</a>
                    {data.archive.license === "CC-BY-SA-4.0" && <> · <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="font-semibold text-analytics-signal underline underline-offset-2">{tr("CC BY-SA 4.0")}</a></>}
                    {data.archive.sources.some((s) => s.license === "CC-BY-4.0") && <> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer" className="font-semibold text-analytics-signal underline underline-offset-2">{tr("CC BY 4.0")}</a> · <a href="https://jingbifen.net" target="_blank" rel="noreferrer" className="font-semibold text-analytics-signal underline underline-offset-2">{tr("Jingbifen (jingbifen.net)")}</a></>}
                  </p>
                )}
                <p className="mt-2">
                  {data.archive ? <>{tr("Archivo consultado: {0}", [data.archive.retrieved])}</> : <>{tr("Actualizado: {0}", [day(data.coverage.updatedAt)])}</>}{tr(" · Último marcador: {0}.", [day(data.coverage.last)])}</p>
                <p className="mt-2">
                  <strong className="text-analytics-ink">{tr("+18 · Juego responsable.")}</strong>{tr(" Datos históricos, no predicciones ni garantías. No incluyen cuotas, lesiones ni alineaciones.")}</p>
                <details className="group mt-2 border-t border-analytics-line">
                  <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 py-2 font-semibold text-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal [&::-webkit-details-marker]:hidden">{tr("Ver metodología, limitaciones y fuentes")}<ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden="true" />
                  </summary>
                  <div className="space-y-2 pb-1">
                    <p>{tr("{0} La fuente puede omitir jornadas; una racha termina al agotarse el historial disponible y puede ser mayor en la realidad.", [tr(data.methodology)])}</p>
                    <p>{tr("Si apuestas, usa estos datos solo como contexto: una muestra corta puede cambiar con un solo partido.")}</p>
                    {data.archive && (
                      <>
                        <p>
                          {data.archive.license === "CC-BY-SA-4.0" && <>{tr("Marcadores de los 90 minutos, contrastados entre fuentes. Cuando la fuente confirma el resultado pero no el día, se indica la jornada o los meses en que se jugó y el orden es aproximado. ")}</>}{data.archive.license === "CC0-1.0 + CC-BY-4.0" && <>{tr("Fechas convertidas de Beijing a la jornada europea; nombres normalizados y registros repetidos excluidos. ")}</>}{tr("Escudos: marcas de cada club, solo con fines de identificación · datos de archivo, no de la API de resultados en vivo.")}</p>
                        {data.archive.sources.map((src) => (
                          <p key={`${src.repo}/${src.path}/${src.blob}`} className="break-words">
                            <a target="_blank" rel="noreferrer" href={src.license === "CC-BY-SA-4.0" ? `https://${src.repo}/wiki/Special:Permalink/${src.blob}` : `https://github.com/${src.repo}/blob/${src.license ? "HEAD" : "master"}/${src.path}`} className="text-analytics-signal underline underline-offset-2">{src.repo} / {src.path}</a>{src.rows === 0 ? tr(" · {0} marcadores usados para contrastar", [src.totalEntries]) : tr(" · {0} marcadores incorporados de {1} registros {2}", [src.rows, src.totalEntries, src.license === "CC-BY-SA-4.0" ? tr("de la competición; CC BY-SA 4.0") : src.license ? tr("de la competición; CC BY 4.0") : tr("del archivo; CC0")])}</p>
                        ))}
                      </>
                    )}
                  </div>
                </details>
              </section>
            </div>
          )}
          {data && tab === "compare" && <LeagueClubs league={data.league.id} />}
          {/* After the analysis settles: a short loading page would fetch the news too early. */}
          <div ref={more}>{!q.isPending && <KeepReading />}</div>
        </div>
        <ViewBar view={tab} onChange={openView} after={cards} until={more} />
      </main>
      <SiteFooter />
    </div>
    </LeagueContext.Provider>
  );
}

function MatchHub({ data, onTeam, onPair }: { data: Analysis; onTeam: (id: number) => void; onPair: (a: number, b: number) => void }) {
  const base = data.baseline;
  const rates: Record<string, number | null | undefined> = {
    over25: base?.lines.find((l) => l.line === 2.5)?.rate,
    btts: base?.bothScoredRate,
    clean: base?.cleanSheetRate,
  };
  const phrase: Record<string, string> = {
    over25: tr("con más de 2.5 goles"),
    btts: tr("con gol de ambos equipos"),
    clean: tr("sin recibir gol"),
  };
  const findings = data.radar.filter((m) => m.id in phrase && m.entries.length);
  return (
    <section className="analytics-console relative mt-5 min-w-0 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-6">
      <div>
        <BlockLabel gold>{data.upcoming.length || data.planned.length ? tr("Match Center") : tr("Data Lab")}</BlockLabel>
        <h2 className="mt-1 font-display text-3xl font-normal tracking-wide sm:text-4xl">
          {data.upcoming.length || data.planned.length ? tr("Próximos partidos") : data.archive ? tr("Hallazgos del archivo") : tr("Hallazgos de la temporada")}
        </h2>
        {data.upcoming.length ? (
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {data.upcoming.slice(0, 6).map((m) => (
              <Link
                key={m.fixture_id}
                to="/analytics/partido/$slug"
                params={{ slug: matchSlug(m.home_team_name, m.away_team_name, m.fixture_id) }}
                data-match-link
                className="min-w-0 rounded-xl border border-analytics-line bg-analytics-panel-strong p-3 text-left transition-colors hover:border-analytics-gold focus-visible:outline-2 focus-visible:outline-analytics-gold"
              >
                <span className="block text-xs text-analytics-muted">{kickoffTime(m.kickoff_at)}</span>
                <strong className="my-1 flex flex-wrap items-center gap-x-2 gap-y-1"><Club name={m.home_team_name} />{tr(" vs. ")}<Club name={m.away_team_name} /></strong>
                <span className="text-xs font-semibold text-analytics-gold">{tr("Ver análisis del partido →")}</span>
              </Link>
            ))}
          </div>
        ) : data.planned.length ? null : (
          <p className="mt-2 max-w-3xl text-sm text-analytics-muted">{tr("No hay próximos encuentros en esta consulta. Esto no confirma que no haya partidos programados: revisa el ")}<Link to="/calendario" className="font-semibold text-analytics-gold underline underline-offset-2">{tr("calendario")}</Link>{tr(". El radar y el comparador siguen disponibles.")}</p>
        )}
        {data.planned.length > 0 && (
          <>
            <p className="mt-3 max-w-3xl text-sm text-analytics-muted">{tr("{0}Elige uno para comparar a los equipos.", [data.planned.some((m) => !m.kickoff) && tr("Las fechas por confirmar pueden moverse uno o dos días. ")])}</p>
            <PlannedMatches matches={data.planned} onPick={onPair} />
          </>
        )}
        {findings.length ? (
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            {findings.map((m) => {
              const e = m.entries[0];
              const rate = rates[m.id];
              return (
                <article key={m.id} className="flex min-w-0 flex-col rounded-xl border border-analytics-line bg-analytics-panel-strong p-4">
                  <p className="text-xs font-semibold text-analytics-muted">{tr(m.label)}</p>
                  <p className="mt-2 font-display text-5xl leading-none tabular-nums">
                    <CountUp value={Math.round((e.value * e.sample) / 100)} />
                    <span className="text-2xl text-analytics-muted">{tr(" de {0}", [e.sample])}</span>
                  </p>
                  <div className="mt-3 flex items-center gap-3">
                    <TeamCrest name={e.team.name} className="size-10" />
                    <p className="min-w-0 break-words text-sm">
                      <strong>{e.team.name}</strong> {phrase[m.id]}.
                    </p>
                  </div>
                  <div aria-hidden="true" className="relative mt-3 h-2 rounded-full bg-analytics-line">
                    <span className="analytics-grow block h-full rounded-full bg-analytics-signal" style={{ width: `${e.value}%` }} />
                    {rate != null && <span className="absolute -top-1 h-4 w-0.5 bg-analytics-gold" style={{ left: `${rate}%` }} />}
                  </div>
                  <p className="mt-2 text-xs text-analytics-muted">
                    {fmt(e.value)}%{rate != null && <>{tr(" · promedio de la liga {0}%", [fmt(rate)])}</>}
                  </p>
                  <p className="mt-1 text-xs text-analytics-muted">{tr("{0}hasta {1}", [m.leaders > 1 && tr("Empatado con {0} {1} más · ", [m.leaders - 1, m.leaders === 2 ? "equipo" : "equipos"]), day(e.last)])}</p>
                  <div className="mt-auto pt-3">
                    <button type="button" onClick={() => onTeam(e.team.id)} className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-analytics-gold px-3 text-sm font-bold text-analytics-gold transition-colors hover:bg-analytics-gold hover:text-[#0E1217] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-gold">
                      <GitCompareArrows className="size-4 shrink-0" aria-hidden="true" />{tr(" Comparar: {0}", [e.team.name])}</button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <p className="mt-4 text-sm text-analytics-muted">{tr("Ningún equipo reúne la ventana completa con estos filtros. Prueba una ventana menor.")}</p>
        )}
        <p className="mt-3 text-xs text-analytics-muted">{tr("Línea dorada: promedio de la competición en los mismos partidos. Son conteos de partidos ya jugados, no pronósticos.")}</p>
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
    [tr("Local"), b.homeWinRate ?? 0, "bg-analytics-signal"],
    [tr("Empate"), b.drawRate ?? 0, "bg-analytics-draw"],
    [tr("Visitante"), b.awayWinRate ?? 0, "bg-analytics-gold"],
  ];
  return (
    <section className={panel + " mt-5"} aria-labelledby="league-profile-title">
      <BlockLabel>{tr("Perfil de la competición")}</BlockLabel>
      <h2 id="league-profile-title" className="mt-1 font-display text-3xl font-normal tracking-wide">{tr("Cómo se juega: {0}", [name])}</h2>
      <p className="text-xs text-analytics-muted">{tr("{0} partidos analizados · hasta {1} · frecuencias observadas, no pronósticos", [b.matches, day(last)])}</p>
      <div className="mt-5 grid gap-6 lg:grid-cols-2">
        <div className="min-w-0">
          <h3 className="font-sans text-sm font-extrabold">{tr("Resultado final")}</h3>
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
          <h3 className="mt-5 font-sans text-sm font-extrabold">{tr("Total de goles por partido")}</h3>
          <p className="text-xs text-analytics-muted">{tr("Promedio: {0} goles · ambos equipos anotan: {1}%", [fmt(b.goalsAvg, 2), fmt(b.bothScoredRate)])}</p>
          <dl className="mt-3 space-y-2.5">
            {b.lines.map(({ line, rate }) => (
              <div key={line} className="grid grid-cols-[88px_minmax(0,1fr)_52px] items-center gap-2 text-xs sm:text-sm">
                <dt className="font-semibold">{tr("Más de {0}", [line])}</dt>
                <dd aria-hidden="true" className="h-2.5 rounded-full bg-analytics-line/50"><span className="analytics-grow block h-full rounded-full bg-analytics-signal" style={{ width: `${rate ?? 0}%` }} /></dd>
                <dd className="text-right font-extrabold tabular-nums">{fmt(rate)}%</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="min-w-0">
          <h3 className="font-sans text-sm font-extrabold">{tr("Mapa de calor de marcadores")}</h3>
          <p className="text-xs text-analytics-muted">{tr("Porcentaje de partidos con cada marcador. Filas: goles del local; columnas: goles del visitante.")}</p>
          <table className="mt-3 w-full table-fixed border-separate border-spacing-0.5 text-center text-[11px] tabular-nums sm:text-xs">
            <caption className="sr-only">{tr("Frecuencia de marcadores finales en {0} partidos", [b.matches])}</caption>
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
                    <td key={a} title={tr("{0}-{1}: {2} de {3} partidos", [label(h), label(a), n, b.matches])} className="analytics-cell rounded py-2.5 font-semibold" style={{ ...heat((n / max) * 100), animationDelay: `${(h + a) * 45}ms` }}>
                      {n ? fmt((n / b.matches) * 100) : "–"}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-analytics-muted">{tr("Más repetidos: {0}", [top.map((x) => tr("{0}-{1} ({2} partidos)", [x.h, x.a, x.n])).join(" · ")])}</p>
        </div>
      </div>
    </section>
  );
}

function RankingSection({ data, onTeam }: { data: Analysis; onTeam: (id: number) => void }) {
  const metrics = data.radar.filter((m) => m.entries.length > 0);
  const [selected, setSelected] = useState("");
  const [all, setAll] = useState(false);
  const metric = metrics.find((m) => m.id === selected) ?? metrics[0];
  if (!metric)
    return (
      <section className={panel + " mt-5"} aria-labelledby="radar-title">
        <BlockLabel>{tr("Rankings descriptivos")}</BlockLabel>
        <h2 id="radar-title" className="font-display text-3xl font-normal tracking-wide">{tr("Radar Analytics")}</h2>
        <p className="mt-2 text-sm text-analytics-muted">{tr("Ningún equipo reúne {0} partidos con estos filtros. Prueba una muestra menor.", [data.filters.window])}</p>
      </section>
    );
  const suffix = metric.unit === "%" ? "%" : "";
  const max = suffix ? 100 : Math.max(1, ...metric.entries.map((e) => e.value));
  const leader = metric.entries[0];
  const sorted = [...(data.table ?? [])].sort((x, y) => {
    const a = x.values[metric.id],
      b = y.values[metric.id];
    if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
    return (metric.lowerIsBetter ? a - b : b - a) || x.team.name.localeCompare(y.team.name, "es");
  });
  const rows = all ? sorted : sorted.slice(0, 10);
  return (
    <section className={panel + " mt-5"} aria-labelledby="radar-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <BlockLabel>{tr("Rankings descriptivos")}</BlockLabel>
          <h2 id="radar-title" className="mt-1 font-display text-3xl font-normal tracking-wide">{tr("Radar Analytics")}</h2>
          <p className="text-xs text-analytics-muted">{tr("Últimos {0} partidos de cada equipo · hasta {1} · frecuencias observadas, no pronósticos", [data.filters.window, day(data.coverage.last)])}</p>
        </div>
        <label className="w-full text-xs font-semibold text-analytics-muted sm:w-72">{tr("Indicador")}<select className={control + " mt-1"} value={metric.id} onChange={(e) => setSelected(e.target.value)}>
            {metrics.map((m) => <option key={m.id} value={m.id}>{tr(m.label)}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="flex min-w-0 flex-col justify-center rounded-xl border border-analytics-line border-l-4 border-l-analytics-signal bg-analytics-panel p-4">
          <p className="mb-2 flex items-center gap-2 text-xs font-bold">
            <LeagueLogo league={data.league.id} className="size-6" /> {data.league.name} · {tr(metric.label)}
          </p>
          <p className="text-xs text-analytics-muted">
            {metric.leaders > 1 ? tr("Uno de {0} equipos empatados en el primer lugar", [metric.leaders]) : tr("Primer equipo del ranking")}
          </p>
          <p className="mt-2 font-display text-3xl"><Club name={leader.team.name} crest="size-12" /></p>
          <p className="mt-1 font-display text-6xl leading-none text-analytics-signal tabular-nums"><CountUp value={leader.value} digits={2} />{suffix}</p>
          <p className="mt-2 text-xs text-analytics-muted">
            {suffix ? tr("{0} de {1} partidos", [Math.round((leader.value * leader.sample) / 100), leader.sample]) : tr("{0} · {1} partidos", [tr(metric.unit), leader.sample])}
            {metric.lowerIsBetter && " · menos es mejor"}
          </p>
        </div>
        <div className="min-w-0 space-y-2">
          {metric.entries.map((e, i) => (
            <button key={e.team.id} type="button" onClick={() => onTeam(e.team.id)} className="block w-full min-w-0 rounded-lg p-1.5 text-left hover:bg-analytics-panel-strong focus-visible:outline-2 focus-visible:outline-analytics-signal">
              <span className="flex items-baseline justify-between gap-2 text-sm">
                <Club name={e.team.name} className="font-semibold" />
                <strong className="shrink-0 tabular-nums">{fmt(e.value, 2)}{suffix}</strong>
              </span>
              <span className="mt-1 block h-3 overflow-hidden rounded bg-analytics-line/50">
                <span key={metric.id} className={"analytics-grow block h-full rounded " + (i === 0 ? "bg-analytics-signal" : "bg-analytics-gold")} style={{ width: `${Math.max(0, Math.min(100, (e.value / max) * 100))}%` }} />
              </span>
            </button>
          ))}
        </div>
      </div>

      {sorted.length > 0 && (
        <>
          <h3 className="mt-6 font-sans text-sm font-extrabold">{tr("Todos los indicadores por equipo")}</h3>
          <p className="text-xs text-analytics-muted">{tr("Toca una columna para ordenar o un equipo para compararlo.")}<span className="lg:hidden">{tr(" Desliza la tabla para ver más.")}</span></p>
          <div className="mt-2 scroll-pl-40 overflow-x-auto rounded-xl border border-analytics-line sm:scroll-pl-56" tabIndex={0} role="region" aria-label={tr("Tabla de indicadores por equipo")}>
            <table data-ranking className="w-full min-w-[860px] border-separate border-spacing-0 text-center text-xs tabular-nums">
              <thead>
                <tr>
                  <th scope="col" className="sticky left-0 z-10 w-28 border-r border-analytics-line bg-analytics-panel px-2 text-left font-bold min-[380px]:w-36 sm:w-52 sm:px-3">{tr("Equipo")}</th>
                  {metrics.map((m) => (
                    <th key={m.id} scope="col" aria-sort={m.id !== metric.id ? "none" : m.lowerIsBetter ? "ascending" : "descending"} className={m.id === metric.id ? "border-b-4 border-analytics-signal" : "border-b-4 border-transparent"}>
                      <button type="button" title={tr(m.label)} onClick={() => setSelected(m.id)} className="min-h-11 w-full px-1 font-bold leading-tight hover:text-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal">
                        {tr(SHORT[m.id] ?? m.label)}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.team.id}>
                    <th scope="row" className="sticky left-0 z-10 border-r border-t border-analytics-line bg-analytics-panel text-left">
                      <button type="button" onClick={() => onTeam(row.team.id)} className="min-h-11 w-full break-words px-2 py-1 text-left sm:px-3 font-semibold hover:text-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal"><Club name={row.team.name} /></button>
                    </th>
                    {metrics.map((m) => {
                      const value = row.values[m.id];
                      return (
                        <td key={m.id} className={`border-t border-white ${m.id === metric.id ? "font-extrabold" : ""}`} style={m.unit === "%" ? heat(value ?? 0) : undefined}>
                          {fmt(value, m.unit === "%" ? 0 : 2)}{m.unit === "%" && value !== null ? "%" : ""}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {sorted.length > 10 && (
            <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="mt-3 min-h-11 w-full rounded-xl border border-analytics-line text-sm font-bold hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal">
              {all ? tr("Ver solo 10") : tr("Ver los {0} equipos", [sorted.length])}
            </button>
          )}
        </>
      )}
      <p className="mt-3 text-xs leading-relaxed text-analytics-muted">{tr("No son posiciones oficiales, recomendaciones de apuestas ni probabilidades de resultados futuros. Solo compiten equipos con {0} partidos disponibles y actividad en la temporada más reciente de la selección.", [data.filters.window])}</p>
    </section>
  );
}

function GoalMatrix({ summary, name }: { summary: Summary; name: string }) {
  if (!summary.games.length) return null;
  const games = [...summary.games].reverse();
  return (
    <article className="min-w-0 rounded-xl border border-analytics-line p-3 sm:p-4">
      <h3 className="font-sans text-sm font-bold"><Club name={name} /> <span className="font-normal text-analytics-muted">{tr("· mapa de goles")}</span></h3>
      <div className="mt-3 grid grid-cols-5 gap-1">
        {games.map((g) => (
          <div key={g.id} title={`${g.opponent} · ${g.gf}-${g.ga} · ${when(g)}`} className="rounded p-2 text-center text-sm font-bold tabular-nums" style={heat(Math.min(g.gf + g.ga, 5) * 20)}>
            {g.gf + g.ga}
            <span className="block text-[11px] font-normal">{g.gf}-{g.ga}</span>
          </div>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-1 text-[11px] text-analytics-muted">
        <span className="mr-1">{tr("Goles totales")}</span>
        {[0, 1, 2, 3, 4, 5].map((n) => (
          <span key={n} className="flex h-5 w-6 items-center justify-center rounded-sm font-semibold" style={heat(n * 20)}>{n === 5 ? "5+" : n}</span>
        ))}
      </div>
      <p className="mt-2 text-xs text-analytics-muted">{tr("Debajo, el marcador visto desde el equipo. De más antiguo a más reciente.")}</p>
    </article>
  );
}

function ResultDonut({ summary, name }: { summary: Summary; name: string }) {
  if (!summary.sample) return null;
  const parts: [string, number, string][] = [
    [tr("Ganados"), summary.wins, "#098926"],
    [tr("Empatados"), summary.draws, "#DE9300"],
    [tr("Perdidos"), summary.losses, "var(--analytics-ink)"],
  ];
  return (
    <article className="min-w-0 rounded-xl border border-analytics-line p-3 sm:p-4">
      <h3 className="font-sans text-sm font-bold"><Club name={name} /></h3>
      <svg viewBox="0 0 140 140" className="mx-auto mt-2 w-full max-w-40" role="img" aria-label={`${name}: ${parts.map(([k, n]) => `${n} ${k.toLowerCase()}`).join(", ")}`}>
        {parts.map(([k, n, color], i) => {
          const share = (n / summary.sample) * 100;
          const start = (parts.slice(0, i).reduce((sum, p) => sum + p[1], 0) / summary.sample) * 100;
          // A small surface gap separates segments unless one fills the ring.
          const length = share === 100 ? 100 : Math.max(0, share - 1);
          return n ? <circle key={`${k}-${name}`} className="analytics-arc" cx="70" cy="70" r="55" pathLength="100" fill="none" style={{ stroke: color }} strokeWidth="14" strokeDasharray={`${length} ${100 - length}`} strokeDashoffset={-start} transform="rotate(-90 70 70)" /> : null;
        })}
        <text x="70" y="74" textAnchor="middle" fontSize="28" fill="currentColor" className="font-display">{fmt(summary.winRate)}%</text>
        <text x="70" y="90" textAnchor="middle" fontSize="11" fill="currentColor">{tr("Victorias")}</text>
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
    [tr("Puntos por partido"), s.pointsAvg, t.pointsAvg],
    [tr("Victorias"), s.winRate, t.winRate, "%"],
    [tr("Goles a favor por partido"), s.gfAvg, t.gfAvg],
    [tr("Goles en contra por partido"), s.gaAvg, t.gaAvg],
    [tr("Porterías a cero"), s.cleanSheetRate, t.cleanSheetRate, "%"],
    [tr("Partidos sin perder"), s.unbeatenRate, t.unbeatenRate, "%"],
    // With a venue filter one of these rows would always be empty.
    ...(data.filters.venue === "all"
      ? ([
          [tr("Victorias como local"), s.homeWinRate, t.homeWinRate, "%"],
          [tr("Victorias como visitante"), s.awayWinRate, t.awayWinRate, "%"],
        ] as [string, number | null, number | null, string?][])
      : []),
  ];

  return (
    <>
      <div className="mt-5 grid gap-3 md:grid-cols-2">
        {[a, b].map(({ team, summary: x }, i) => (
          <article key={team.id} className={`min-w-0 rounded-2xl border border-t-4 bg-analytics-panel p-4 sm:p-5 ${i ? "border-analytics-gold" : "border-analytics-signal"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className={`rounded-full border px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest ${i ? "border-analytics-gold text-analytics-ink" : "border-analytics-signal text-analytics-signal"}`}>{tr("Equipo {0}{1}", [i ? "B" : "A", data.filters.venue === "split" ? (i ? " · fuera" : tr(" · en casa")) : ""])}</span>
              <span className="text-[11px] text-analytics-muted">{tr("Muestra: {0}/{1} · {2} disponibles", [x.sample, x.requested, x.totalAvailable])}</span>
            </div>
            <h3 className="mt-3 break-words font-sans text-xl font-extrabold tracking-tight sm:text-2xl"><Club name={team.name} crest="size-12" className="gap-3" /></h3>
            <p className="mt-1 text-xs text-analytics-muted">{x.games.length === x.sample && x.sample ? <>{when(x.games.at(-1)!)} – {when(x.games[0])}</> : <>{day(x.first)} – {day(x.last)}</>}</p>
            {x.sample < x.requested && <p className="mt-2 text-xs font-semibold text-analytics-muted">{tr("Historial insuficiente para la ventana completa.")}</p>}

            <dl className="mt-4 grid grid-cols-3 gap-2 border-y border-analytics-line py-4">
              <div className="min-w-0">
                <dt className="text-[10px] leading-tight text-analytics-muted">{tr("Puntos / partido")}</dt>
                <dd className={`mt-1 font-sans text-2xl font-extrabold tabular-nums ${i ? "text-analytics-ink" : "text-analytics-signal"}`}>{fmt(x.pointsAvg, 2)}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] leading-tight text-analytics-muted">{tr("Victorias")}</dt>
                <dd className="mt-1 font-sans text-2xl font-extrabold tabular-nums">{x.winRate === null ? "—" : `${fmt(x.winRate)}%`}</dd>
              </div>
              <div className="min-w-0">
                <dt className="text-[10px] leading-tight text-analytics-muted">{tr("Dif. de goles")}</dt>
                <dd className="mt-1 font-sans text-2xl font-extrabold tabular-nums">{count(x.goalDifference, x.sample)}</dd>
              </div>
            </dl>

            <FormSparkline games={x.games} name={team.name} side={i ? "b" : "a"} />

            <div className="mt-4">
              <p className="text-[11px] font-semibold text-analytics-muted">{tr("Forma reciente · más reciente primero")}</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {x.games.length ? (
                  x.games.map((g) => (
                    <span
                      key={g.id}
                      title={`${g.opponent}, ${g.gf}-${g.ga}`}
                      aria-label={tr("{0} contra {1}, {2}", [g.result === "G" ? tr("Ganado") : g.result === "E" ? tr("Empatado") : tr("Perdido"), g.opponent, `${g.gf}-${g.ga}`])}
                      className={`flex size-7 items-center justify-center rounded-md text-xs font-extrabold text-analytics-result-ink ${g.result === "G" ? "bg-analytics-win" : g.result === "E" ? "bg-analytics-draw" : "bg-analytics-loss"}`}
                    >
                      {tr(g.result)}
                    </span>
                  ))
                ) : (
                  <span className="rounded-lg border border-dashed border-analytics-line px-3 py-2 text-sm text-analytics-muted">{tr("Sin partidos")}</span>
                )}
              </div>
            </div>
          </article>
        ))}
      </div>
      {data.visibleResults !== null && (
        <p className="mt-3 text-xs text-analytics-muted">{tr("Se muestran hasta {0} resultados recientes por equipo; los promedios y porcentajes usan toda la muestra indicada.", [data.visibleResults])}</p>
      )}
      <p className="mt-3 text-xs text-analytics-muted">{tr("G = ganado · E = empatado · P = perdido · más reciente primero.")}</p>
      <MarketTable data={data} nameA={a.team.name} nameB={b.team.name} />
      <OddsCalculator data={data} nameA={a.team.name} nameB={b.team.name} />
      <ShareComparison data={data} nameA={a.team.name} nameB={b.team.name} />
      <div className="mt-5 grid grid-cols-2 gap-2"><ResultDonut summary={s} name={a.team.name}/><ResultDonut summary={t} name={b.team.name}/></div>
      <div className="mt-3 grid gap-2 md:grid-cols-2"><GoalMatrix summary={s} name={a.team.name}/><GoalMatrix summary={t} name={b.team.name}/></div>

      <div className="mt-6">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h3 className="font-sans text-base font-extrabold tracking-tight">{tr("Comparativa por indicador")}</h3>
          <span className="text-[10px] font-bold uppercase tracking-widest text-analytics-muted">A · B</span>
        </div>
        <div className="space-y-5">
          {metrics.map(([label, x, y, suffix]) => <Metric key={label} label={label} a={x} b={y} suffix={suffix} />)}
        </div>
      </div>

      <details className="mt-6 rounded-xl border border-analytics-line p-3 sm:p-4">
        <summary className="min-h-8 cursor-pointer text-sm font-extrabold">{tr("Estadística completa: totales, rachas y parciales")}</summary>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {[a, b].map(({ team, summary: x }, i) => (
          <section key={team.id} className="min-w-0 rounded-xl border border-analytics-line bg-analytics-panel-strong p-4">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className={`size-2 rounded-full ${i ? "bg-analytics-gold" : "bg-analytics-signal"}`} />
              <h3 className="font-sans font-extrabold"><Club name={team.name} /></h3>
            </div>
            <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-3 text-sm">
              {[
                [tr("Ganados"), count(x.wins, x.sample)],
                [tr("Empatados"), count(x.draws, x.sample)],
                [tr("Perdidos"), count(x.losses, x.sample)],
                [tr("Goles anotados"), count(x.gf, x.sample)],
                [tr("Goles recibidos"), count(x.ga, x.sample)],
                [tr("Diferencia"), count(x.goalDifference, x.sample)],
                [tr("Ambos anotaron"), count(x.bothScored, x.sample)],
                [tr("Sin marcar"), count(x.failedToScore, x.sample)],
                [tr("Racha de victorias"), count(x.winStreak, x.sample)],
                [tr("Racha sin derrota"), count(x.unbeatenStreak, x.sample)],
                [tr("Racha anotando"), count(x.scoringStreak, x.sample)],
              ].map(([k, v]) => (
                <div key={k} className="min-w-0 border-b border-analytics-line/60 pb-2">
                  <dt className="text-xs text-analytics-muted">{k}</dt>
                  <dd className="mt-0.5 font-sans text-lg font-extrabold tabular-nums">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 rounded-lg border border-analytics-line bg-analytics-bg/60 p-3 text-xs leading-relaxed text-analytics-muted">
              <strong className="text-analytics-ink">{tr("Parciales:")}</strong>{tr(" {0}/{1} partidos con marcador al descanso.", [x.halfSample, x.sample])}{x.halfSample ? <p className="mt-1">{tr("Gol en primera mitad: {0}% · Gol en segunda mitad: {1}%", [fmt(x.firstHalfGoalRate), fmt(x.secondHalfGoalRate)])}</p> : <p className="mt-1">{tr("Sin parciales confirmados.")}</p>}
            </div>
            <div className="mt-3 text-xs leading-relaxed text-analytics-muted">{tr("Local: {0} partidos ({1}G / {2}E / {3}P) · Visitante: {4} partidos ({5}G / {6}E / {7}P)", [x.home.sample, x.home.wins, x.home.draws, x.home.losses, x.away.sample, x.away.wins, x.away.draws, x.away.losses])}</div>
          </section>
        ))}
      </div>
      </details>

      <section className="mt-5 rounded-xl border border-analytics-signal/30 bg-analytics-signal/5 p-4">
        <h3 className="flex items-center gap-2 font-sans font-extrabold">
          <Activity className="size-4 text-analytics-signal" aria-hidden="true" />{tr(" Lectura de los datos")}</h3>
        <div className="mt-2 space-y-2 text-sm leading-relaxed text-analytics-muted">
          <p>{interpret(a.team.name, s, b.team.name, t)}</p>
          {[a, b].map(({ team, summary: x }) =>
            x.previous ? (
              <p key={team.id}>{tr("{0}: {1} puntos por partido en los últimos {2}, frente a {3} en los {4} anteriores.", [team.name, fmt(x.pointsAvg, 2), x.sample, fmt(x.previous.pointsAvg, 2), x.previous.sample])}</p>
            ) : null,
          )}
          {(!s.previous || !t.previous) && (
            <p className="text-xs">{tr("La evolución frente al periodo anterior solo se muestra cuando existen dos ventanas completas del mismo tamaño.")}</p>
          )}
        </div>
      </section>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        {[a, b].map((x) => (
          <section key={x.team.id} className="min-w-0">
            <h3 className="flex items-center gap-2 break-words font-sans font-extrabold"><TeamCrest name={x.team.name} className="size-7" />{tr(" Últimos partidos de {0}", [x.team.name])}</h3>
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
      <svg viewBox={`0 0 ${width} ${height}`} className="h-16 w-full" role="img" aria-label={tr("Puntos por encuentro de {0}, del más antiguo al más reciente: {1}", [name, values.join(", ")])}>
        <line x1={pad} x2={width - pad} y1={height - pad} y2={height - pad} className="stroke-analytics-line" strokeWidth="1" />
        <line x1={pad} x2={width - pad} y1={height / 2} y2={height / 2} className="stroke-analytics-line" strokeWidth="1" strokeDasharray="3 5" />
        <polyline className="analytics-line" pathLength="1" points={points.join(" ")} fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        {last && <circle cx={last[0]} cy={last[1]} r="4" fill="currentColor" />}
      </svg>
      <figcaption className="mt-1 flex items-center justify-between gap-2 text-[10px] text-analytics-muted">
        <span>{tr("Puntos por encuentro")}</span>
        <span>{tr("Más antiguo → reciente")}</span>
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
        <p className="text-center text-[10px] text-analytics-muted">{tr("Sin datos comparables para ambos equipos.")}</p>
      )}
    </div>
  );
}

function interpret(an: string, a: Summary, bn: string, b: Summary) {
  if (!a.sample || !b.sample)
    return tr("No existen suficientes resultados de ambos equipos para una comparación estadística.");
  if (a.sample !== b.sample || a.sample < a.requested || b.sample < b.requested)
    return tr("Muestras parciales: {0} ({1} partidos) y {2} ({3}). Consulta los promedios con cautela; no son ventanas completas equivalentes.", [an, a.sample, bn, b.sample]);
  const first = (a.pointsAvg ?? 0) > (b.pointsAvg ?? 0);
  if (a.pointsAvg === b.pointsAvg)
    return tr("Ambos equipos registran {0} puntos por partido dentro de la muestra de {1} encuentros. Sus perfiles de goles y porterías a cero permiten ampliar la comparación.", [fmt(a.pointsAvg, 2), a.sample]);
  return tr("{0} registra más puntos por encuentro en esta ventana de {1} partidos ({2} frente a {3}). Es una diferencia observada, no una predicción del próximo encuentro.", [first ? an : bn, a.sample, fmt(first ? a.pointsAvg : b.pointsAvg, 2), fmt(first ? b.pointsAvg : a.pointsAvg, 2)]);
}
