import { tr, locale } from "@/lib/i18n/core";
import { Link, useNavigate, useSearch } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Activity, ArrowRight, ArrowUpRight, CalendarDays, GitCompareArrows, Info, Ticket, TrendingUp, Trophy, Users, Zap } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { SportTabs } from "@/components/analytics/SportTabs";
import { usSportQuery } from "@/lib/analytics/us-sports.functions";
import {
  AXES,
  METRICS,
  SPORT_INFO,
  combinedAverage,
  implied,
  percentiles,
  power,
  ranks,
  teamBy,
  teamStar,
  type Leader,
  type LeaderBoard,
  type Metric,
  type UsAnalytics,
  type UsGame,
  type UsSport,
  type UsTeam,
} from "@/lib/analytics/us-sports";
import { heat } from "@/lib/analytics/format";
import { zoneTimes, BASE_TZ } from "@/lib/story-facts";
import { stickyHeader } from "@/lib/site-chrome";

const panel = "min-w-0 rounded-2xl border border-analytics-line bg-analytics-panel p-4 sm:p-6";
const control =
  "min-w-0 w-full rounded-xl border border-analytics-line bg-analytics-panel-strong px-2 py-3 text-sm font-semibold sm:px-3 text-analytics-ink transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal";
const sectionLabel = "text-[11px] font-extrabold uppercase tracking-[0.18em] text-analytics-signal";

type View = "radar" | "comparador";

/** Valor con el formato propio de cada estadística (el béisbol escribe .315, sin el cero). */
export function stat(v: number | null | undefined, digits: number, unit: "" | "%" = "") {
  if (v === null || v === undefined || !Number.isFinite(v)) return "—";
  const text = new Intl.NumberFormat(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(v);
  return (digits === 3 && Math.abs(v) < 1 ? text.replace(/^(-?)0(?=\D)/, "$1") : text) + unit;
}
const signed = (v: number | null | undefined, digits: number) => (v === null || v === undefined ? "—" : (v > 0 ? "+" : "") + stat(v, digits));

function Crest({ team, className = "size-6" }: { team: Pick<UsTeam, "logo">; className?: string }) {
  return (
    <img
      src={team.logo}
      alt=""
      width={48}
      height={48}
      loading="lazy"
      decoding="async"
      onError={(e) => { e.currentTarget.style.visibility = "hidden"; }}
      className={`shrink-0 object-contain ${className}`}
    />
  );
}

function TeamName({ team, short = false, className = "" }: { team: UsTeam; short?: boolean; className?: string }) {
  return (
    <span className={`flex min-w-0 items-center gap-2 ${className}`}>
      <Crest team={team} />
      <span className="min-w-0 break-words leading-tight">{short ? team.short : team.name}</span>
    </span>
  );
}

const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

function Avatar({ name, photo, color, className = "size-12" }: { name: string; photo: Leader["photo"]; color: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // Si la foto falló antes de hidratar, React no oyó el error: se revisa al montar.
  useEffect(() => {
    const el = img.current;
    if (el && el.complete && el.naturalWidth === 0) setFailed(true);
  }, []);
  return photo && !failed ? (
    <img ref={img} src={photo.url} alt={name} loading="lazy" decoding="async" onError={() => setFailed(true)} className={`shrink-0 rounded-full border-2 border-white object-cover object-top shadow-sm ${className}`} style={{ background: color }} />
  ) : (
    <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full border-2 border-white font-display text-lg text-white shadow-sm ${className}`} style={{ background: color }}>{initials(name)}</span>
  );
}

function Credit({ photo }: { photo: Leader["photo"] }) {
  if (!photo) return null;
  return (
    <a href={photo.page} target="_blank" rel="noopener noreferrer" className="mt-1 block truncate text-[10px] text-analytics-muted hover:underline" title={photo.credit}>
      {tr("Foto: {0}", [photo.credit])}
    </a>
  );
}

/** Campo, cancha o diamante dibujado detrás del título, con la misma animación de jugada que fútbol. */
function HeroField({ sport }: { sport: UsSport }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 520 260" preserveAspectRatio="xMaxYMid slice" className="analytics-pitch pointer-events-none !absolute inset-y-0 right-0 h-full w-full opacity-35 md:w-1/2 md:opacity-80">
      <g fill="none" stroke="#098926" strokeWidth="2">
        {sport === "nfl" && (
          <>
            <rect pathLength="1" x="20" y="16" width="480" height="228" rx="4" />
            <path pathLength="1" d="M64 16V244M456 16V244" />
            <path pathLength="1" d="M103 16V244M142 16V244M181 16V244M220 16V244M260 16V244M300 16V244M339 16V244M378 16V244M417 16V244" strokeOpacity=".55" />
            <path pathLength="1" d="M64 104H456M64 156H456" strokeDasharray="4 8" strokeOpacity=".5" />
          </>
        )}
        {sport === "nba" && (
          <>
            <rect pathLength="1" x="20" y="16" width="480" height="228" rx="4" />
            <path pathLength="1" d="M260 16V244" />
            <circle pathLength="1" cx="260" cy="130" r="40" />
            <path pathLength="1" d="M500 40H448A92 92 0 0 0 448 220H500" />
            <path pathLength="1" d="M500 96H420V164H500M20 96H100V164H20" />
            <circle pathLength="1" cx="420" cy="130" r="30" />
            <path pathLength="1" d="M20 40H72A92 92 0 0 1 72 220H20" />
          </>
        )}
        {sport === "mlb" && (
          <>
            <path pathLength="1" d="M150 200L60 110M150 200L330 20" strokeOpacity=".7" />
            <path pathLength="1" d="M150 200L200 150L150 100L100 150Z" />
            <circle pathLength="1" cx="150" cy="152" r="9" />
            <path pathLength="1" d="M70 100A260 260 0 0 1 500 120" />
            <path pathLength="1" d="M92 92A230 230 0 0 1 470 112" strokeOpacity=".45" />
          </>
        )}
      </g>
      <path className="analytics-shot" pathLength="1" d="M150 200Q300 20 496 122" fill="none" stroke="#DE9300" strokeWidth="2.5" />
      <circle className="analytics-ball" r="7" fill="#FFFFFF" />
      <circle className="analytics-goal" cx="496" cy="122" r="12" fill="none" stroke="#DE9300" strokeWidth="2.5" />
    </svg>
  );
}

const VIEWS = [
  { id: "radar", name: "Radar Analytics", Icon: TrendingUp, text: "Clasificación, Power DelDeporte, rankings por indicador, líderes y líneas de apuesta." },
  { id: "comparador", name: "Comparador", Icon: GitCompareArrows, text: "Enfrenta a dos equipos: radar de fortalezas, indicadores, figuras y su próximo juego." },
] as const;

function ViewCards({ view, onChange }: { view: View; onChange: (v: View) => void }) {
  return (
    <div role="group" aria-label={tr("Vista de análisis")} className="mt-3 grid grid-cols-2 gap-2 sm:gap-3">
      {VIEWS.map(({ id, name, Icon, text }) => {
        const active = view === id;
        return (
          <button
            key={id}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(id)}
            className={`group relative flex min-w-0 flex-col overflow-hidden rounded-2xl border-2 p-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal motion-safe:transition-transform sm:p-4 ${active ? "border-analytics-signal bg-analytics-signal text-white" : "analytics-console border-analytics-gold motion-safe:hover:-translate-y-1"}`}
          >
            <span className="flex items-center gap-2">
              <Icon className={`size-5 shrink-0 ${active ? "" : "text-analytics-gold"}`} aria-hidden="true" />
              <span className="min-w-0 font-display text-xl leading-none tracking-wide sm:text-3xl">{tr(name)}</span>
            </span>
            <span className={`mt-1.5 text-xs leading-snug max-[359px]:hidden sm:text-sm ${active ? "" : "text-analytics-muted"}`}>{tr(text)}</span>
            <span className={`mt-auto inline-flex items-center gap-1.5 pt-2 text-xs font-extrabold ${active ? "" : "text-analytics-gold"}`}>
              {active ? tr("Estás aquí") : <>{tr("Abrir ")}<ArrowRight className="size-4 motion-safe:transition-transform motion-safe:group-hover:translate-x-1" aria-hidden="true" /></>}
            </span>
          </button>
        );
      })}
    </div>
  );
}

function Heading({ label, title, note, gold = false, id }: { label: string; title: string; note?: string; gold?: boolean; id: string }) {
  return (
    <div className="min-w-0">
      <p className={gold ? sectionLabel.replace("text-analytics-signal", "text-analytics-gold") : sectionLabel}>{label}</p>
      <h2 id={id} className="mt-1 font-display text-3xl font-normal tracking-wide">{title}</h2>
      {note && <p className="text-xs text-analytics-muted">{note}</p>}
    </div>
  );
}

/* ───────────── Clasificación ───────────── */

function Standings({ data, onTeam }: { data: UsAnalytics; onTeam: (abbr: string) => void }) {
  const sport = data.sport;
  const groups = [...new Set(data.teams.map((t) => t.group))];
  const diffDigits = METRICS[sport].find((m) => m.id === "diff")!.digits;
  return (
    <section className={panel + " mt-5"} aria-labelledby="us-standings">
      <Heading id="us-standings" label={tr("Temporada {0}", [data.season.label])} title={tr("Clasificación")} note={tr("Récord oficial de la temporada regular por {0}. Toca un equipo para compararlo.", [tr(SPORT_INFO[sport].group).toLowerCase()])} />
      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        {groups.map((g) => {
          const rows = data.teams
            .filter((t) => t.group === g)
            .sort((a, b) => (a.seed ?? 99) - (b.seed ?? 99) || b.pct - a.pct);
          return (
            <div key={g} className="min-w-0">
              <h3 className="mb-2 font-sans text-sm font-extrabold">{tr(g)}</h3>
              <div className="overflow-x-auto rounded-xl border border-analytics-line" tabIndex={0} role="region" aria-label={tr("Clasificación: {0}", [tr(g)])}>
                <table className="w-full min-w-[560px] border-separate border-spacing-0 text-center text-xs tabular-nums">
                  <thead>
                    <tr className="text-analytics-muted">
                      <th scope="col" className="w-8 px-1 py-2">#</th>
                      <th scope="col" className="px-2 py-2 text-left">{tr("Equipo")}</th>
                      <th scope="col" className="px-1">{tr("Récord")}</th>
                      <th scope="col" className="px-1">%</th>
                      {sport !== "nfl" && <th scope="col" className="px-1" title={tr("Juegos detrás del líder")}>{tr("JD")}</th>}
                      <th scope="col" className="px-1" title={tr("Diferencial")}>{tr("Dif.")}</th>
                      <th scope="col" className="px-1">{tr("Racha")}</th>
                      {sport !== "nfl" && <th scope="col" className="px-1">{tr("Últ. 10")}</th>}
                      <th scope="col" className="px-1">{tr("Casa")}</th>
                      <th scope="col" className="px-1">{tr("Visita")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((t, i) => (
                      <tr key={t.abbr} className={i === 0 ? "bg-analytics-signal/5" : ""}>
                        <td className="border-t border-analytics-line px-1 py-1.5 font-bold">{t.seed ?? i + 1}</td>
                        <th scope="row" className="border-t border-analytics-line px-2 text-left font-semibold">
                          <button type="button" onClick={() => onTeam(t.abbr)} className="flex min-h-10 w-full items-center gap-2 text-left hover:text-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal">
                            <TeamName team={t} short />
                            {t.clincher && (t.clincher.toLowerCase() === "e"
                              ? <span title={tr("Eliminado de playoffs")} className="rounded bg-analytics-line px-1 text-[10px] font-extrabold uppercase text-analytics-muted">{t.clincher}</span>
                              : <span title={tr("Ya aseguró su lugar en playoffs")} className="rounded bg-analytics-signal px-1 text-[10px] font-extrabold uppercase text-analytics-signal-ink">{t.clincher}</span>)}
                          </button>
                        </th>
                        <td className="border-t border-analytics-line px-1 font-bold">{t.record}</td>
                        <td className="border-t border-analytics-line px-1">{stat(t.pct, 3)}</td>
                        {sport !== "nfl" && <td className="border-t border-analytics-line px-1">{t.behind ?? "—"}</td>}
                        <td className={`border-t border-analytics-line px-1 font-semibold ${(t.stats.diff ?? 0) > 0 ? "text-analytics-signal" : (t.stats.diff ?? 0) < 0 ? "text-[#C2410C] dark:text-[#FF8A65]" : ""}`}>{signed(t.stats.diff, diffDigits)}</td>
                        <td className="border-t border-analytics-line px-1">{t.streak ? t.streak.replace(/^W/, tr("G")).replace(/^L/, tr("P")) : "—"}</td>
                        {sport !== "nfl" && <td className="border-t border-analytics-line px-1">{t.lastTen ?? "—"}</td>}
                        <td className="border-t border-analytics-line px-1">{t.home ?? "—"}</td>
                        <td className="border-t border-analytics-line px-1">{t.road ?? "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-xs text-analytics-muted">
        {sport === "nfl" ? tr("Dif.: puntos a favor menos en contra por partido.") : sport === "nba" ? tr("Dif.: puntos a favor menos en contra por partido. JD: juegos detrás del líder.") : tr("Dif.: carreras anotadas menos permitidas en la temporada. JD: juegos detrás del líder.")}{" "}
        {tr("Letra verde: ya aseguró playoffs, división o el mejor sembrado. «E» gris: eliminado.")}
      </p>
    </section>
  );
}

/* ───────────── Power DelDeporte ───────────── */

function PowerSection({ data, onTeam }: { data: UsAnalytics; onTeam: (abbr: string) => void }) {
  const rows = useMemo(() => power(data.teams), [data.teams]);
  const [all, setAll] = useState(false);
  const shown = all ? rows : rows.slice(0, 10);
  const top = rows[0];
  if (!top) return null;
  return (
    <section className={panel + " mt-5"} aria-labelledby="us-power">
      <Heading id="us-power" gold label={tr("Ranking propio")} title={tr("Power DelDeporte")} note={tr("50 % victorias, 35 % diferencial por partido y 15 % momento reciente. Escala 0-100 dentro de la liga.")} />
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="analytics-console relative flex min-w-0 flex-col justify-center overflow-hidden rounded-xl border border-analytics-line border-l-8 p-5" style={{ borderLeftColor: top.team.color }}>
          <p className="flex items-center gap-2 text-xs font-bold text-analytics-gold"><Trophy className="size-4" aria-hidden="true" />{tr("N.º 1 del Power DelDeporte")}</p>
          <div className="mt-3 flex items-center gap-3">
            <span className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-white p-2 shadow"><Crest team={top.team} className="size-full" /></span>
            <div className="min-w-0">
              <p className="font-display text-3xl leading-none">{top.team.name}</p>
              <p className="mt-1 text-sm text-analytics-muted">{top.team.record} · {tr(top.team.group)}</p>
            </div>
          </div>
          <p className="mt-3 font-display text-6xl leading-none text-analytics-gold tabular-nums">{top.score}</p>
        </div>
        <ol className="min-w-0 space-y-1.5">
          {shown.map((r) => (
            <li key={r.team.abbr}>
              <button type="button" onClick={() => onTeam(r.team.abbr)} className="block w-full min-w-0 rounded-lg p-1.5 text-left hover:bg-analytics-panel-strong focus-visible:outline-2 focus-visible:outline-analytics-signal">
                <span className="flex items-center justify-between gap-2 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="w-6 shrink-0 text-right font-display text-lg text-analytics-muted">{r.rank}</span>
                    <TeamName team={r.team} className="font-semibold" />
                  </span>
                  <span className="flex shrink-0 items-baseline gap-2">
                    <span className="text-xs text-analytics-muted">{r.team.record}</span>
                    <strong className="tabular-nums">{r.score}</strong>
                  </span>
                </span>
                <span className="mt-1 block h-2.5 overflow-hidden rounded bg-analytics-line/50">
                  <span className={"analytics-grow block h-full rounded " + (r.rank === 1 ? "bg-analytics-gold" : "bg-analytics-signal")} style={{ width: `${Math.max(2, r.score)}%` }} />
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      {rows.length > 10 && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="mt-3 min-h-11 w-full rounded-xl border border-analytics-line text-sm font-bold hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal">
          {all ? tr("Ver solo 10") : tr("Ver los {0} equipos", [rows.length])}
        </button>
      )}
    </section>
  );
}

/* ───────────── Radar Analytics (rankings por indicador) ───────────── */

function RadarSection({ data, onTeam }: { data: UsAnalytics; onTeam: (abbr: string) => void }) {
  const metrics = METRICS[data.sport].filter((m) => data.teams.some((t) => t.stats[m.id] !== null));
  const [selected, setSelected] = useState(metrics[0]?.id ?? "");
  const [all, setAll] = useState(false);
  const metric = metrics.find((m) => m.id === selected) ?? metrics[0];
  const pcts = useMemo(() => new Map(metrics.map((m) => [m.id, percentiles(data.teams, m)])), [data.teams, metrics]);
  if (!metric) return null;
  const sorted = [...data.teams]
    .filter((t) => t.stats[metric.id] !== null)
    .sort((a, b) => (metric.lower ? a.stats[metric.id]! - b.stats[metric.id]! : b.stats[metric.id]! - a.stats[metric.id]!) || a.name.localeCompare(b.name));
  const top = sorted.slice(0, 10);
  const leader = sorted[0]!;
  const values = top.map((t) => t.stats[metric.id]!);
  const lo = Math.min(...sorted.map((t) => t.stats[metric.id]!)), hi = Math.max(...sorted.map((t) => t.stats[metric.id]!));
  const width = (v: number) => (hi === lo ? 100 : 8 + (92 * (metric.lower ? hi - v : v - lo)) / (hi - lo));
  const rows = all ? [...data.teams].sort((a, b) => (metric.lower ? (a.stats[metric.id] ?? 1e9) - (b.stats[metric.id] ?? 1e9) : (b.stats[metric.id] ?? -1e9) - (a.stats[metric.id] ?? -1e9))) : sorted.slice(0, 12);
  return (
    <section className={panel + " mt-5"} aria-labelledby="us-radar">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <Heading id="us-radar" label={tr("Rankings por indicador")} title={tr("Radar Analytics")} note={tr("{0} indicadores de equipo · temporada regular {1} · datos oficiales de la liga", [metrics.length, data.season.label])} />
        <label className="w-full text-xs font-semibold text-analytics-muted sm:w-80">{tr("Indicador")}
          <select className={control + " mt-1"} value={metric.id} onChange={(e) => setSelected(e.target.value)}>
            {metrics.map((m) => <option key={m.id} value={m.id}>{tr(m.label)}</option>)}
          </select>
        </label>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
        <div className="analytics-console relative flex min-w-0 flex-col justify-center self-center overflow-hidden rounded-xl border border-analytics-line border-l-8 p-5" style={{ borderLeftColor: leader.color }}>
          <p className="mb-2 flex items-center gap-2 text-xs font-bold text-analytics-signal"><Trophy className="size-4" aria-hidden="true" />{SPORT_INFO[data.sport].name} · {tr(metric.label)}</p>
          <p className="text-xs text-analytics-muted">{tr("Primer equipo del ranking")}{metric.lower ? ` · ${tr("menos es mejor")}` : ""}</p>
          <div className="mt-3 flex items-center gap-3">
            <span className="flex size-20 shrink-0 items-center justify-center rounded-2xl bg-white p-2 shadow"><Crest team={leader} className="size-full" /></span>
            <p className="min-w-0 font-display text-3xl leading-none">{leader.name}</p>
          </div>
          <p key={metric.id} className="analytics-pop mt-2 font-display text-6xl leading-none text-analytics-signal tabular-nums">{stat(leader.stats[metric.id], metric.digits, metric.unit)}</p>
          <p className="mt-2 text-xs text-analytics-muted">{leader.record} · {tr(leader.group)}</p>
        </div>
        <div className="min-w-0 space-y-1.5">
          {top.map((t, i) => (
            <button key={t.abbr} type="button" onClick={() => onTeam(t.abbr)} className="block w-full min-w-0 rounded-lg p-1.5 text-left hover:bg-analytics-panel-strong focus-visible:outline-2 focus-visible:outline-analytics-signal">
              <span className="flex items-baseline justify-between gap-2 text-sm">
                <TeamName team={t} className="font-semibold" />
                <strong className="shrink-0 tabular-nums">{stat(values[i], metric.digits, metric.unit)}</strong>
              </span>
              <span className="mt-1 block h-3 overflow-hidden rounded bg-analytics-line/50">
                <span key={metric.id} className={"analytics-grow block h-full rounded " + (i === 0 ? "bg-analytics-signal" : "bg-analytics-gold")} style={{ width: `${width(values[i]!)}%` }} />
              </span>
            </button>
          ))}
        </div>
      </div>

      <h3 className="mt-6 font-sans text-sm font-extrabold">{tr("Todos los indicadores por equipo")}</h3>
      <p className="text-xs text-analytics-muted">{tr("El color indica la posición en la liga: más intenso, mejor. Toca una columna para ordenar o un equipo para compararlo.")}<span className="lg:hidden">{tr(" Desliza la tabla para ver más.")}</span></p>
      <div className="mt-2 scroll-pl-40 overflow-x-auto rounded-xl border border-analytics-line sm:scroll-pl-56" tabIndex={0} role="region" aria-label={tr("Tabla de indicadores por equipo")}>
        <table className="w-full min-w-[980px] border-separate border-spacing-0 text-center text-xs tabular-nums">
          <thead>
            <tr>
              <th scope="col" className="sticky left-0 z-10 w-36 border-r border-analytics-line bg-analytics-panel px-2 text-left font-bold sm:w-52 sm:px-3">{tr("Equipo")}</th>
              {metrics.map((m) => (
                <th key={m.id} scope="col" aria-sort={m.id !== metric.id ? "none" : m.lower ? "ascending" : "descending"} className={m.id === metric.id ? "border-b-4 border-analytics-signal" : "border-b-4 border-transparent"}>
                  <button type="button" title={tr(m.label)} onClick={() => setSelected(m.id)} className="min-h-11 w-full px-1 font-bold leading-tight hover:text-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal">{tr(m.short)}</button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((t) => (
              <tr key={t.abbr}>
                <th scope="row" className="sticky left-0 z-10 border-r border-t border-analytics-line bg-analytics-panel text-left">
                  <button type="button" onClick={() => onTeam(t.abbr)} className="min-h-11 w-full px-2 py-1 text-left font-semibold hover:text-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal sm:px-3"><TeamName team={t} short /></button>
                </th>
                {metrics.map((m) => {
                  const p = pcts.get(m.id)?.get(t.abbr) ?? null;
                  return (
                    <td key={m.id} className={`border-t border-white px-1 ${m.id === metric.id ? "font-extrabold" : ""}`} style={p === null ? undefined : heat(p)}>
                      {stat(t.stats[m.id], m.digits, m.unit)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data.teams.length > 12 && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className="mt-3 min-h-11 w-full rounded-xl border border-analytics-line text-sm font-bold hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal">
          {all ? tr("Ver solo 12") : tr("Ver los {0} equipos", [data.teams.length])}
        </button>
      )}
    </section>
  );
}

/* ───────────── Líderes por jugador ───────────── */

function LeaderCard({ board, data }: { board: LeaderBoard; data: UsAnalytics }) {
  const [first, ...rest] = board.leaders;
  if (!first) return null;
  const team = teamBy(data, first.team);
  const color = team?.color ?? "#0E1217";
  return (
    <article className="min-w-0 overflow-hidden rounded-xl border border-analytics-line bg-analytics-panel">
      <div className="analytics-console relative flex items-center gap-3 overflow-hidden p-4" style={{ background: `linear-gradient(120deg, ${color} 0%, #0E1217 75%)` }}>
        <Avatar name={first.athlete.name} photo={first.photo} color={color} className="size-20 sm:size-24" />
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-analytics-gold">{tr(board.label)}</p>
          <p className="mt-0.5 font-display text-2xl leading-none text-white">{first.athlete.name}</p>
          <p className="mt-1 flex items-center gap-1.5 text-xs text-white/80">
            {team && <span className="flex size-5 items-center justify-center rounded bg-white p-0.5"><Crest team={team} className="size-full" /></span>}
            {team?.short ?? first.team}{first.athlete.position ? ` · ${first.athlete.position}` : ""}
          </p>
          <p className="mt-1 font-display text-4xl leading-none text-white tabular-nums">{stat(first.value, board.digits)}</p>
        </div>
      </div>
      <div className="px-4 pb-3">
        <Credit photo={first.photo} />
        <ol className="mt-2 space-y-1.5" start={2}>
          {rest.map((l, i) => {
            const tm = teamBy(data, l.team);
            return (
              <li key={l.athlete.id || l.athlete.name} className="flex items-center gap-2 text-sm">
                <span className="w-4 shrink-0 text-right text-xs font-bold text-analytics-muted">{i + 2}</span>
                <Avatar name={l.athlete.name} photo={l.photo} color={tm?.color ?? "#0E1217"} className="size-8 text-xs" />
                <span className="min-w-0 flex-1 truncate font-semibold">{l.athlete.name}</span>
                {tm && <Crest team={tm} className="size-5" />}
                <strong className="w-14 shrink-0 text-right tabular-nums">{stat(l.value, board.digits)}</strong>
              </li>
            );
          })}
        </ol>
      </div>
    </article>
  );
}

function LeadersSection({ data }: { data: UsAnalytics }) {
  if (!data.leaders.length) return null;
  return (
    <section className={panel + " mt-5"} aria-labelledby="us-leaders">
      <Heading id="us-leaders" label={tr("Jugadores")} title={tr("Líderes de la temporada")} note={tr("Los cinco mejores de cada estadística individual. Fotos libres de Wikimedia Commons con su autor y licencia.")} />
      <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {data.leaders.map((b) => <LeaderCard key={b.id} board={b} data={data} />)}
      </div>
    </section>
  );
}

/* ───────────── Juegos y líneas ───────────── */

function ZoneTimes({ iso }: { iso: string }) {
  return (
    <ul className="grid grid-cols-5 gap-1 text-center">
      {zoneTimes(iso).map((z) => (
        <li key={z.label} className="min-w-0 rounded bg-analytics-panel-strong px-1 py-1" title={z.city}>
          <span className="block text-[10px] font-bold uppercase tracking-wider text-analytics-muted">{z.label}</span>
          <span className="block text-xs font-semibold tabular-nums">{z.time}</span>
        </li>
      ))}
    </ul>
  );
}

function Line({ label, value, hint }: { label: string; value: string; hint?: string | null }) {
  return (
    <div className="min-w-0 rounded-lg border border-analytics-line bg-analytics-panel px-2 py-1.5 text-center">
      <p className="text-[10px] font-bold uppercase tracking-wider text-analytics-muted">{label}</p>
      <p className="text-sm font-extrabold tabular-nums">{value}</p>
      {hint && <p className="text-[10px] text-analytics-muted">{hint}</p>}
    </div>
  );
}

function GameCard({ game, data, onCompare }: { game: UsGame; data: UsAnalytics; onCompare?: (a: string, b: string) => void }) {
  const home = teamBy(data, game.home.abbr), away = teamBy(data, game.away.abbr);
  if (!home || !away) return null;
  const avg = combinedAverage(home, away);
  const unit = tr(SPORT_INFO[data.sport].units);
  const digits = data.sport === "mlb" ? 1 : 1;
  const day = new Intl.DateTimeFormat(locale(), { weekday: "long", day: "numeric", month: "long", timeZone: BASE_TZ }).format(new Date(game.date));
  const o = game.odds;
  const side = (t: UsTeam, where: "home" | "away") => (
    <div className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
      <span className="flex size-14 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm sm:size-16"><Crest team={t} className="size-full" /></span>
      <span className="text-sm font-extrabold leading-tight">{t.short}</span>
      <span className="text-[11px] text-analytics-muted">{t.record} · {where === "home" ? tr("Casa {0}", [t.home ?? "—"]) : tr("Visita {0}", [t.road ?? "—"])}</span>
    </div>
  );
  return (
    <article className="min-w-0 rounded-xl border border-analytics-line bg-analytics-panel p-3 sm:p-4">
      <p className="flex flex-wrap items-center justify-between gap-2 text-xs text-analytics-muted">
        <span className="font-bold text-analytics-ink first-letter:uppercase">{day}</span>
        <span className="truncate">{[game.venue, game.broadcast].filter(Boolean).join(" · ")}</span>
      </p>
      <div className="mt-3 flex items-center gap-2">
        {side(away, "away")}
        <div className="shrink-0 text-center">
          {game.state === "pre" ? (
            <span className="font-display text-2xl text-analytics-gold">@</span>
          ) : (
            <>
              <span className="font-display text-3xl tabular-nums">{game.away.score ?? "—"}-{game.home.score ?? "—"}</span>
              <span className={`block text-[10px] font-extrabold uppercase ${game.state === "in" ? "text-[#C2410C] dark:text-[#FF8A65]" : "text-analytics-muted"}`}>{game.state === "in" ? tr("En vivo") : tr("Final")}</span>
            </>
          )}
        </div>
        {side(home, "home")}
      </div>
      {game.state === "pre" && <div className="mt-3"><ZoneTimes iso={game.date} /></div>}
      {o && (
        <div className="mt-3">
          <p className="mb-1 flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-analytics-gold"><Ticket className="size-3.5" aria-hidden="true" />{tr("Líneas")}{o.provider ? ` · ${o.provider}` : ""}</p>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            <Line label={tr("Spread")} value={o.details ?? "—"} />
            <Line label={tr("Total O/U")} value={stat(o.overUnder, 1)} />
            <Line label={away.abbr} value={o.awayMoneyline ?? "—"} hint={implied(o.awayMoneyline) === null ? null : tr("{0} implícita", [stat(implied(o.awayMoneyline), 0, "%")])} />
            <Line label={home.abbr} value={o.homeMoneyline ?? "—"} hint={implied(o.homeMoneyline) === null ? null : tr("{0} implícita", [stat(implied(o.homeMoneyline), 0, "%")])} />
          </div>
        </div>
      )}
      {avg && game.state === "pre" && (
        <p className="mt-3 rounded-lg bg-analytics-signal/5 p-2 text-xs leading-relaxed">
          <strong>{tr("Por promedios de temporada:")}</strong>{" "}
          {tr("{0} {1} y {2} {3}, total {4} {5}.", [away.short, stat(avg.away, digits), home.short, stat(avg.home, digits), stat(avg.total, digits), unit])}
          {o?.overUnder !== null && o?.overUnder !== undefined && ` ${tr("La línea O/U es {0}.", [stat(o.overUnder, 1)])}`}
        </p>
      )}
      {onCompare && (
        <button type="button" onClick={() => onCompare(away.abbr, home.abbr)} className="mt-3 flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-analytics-line text-sm font-bold hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal">
          <GitCompareArrows className="size-4" aria-hidden="true" />{tr("Comparar a fondo")}
        </button>
      )}
    </article>
  );
}

function GamesSection({ data, onCompare }: { data: UsAnalytics; onCompare: (a: string, b: string) => void }) {
  const [all, setAll] = useState(false);
  const upcoming = data.games.filter((g) => g.state !== "post");
  const done = data.games.filter((g) => g.state === "post").slice(-6).reverse();
  return (
    <section className={panel + " mt-5"} aria-labelledby="us-games">
      <Heading id="us-games" gold label={tr("Para fans y apostadores")} title={tr("Próximos juegos y líneas")} note={tr("Horario en cinco ciudades, récords en casa y de visita, líneas de las casas de apuestas y lo que dicen los promedios de cada equipo.")} />
      {upcoming.length ? (
        <div className="mt-4 grid gap-3 md:grid-cols-2">
          {(all ? upcoming : upcoming.slice(0, 6)).map((g, i) => (
            // En el teléfono, dos juegos a la vista; en pantallas grandes, seis.
            <div key={g.id} className={!all && i >= 2 ? "max-md:hidden" : "contents"}>
              <GameCard game={g} data={data} onCompare={onCompare} />
            </div>
          ))}
        </div>
      ) : null}
      {upcoming.length > 2 && (
        <button type="button" aria-expanded={all} onClick={() => setAll(!all)} className={`mt-3 min-h-11 w-full rounded-xl border border-analytics-line text-sm font-bold hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal ${!all && upcoming.length <= 6 ? "md:hidden" : ""}`}>
          {all ? tr("Ver menos juegos") : tr("Ver los {0} juegos", [upcoming.length])}
        </button>
      )}
      {upcoming.length ? null : (
        <p className="mt-4 flex items-start gap-2 rounded-xl border border-analytics-line bg-analytics-panel-strong p-4 text-sm">
          <CalendarDays className="mt-0.5 size-4 shrink-0 text-analytics-gold" aria-hidden="true" />
          {data.sport === "mlb" ? tr("Temporada baja: no hay juegos en los próximos días. Las cifras de esta página son de la temporada regular {0} completa.", [data.season.label]) : tr("No hay juegos programados en los próximos días.")}
        </p>
      )}
      {done.length > 0 && (
        <>
          <h3 className="mt-6 font-sans text-sm font-extrabold">{tr("Resultados recientes")}</h3>
          <ul className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {done.map((g) => {
              const h = teamBy(data, g.home.abbr), a = teamBy(data, g.away.abbr);
              if (!h || !a) return null;
              const awayWon = (g.away.score ?? 0) > (g.home.score ?? 0);
              return (
                <li key={g.id} className="flex items-center justify-between gap-2 rounded-lg border border-analytics-line px-3 py-2 text-sm">
                  <span className={`flex min-w-0 items-center gap-1.5 ${awayWon ? "font-extrabold" : ""}`}><Crest team={a} className="size-5" />{a.abbr} {g.away.score}</span>
                  <span className="text-xs text-analytics-muted">@</span>
                  <span className={`flex min-w-0 items-center gap-1.5 ${!awayWon ? "font-extrabold" : ""}`}>{g.home.score} {h.abbr}<Crest team={h} className="size-5" /></span>
                </li>
              );
            })}
          </ul>
        </>
      )}
      <p className="mt-3 text-xs leading-relaxed text-analytics-muted">{tr("Las líneas son informativas y pueden cambiar; no son recomendaciones de apuesta. La probabilidad implícita sale de la cuota americana e incluye el margen de la casa. Apuesta con responsabilidad y solo si eres mayor de edad.")}</p>
    </section>
  );
}

/* ───────────── Comparador ───────────── */

function Spider({ data, a, b }: { data: UsAnalytics; a: UsTeam; b: UsTeam }) {
  const axes = AXES[data.sport];
  const metrics = axes.map((x) => METRICS[data.sport].find((m) => m.id === x.id)!);
  const pa = metrics.map((m) => percentiles(data.teams, m).get(a.abbr) ?? 0);
  const pb = metrics.map((m) => percentiles(data.teams, m).get(b.abbr) ?? 0);
  const C = 160, R = 105;
  const point = (i: number, v: number) => {
    const ang = -Math.PI / 2 + (i * 2 * Math.PI) / axes.length;
    return [C + Math.cos(ang) * (R * v) / 100, C + Math.sin(ang) * (R * v) / 100] as const;
  };
  const poly = (vals: number[]) => vals.map((v, i) => point(i, Math.max(4, v)).join(",")).join(" ");
  return (
    <figure className="min-w-0">
      <svg viewBox="-60 -6 440 332" role="img" aria-label={tr("Radar de fortalezas: {0} contra {1}", [a.name, b.name])} className="mx-auto w-full max-w-[440px]">
        {[25, 50, 75, 100].map((r) => (
          <polygon key={r} points={axes.map((_, i) => point(i, r).join(",")).join(" ")} fill="none" stroke="var(--analytics-line)" strokeWidth="1" />
        ))}
        {axes.map((_, i) => {
          const [x, y] = point(i, 100);
          return <line key={i} x1={C} y1={C} x2={x} y2={y} stroke="var(--analytics-line)" strokeWidth="1" />;
        })}
        <polygon className="analytics-pop" points={poly(pb)} fill="#DE9300" fillOpacity=".25" stroke="#DE9300" strokeWidth="2.5" strokeLinejoin="round" />
        <polygon className="analytics-pop" points={poly(pa)} fill="#098926" fillOpacity=".28" stroke="#098926" strokeWidth="2.5" strokeLinejoin="round" />
        {axes.map((x, i) => {
          const [px, py] = point(i, 124);
          return (
            <text key={x.id} x={px} y={py} textAnchor={px < C - 10 ? "end" : px > C + 10 ? "start" : "middle"} dominantBaseline="middle" fontSize="12" fontWeight="700" fill="currentColor">
              {tr(x.label)}
            </text>
          );
        })}
      </svg>
      <figcaption className="mt-1 flex flex-wrap justify-center gap-4 text-xs font-bold">
        <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-3 rounded-full bg-analytics-signal" />{a.short}</span>
        <span className="flex items-center gap-1.5"><span aria-hidden="true" className="size-3 rounded-full bg-analytics-gold" />{b.short}</span>
      </figcaption>
      <p className="mt-1 text-center text-[11px] text-analytics-muted">{tr("Cada eje es la posición en la liga: el borde es el mejor de {0} equipos.", [data.teams.length])}</p>
    </figure>
  );
}

function DuelRow({ m, a, b, data }: { m: Metric; a: UsTeam; b: UsTeam; data: UsAnalytics }) {
  const va = a.stats[m.id], vb = b.stats[m.id];
  const r = ranks(data.teams, m);
  const better = va === null || vb === null || va === vb ? 0 : (m.lower ? va < vb : va > vb) ? -1 : 1;
  const pa = percentiles(data.teams, m).get(a.abbr) ?? 0, pb = percentiles(data.teams, m).get(b.abbr) ?? 0;
  return (
    <li className="min-w-0">
      <p className="mb-1 text-center text-xs font-bold text-analytics-muted">{tr(m.label)}{m.lower ? ` · ${tr("menos es mejor")}` : ""}</p>
      <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 text-sm tabular-nums">
        <div className="flex items-center justify-end gap-2">
          <span className="text-[11px] text-analytics-muted">{tr("{0}.º", [r.get(a.abbr) ?? "—"])}</span>
          <strong className={better === -1 ? "text-analytics-signal" : ""}>{stat(va, m.digits, m.unit)}</strong>
        </div>
        <span aria-hidden="true" className="text-xs text-analytics-muted">vs</span>
        <div className="flex items-center gap-2">
          <strong className={better === 1 ? "text-analytics-gold" : ""}>{stat(vb, m.digits, m.unit)}</strong>
          <span className="text-[11px] text-analytics-muted">{tr("{0}.º", [r.get(b.abbr) ?? "—"])}</span>
        </div>
      </div>
      <div className="mt-1 grid grid-cols-2 gap-1" aria-hidden="true">
        <span className="flex h-2 justify-end overflow-hidden rounded-l bg-analytics-line/40"><span className="block h-full rounded-l bg-analytics-signal" style={{ width: `${Math.max(3, pa)}%` }} /></span>
        <span className="flex h-2 overflow-hidden rounded-r bg-analytics-line/40"><span className="block h-full rounded-r bg-analytics-gold" style={{ width: `${Math.max(3, pb)}%` }} /></span>
      </div>
    </li>
  );
}

function Star({ data, team }: { data: UsAnalytics; team: UsTeam }) {
  // NFL: la estrella elegida del equipo; NBA y MLB: su jugador mejor ubicado entre los líderes.
  const chosen = data.stars?.[team.abbr];
  const fromBoards = teamStar(data, team.abbr);
  const name = chosen?.name ?? fromBoards?.leader.athlete.name;
  if (!name) return null;
  const same = (n: string) => n.replace(/[.\s]/g, "").toLowerCase() === name.replace(/[.\s]/g, "").toLowerCase();
  // Su mejor puesto entre los líderes, si aparece.
  let found: { leader: Leader; board: LeaderBoard; place: number } | null = chosen ? null : fromBoards;
  if (chosen)
    for (const board of data.leaders)
      board.leaders.forEach((leader, place) => {
        if (same(leader.athlete.name) && (!found || place < found.place)) found = { leader, board, place };
      });
  const hit = found as { leader: Leader; board: LeaderBoard; place: number } | null;
  const photo = chosen?.photo ?? hit?.leader.photo ?? null;
  return (
    <div className="mt-3 flex items-center gap-3 rounded-xl border border-analytics-line bg-analytics-panel p-3">
      <Avatar name={name} photo={photo} color={team.color} className="size-14" />
      <div className="min-w-0">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-analytics-muted">{tr("Figura")}</p>
        <p className="font-bold leading-tight">{name}</p>
        {hit && <p className="text-xs text-analytics-muted">{tr("{0}.º en {1}: {2}", [hit.place + 1, tr(hit.board.label).toLowerCase(), stat(hit.leader.value, hit.board.digits)])}</p>}
        <Credit photo={photo} />
      </div>
    </div>
  );
}

function TeamPick({ data, value, onChange, label, accent }: { data: UsAnalytics; value: UsTeam; onChange: (abbr: string) => void; label: string; accent: "signal" | "gold" }) {
  const sorted = [...data.teams].sort((x, y) => x.name.localeCompare(y.name));
  const p = power(data.teams).find((r) => r.team.abbr === value.abbr);
  return (
    <div className={`min-w-0 rounded-xl border-2 bg-analytics-panel-strong p-3 sm:p-4 ${accent === "signal" ? "border-analytics-signal" : "border-analytics-gold"}`}>
      <label className="block text-xs font-semibold text-analytics-muted">{label}
        <select className={control + " mt-1"} value={value.abbr} onChange={(e) => onChange(e.target.value)}>
          {sorted.map((t) => <option key={t.abbr} value={t.abbr}>{t.name}</option>)}
        </select>
      </label>
      <div className="mt-3 flex items-center gap-3">
        <span className="flex size-16 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-sm"><Crest team={value} className="size-full" /></span>
        <div className="min-w-0">
          <p className="font-display text-2xl leading-none">{value.name}</p>
          <p className="mt-1 text-xs text-analytics-muted">{tr(value.group)}{value.seed ? ` · ${tr("{0}.º sembrado", [value.seed])}` : ""}</p>
        </div>
      </div>
      <dl className="mt-3 grid grid-cols-3 gap-1.5 text-center text-xs">
        {[
          [tr("Récord"), value.record],
          [tr("Casa"), value.home ?? "—"],
          [tr("Visita"), value.road ?? "—"],
          [tr("Racha"), value.streak ? value.streak.replace(/^W/, tr("G")).replace(/^L/, tr("P")) : "—"],
          [data.sport === "nfl" ? tr("Dif./partido") : tr("Últ. 10"), data.sport === "nfl" ? signed(value.stats.diff, 1) : value.lastTen ?? "—"],
          [tr("Power"), p ? `${p.score} (${tr("{0}.º", [p.rank])})` : "—"],
        ].map(([k, v]) => (
          <div key={k} className="min-w-0 rounded-lg bg-analytics-panel px-1 py-1.5">
            <dt className="text-[10px] font-bold uppercase tracking-wider text-analytics-muted">{k}</dt>
            <dd className="font-extrabold tabular-nums">{v}</dd>
          </div>
        ))}
      </dl>
      <Star data={data} team={value} />
    </div>
  );
}

function Comparator({ data, a, b, onPick }: { data: UsAnalytics; a: UsTeam; b: UsTeam; onPick: (side: "a" | "b", abbr: string) => void }) {
  const metrics = METRICS[data.sport].filter((m) => a.stats[m.id] !== null && b.stats[m.id] !== null);
  let winsA = 0, winsB = 0;
  let edge: { m: Metric; gap: number; who: UsTeam } | null = null;
  for (const m of metrics) {
    const pa = percentiles(data.teams, m).get(a.abbr) ?? 0, pb = percentiles(data.teams, m).get(b.abbr) ?? 0;
    if (pa > pb) winsA++;
    else if (pb > pa) winsB++;
    const gap = Math.abs(pa - pb);
    if (!edge || gap > edge.gap) edge = { m, gap, who: pa >= pb ? a : b };
  }
  const meeting = data.games.find((g) => g.state !== "post" && [g.home.abbr, g.away.abbr].includes(a.abbr) && [g.home.abbr, g.away.abbr].includes(b.abbr));
  const next = [a, b].map((t) => data.games.find((g) => g.state === "pre" && (g.home.abbr === t.abbr || g.away.abbr === t.abbr) && g !== meeting)).filter(Boolean) as UsGame[];
  const same = a.abbr === b.abbr;
  return (
    <section className="analytics-console relative mt-5 min-w-0 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-6" aria-labelledby="us-compare">
      <Heading id="us-compare" gold label={tr("Cara a cara")} title={tr("Comparador {0}", [SPORT_INFO[data.sport].name])} note={tr("Elige dos equipos. Verde para el primero y dorado para el segundo; el puesto en la liga aparece junto a cada cifra.")} />
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <TeamPick data={data} value={a} onChange={(x) => onPick("a", x)} label={tr("Equipo 1")} accent="signal" />
        <TeamPick data={data} value={b} onChange={(x) => onPick("b", x)} label={tr("Equipo 2")} accent="gold" />
      </div>
      {same ? (
        <p className="mt-4 rounded-xl border border-analytics-line p-4 text-sm">{tr("Elige dos equipos distintos para compararlos.")}</p>
      ) : (
        <>
          <div className="mt-5 rounded-xl border border-analytics-signal/40 bg-analytics-signal/10 p-4 text-sm leading-relaxed">
            <p className="flex items-center gap-2 font-extrabold"><Zap className="size-4 text-analytics-gold" aria-hidden="true" />{tr("Lectura DelDeporte")}</p>
            <p className="mt-1">
              {winsA === winsB
                ? tr("{0} y {1} están parejos: cada uno es mejor en {2} de {3} indicadores.", [a.name, b.name, winsA, metrics.length])
                : tr("{0} está por encima de {1} en {2} de {3} indicadores.", [winsA > winsB ? a.name : b.name, winsA > winsB ? b.name : a.name, Math.max(winsA, winsB), metrics.length])}{" "}
              {edge && edge.gap >= 15 && tr("La mayor diferencia: {0}, a favor de {1}.", [tr(edge.m.label).toLowerCase(), edge.who.short])}
            </p>
          </div>
          <div className="mt-5 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
            <Spider data={data} a={a} b={b} />
            <ul className="grid min-w-0 gap-3 sm:grid-cols-2">
              {metrics.map((m) => <DuelRow key={m.id} m={m} a={a} b={b} data={data} />)}
            </ul>
          </div>
          {meeting && (
            <div className="mt-5">
              <p className="mb-2 text-sm font-extrabold">{tr("Se enfrentan pronto")}</p>
              <GameCard game={meeting} data={data} />
            </div>
          )}
          {next.length > 0 && (
            <div className="mt-5">
              <p className="mb-2 text-sm font-extrabold">{tr("Su próximo juego")}</p>
              <div className="grid gap-3 md:grid-cols-2">{next.map((g) => <GameCard key={g.id} game={g} data={data} />)}</div>
            </div>
          )}
        </>
      )}
    </section>
  );
}

/* ───────────── Página ───────────── */

const HERO_TITLE: Record<UsSport, [string, string]> = {
  nfl: ["NFL: ", "estadísticas, líderes y líneas"],
  nba: ["NBA: ", "estadísticas, líderes y líneas"],
  mlb: ["MLB: ", "estadísticas, líderes y récords"],
};

export function UsSportPage({ sport }: { sport: UsSport }) {
  const { data, isPending, isError } = useQuery(usSportQuery(sport));
  const search = useSearch({ strict: false }) as { a?: string; b?: string; vista?: View };
  const navigate = useNavigate();
  const [view, setView] = useState<View>(search.vista === "comparador" || search.a ? "comparador" : "radar");
  const blocks = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (search.vista === "comparador" || search.a) setView("comparador");
  }, [search.vista, search.a]);
  const setSearch = (next: Partial<{ a: string; b: string; vista: View }>) =>
    navigate({ to: ".", search: (old: Record<string, unknown>) => ({ ...old, ...next }), replace: true, resetScroll: false } as never);
  const open = (v: View) => {
    setView(v);
    setSearch({ vista: v === "comparador" ? "comparador" : undefined });
    requestAnimationFrame(() => {
      const header = stickyHeader()?.offsetHeight ?? 0;
      const top = blocks.current?.getBoundingClientRect().top ?? 0;
      if (top < header) window.scrollTo({ top: top + window.scrollY - header - 8, behavior: "instant" });
    });
  };
  // Pareja por defecto: el próximo juego con líneas o, si no hay, los dos primeros del Power.
  const pair = useMemo(() => {
    if (!data) return null;
    const g = data.games.find((x) => x.state === "pre" && x.odds) ?? data.games.find((x) => x.state === "pre");
    const p = power(data.teams);
    const a = teamBy(data, search.a) ?? teamBy(data, g?.away.abbr) ?? p[0]?.team;
    const b = teamBy(data, search.b) ?? teamBy(data, g?.home.abbr) ?? p.find((r) => r.team.abbr !== a?.abbr)?.team;
    return a && b ? { a, b } : null;
  }, [data, search.a, search.b]);
  const compareTeam = (abbr: string) => {
    const other = pair && pair.a.abbr !== abbr ? pair.a.abbr : pair?.b.abbr;
    setView("comparador");
    setSearch({ a: abbr, b: other === abbr ? undefined : other, vista: "comparador" });
    requestAnimationFrame(() => blocks.current?.scrollIntoView({ block: "start" }));
  };
  const comparePair = (a: string, b: string) => {
    setView("comparador");
    setSearch({ a, b, vista: "comparador" });
    requestAnimationFrame(() => blocks.current?.scrollIntoView({ block: "start" }));
  };
  const info = SPORT_INFO[sport];
  const [lead, gold] = HERO_TITLE[sport];

  return (
    <div className="min-h-screen">
      <SiteHeader />
      {/* Analytics se lee siempre como consola oscura, en modo claro y oscuro: cabecera y pie siguen el modo elegido. */}
      <main className="dark min-w-0 bg-analytics-bg text-analytics-ink">
        <div className="mx-auto max-w-7xl px-3 py-4 sm:px-6 sm:py-7">
          <SportTabs current={sport} />
          <section className="analytics-console analytics-rise relative overflow-hidden rounded-b-2xl rounded-tr-none border border-analytics-line px-4 py-4 sm:px-7 sm:py-5">
            <HeroField sport={sport} />
            <div className="relative grid items-center gap-5 md:grid-cols-[minmax(0,1fr)_auto]">
              <div className="min-w-0">
                <div className="flex items-center gap-3">
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-xl border border-analytics-gold/60 bg-white p-1.5">
                    <img src={info.logo} alt="" width={28} height={28} className="size-full object-contain" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-extrabold tracking-tight">{tr("DelDeporte Analytics")}</p>
                    </div>
                    <p className="mt-0.5 text-xs text-analytics-muted">{tr("{0} · inteligencia de datos", [info.name])}</p>
                  </div>
                </div>
                <h1 className="mt-3 max-w-3xl font-display text-3xl font-normal leading-none tracking-wide sm:text-5xl">
                  {lead}<span className="text-analytics-gold">{tr(gold)}</span>
                </h1>
                <p className="mt-2 max-w-2xl text-xs leading-relaxed text-analytics-muted sm:text-sm">
                  <strong className="text-analytics-ink">{data ? tr("Temporada {0}.", [data.season.label]) : tr("Temporada en curso.")}</strong>{" "}
                  {tr("Clasificación, estadísticas de equipos y jugadores, comparador y líneas de apuesta, con datos oficiales actualizados cada 30 minutos.")}
                </p>
              </div>
              <div className="hidden flex-wrap items-center gap-2 md:flex md:justify-end">
                {data && <span className="rounded-full border border-analytics-line bg-analytics-panel/70 px-3 py-2 text-xs font-semibold text-analytics-muted"><Users className="mr-1 inline size-3.5" aria-hidden="true" />{tr("{0} equipos", [data.teams.length])}</span>}
                <Link to="/resultados" className="flex items-center gap-1.5 rounded-full border border-analytics-signal bg-analytics-signal px-3 py-2 text-xs font-bold text-analytics-signal-ink transition-colors hover:bg-analytics-signal/85 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal">
                  {tr("Resultados ")}<ArrowUpRight className="size-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </section>

          <ViewCards view={view} onChange={open} />

          <div ref={blocks} tabIndex={-1} className="analytics-blocks scroll-mt-24 outline-none">
            {isPending && (
              <section className={panel + " mt-5 flex items-center gap-3"}>
                <Activity className="size-5 animate-pulse text-analytics-signal" aria-hidden="true" />
                <p className="text-sm">{tr("Cargando estadísticas oficiales…")}</p>
              </section>
            )}
            {isError && !data && (
              <section className={panel + " mt-5"}>
                <p className="flex items-center gap-2 text-sm"><Info className="size-4 text-analytics-gold" aria-hidden="true" />{tr("No pudimos consultar las estadísticas en este momento. Vuelve a intentarlo en unos minutos.")}</p>
              </section>
            )}
            {data && view === "radar" && (
              <>
                <GamesSection data={data} onCompare={comparePair} />
                <Standings data={data} onTeam={compareTeam} />
                <PowerSection data={data} onTeam={compareTeam} />
                <RadarSection data={data} onTeam={compareTeam} />
                <LeadersSection data={data} />
              </>
            )}
            {data && view === "comparador" && pair && (
              <>
                <Comparator data={data} a={pair.a} b={pair.b} onPick={(side, abbr) => setSearch({ [side]: abbr, vista: "comparador" })} />
                <LeadersSection data={data} />
              </>
            )}
          </div>

          {data && (
            <section className="mt-5 min-w-0 rounded-2xl border border-analytics-line bg-analytics-panel/60 p-3 text-xs leading-relaxed text-analytics-muted sm:p-5">
              <p>
                <strong className="text-analytics-ink">{tr("Fuentes:")}</strong>{" "}
                {tr("estadísticas, calendario y líneas de ESPN (datos oficiales de la {0}); fotos de jugadores de Wikimedia Commons, con autor y licencia en cada una; escudos de los equipos. Actualizado: {1}.", [info.name, new Intl.DateTimeFormat(locale(), { dateStyle: "medium", timeStyle: "short", timeZone: BASE_TZ }).format(new Date(data.updated))])}
              </p>
              <p className="mt-2">{tr("El Power DelDeporte, los radares y los promedios combinados son cálculos propios con datos de la temporada; describen lo que ya pasó y no garantizan resultados.")}</p>
            </section>
          )}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
