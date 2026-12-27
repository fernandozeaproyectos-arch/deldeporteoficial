import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { TeamCrest } from "@/components/analytics/Club";
import { PlannedMatches } from "@/components/analytics/PlannedMatches";
import { GameList } from "@/components/analytics/GameList";
import { BureauTeaser } from "@/components/Bureau";
import { Bars, Crumbs, Figure, Frame, NextMatches, Notice, Sources, Stories, Tabs, Videos, crumbGraph, heading, link, panel, plural, profileHead } from "@/components/profiles/Parts";
import { PointsPath } from "@/components/profiles/PointsPath";
import { Squad } from "@/components/profiles/Squad";
import { chance, day, fmt } from "@/lib/analytics/format";
import { clubPage } from "@/lib/profiles/profiles.functions";
import type { ClubProfile } from "@/lib/profiles/profiles.server";

export const Route = createFileRoute("/clubes/$slug")({
  loader: async ({ params }) => {
    const found = /^[a-z0-9-]{2,80}$/.test(params.slug) ? await clubPage({ data: params.slug }) : null;
    if (!found) throw notFound();
    return found;
  },
  staleTime: 60_000,
  head: ({ loaderData: d }) => {
    if (!d) return { meta: [{ title: "Club no disponible | DelDeporte" }, { name: "robots", content: "noindex" }] };
    const path = "/clubes/" + d.slug;
    return profileHead({
      title: `${d.name}: plantilla, forma y próximos partidos | DelDeporte`,
      description: `${d.name}, ${d.league.name}: ${d.squad ? `plantilla de ${d.squad.length} jugadores, ` : ""}resultados recientes, rendimiento en casa y fuera, calendario y noticias.`,
      path, indexable: d.indexable,
      graph: [
        { "@type": "SportsTeam", name: d.name, sport: "Fútbol", url: "https://deldeporte.com" + path, ...(d.facts.founded ? { foundingDate: String(d.facts.founded) } : {}), ...(d.facts.venue ? { location: { "@type": "Place", name: d.facts.venue } } : {}), ...(d.facts.coach ? { coach: { "@type": "Person", name: d.facts.coach } } : {}), memberOf: { "@type": "SportsOrganization", name: d.league.name } },
        crumbGraph([["Analytics", "/analytics"], ["Clubes", "/clubes"], [d.name, path]]),
      ],
    });
  },
  notFoundComponent: () => <Notice title="Este club todavía no tiene perfil" />,
  errorComponent: () => <Notice title="No pudimos cargar el club" />,
  component: ClubPage,
});

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

function ClubPage() {
  const d = Route.useLoaderData();
  const s = d.stats, t = s?.table;
  const facts = [["Ciudad", d.facts.city], ["Fundación", d.facts.founded], ["Estadio", d.facts.venue], ["Capacidad", d.facts.capacity && fmt(d.facts.capacity, 0)], ["Entrenador", d.facts.coach]].filter(([, v]) => v);
  return (
    <Frame>
      <Crumbs items={[{ name: "Analytics", to: "/analytics" }, { name: "Clubes", to: "/clubes" }, { name: d.name }]} />
      <section data-club-hero className="analytics-console relative mt-3 min-w-0 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-7">
        <div className="flex min-w-0 items-center gap-4 sm:gap-6">
          <TeamCrest name={d.name} className="size-20 sm:size-28" />
          <div className="min-w-0">
            <Link to="/analytics/$liga" params={{ liga: d.league.slug }} search={{}} className="text-sm font-bold text-analytics-gold underline underline-offset-2">{d.league.name}</Link>
            <h1 className="mt-1 break-words font-display text-4xl font-normal leading-none tracking-wide sm:text-7xl">{d.name}</h1>
          </div>
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-analytics-line pt-4 text-sm sm:grid-cols-3 lg:grid-cols-5">
          {facts.map(([name, value]) => <div key={name} className="min-w-0"><dt className="text-xs text-analytics-muted">{name}</dt><dd className="break-words font-bold">{value}</dd></div>)}
        </dl>
      </section>

      <Tabs tabs={[
        { id: "resumen", name: "Resumen", body: <Overview d={d} /> },
        ...(d.squad ? [{ id: "plantilla", name: "Plantilla", body: <SquadTab d={d} /> }] : []),
        ...(s ? [{ id: "partidos", name: "Partidos", body: (
          <>
            {s.next.length > 0 && <section className={panel}><h2 className={heading}>Próximos partidos</h2><p className="mt-1 text-xs text-analytics-muted">Hora del centro de México. Abre cada uno para ver su análisis.</p><NextMatches matches={s.next} /></section>}
            {s.planned.length > 0 && <section className={panel}><h2 className={heading}>{s.next.length ? "Más adelante" : "Próximos partidos"}</h2><p className="mt-1 text-xs text-analytics-muted">Según el calendario de {d.league.name}. El día puede moverse; la hora aparece cuando se confirma. Abre uno para comparar a los equipos.</p><PlannedMatches matches={s.planned} /></section>}
            <section className={panel}><h2 className={heading}>Últimos resultados en {d.league.name}</h2><GameList games={s.recent.games} name={d.name} /></section>
          </>
        ) }] : []),
      ]} />

      {d.slug === "real-madrid" && <BureauTeaser look="banner" className="mt-5" />}
      <Stories stories={d.stories} title={`Noticias de ${d.name}`} />
      <Videos videos={d.videos} title={`Videos de ${d.name}`} />
      {s && (
        <section className="analytics-console relative mt-5 flex min-w-0 flex-col gap-3 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <p className="font-display text-2xl leading-none tracking-wide sm:text-3xl">Compara a {d.name} con cualquier rival</p>
          <Link to="/analytics/$liga" params={{ liga: d.league.slug }} search={{ teamA: s.teamId }} className="inline-flex min-h-11 items-center gap-2 self-start rounded-full bg-analytics-gold px-5 text-sm font-extrabold text-[#0E1217] focus-visible:outline-2 focus-visible:outline-white">Abrir el comparador <ArrowRight className="size-4" aria-hidden="true" /></Link>
        </section>
      )}
      <Sources retrieved={d.retrieved} squadDate={d.squad && d.facts.squadDate} results={s && { source: s.source, last: s.last }} />
    </Frame>
  );
}

function Overview({ d }: { d: ClubProfile }) {
  const s = d.stats;
  if (!s) return <section className={panel}><p className="text-sm text-analytics-muted">Aún no hay suficientes resultados confirmados de esta temporada para medir su rendimiento.</p></section>;
  const t = s.table, r = s.recent;
  return (
    <>
      <section className={panel} data-club-form>
        <h2 className={heading}>Cómo llega</h2>
        <p className="mt-1 text-sm text-analytics-muted">
          Últimos {r.sample} partidos de {d.league.name}, hasta el {day(s.last)}: <strong className="text-analytics-ink">{r.wins} {r.wins === 1 ? "victoria" : "victorias"}, {plural(r.draws, "empate", "empates")} y {plural(r.losses, "derrota", "derrotas")}</strong>.
        </p>
        <p className="mt-4 flex items-center gap-2" aria-label={`Del más reciente al más antiguo: ${r.games.map((g) => (g.result === "G" ? "ganó" : g.result === "E" ? "empató" : "perdió")).join(", ")}`}>
          {r.games.map((g) => <span key={g.id} aria-hidden="true" className={`flex size-9 items-center justify-center rounded-lg text-sm font-extrabold text-analytics-result-ink ${g.result === "G" ? "bg-analytics-win" : g.result === "E" ? "bg-analytics-draw" : "bg-analytics-loss"}`}>{g.result}</span>)}
          <span aria-hidden="true" className="text-xs text-analytics-muted">Más reciente primero</span>
        </p>
        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Figure value={fmt(r.points, 2)} label="Puntos por partido" />
          <Figure value={fmt(r.gf, 2)} label="Goles a favor" note="por partido" />
          <Figure value={fmt(r.ga, 2)} label="Goles en contra" note="por partido" />
          <Figure value={r.cleanSheets} label="Porterías a cero" note={`en ${r.sample} partidos`} />
        </dl>
        {(r.winning > 1 || r.unbeaten > 2 || r.scoring > 3) && (
          <p className="mt-4 text-sm">Racha actual: <strong>{[r.winning > 1 ? `${r.winning} victorias seguidas` : r.unbeaten > 2 ? `${r.unbeaten} partidos sin perder` : "", r.scoring > 3 ? `${r.scoring} partidos seguidos marcando` : ""].filter(Boolean).join(" y ")}</strong>.</p>
        )}
        {s.power && <p className="mt-2 text-sm">Es el <strong>n.º {s.power.rank} de {s.power.of}</strong> en nuestro <Link to="/analytics/$liga" params={{ liga: d.league.slug }} search={{}} className={link}>Power Ranking</Link>, que ajusta los resultados según el rival.{s.title !== null && s.title >= 1 && <> Nuestro modelo estima en {chance(s.title)} su probabilidad de título; no es una garantía.</>}</p>}
      </section>

      {t && (
        <section className={panel} data-club-season>
          <h2 className={heading}>Temporada {s.season}-{String(s.season + 1).slice(2)} en {d.league.name}</h2>
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Figure value={`${t.position}.º`} label="Posición calculada" note={`de ${t.teams}, hasta el ${day(s.last)}`} />
            <Figure value={t.points} label="Puntos" note={`en ${t.played} partidos`} />
            <Figure value={`${t.wins}-${t.draws}-${t.losses}`} label="Ganados, empatados, perdidos" />
            <Figure value={signed(t.gf - t.ga)} label="Diferencia de goles" note={`${t.gf} a favor, ${t.ga} en contra`} />
          </dl>
          <h3 className="mt-6 font-sans text-base font-extrabold">Puntos partido a partido</h3>
          <PointsPath now={t.path} before={t.previous?.path ?? null} season={s.season} />
          {t.previous && <p className="mt-1 text-xs text-analytics-muted">La línea discontinua es la temporada anterior en el mismo número de partidos.</p>}
          <h3 className="mt-6 font-sans text-base font-extrabold">En casa y fuera</h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {([["En casa", t.home], ["Fuera", t.away]] as const).map(([name, x]) => x && (
              <div key={name} className="rounded-xl border border-analytics-line bg-analytics-panel-strong p-3">
                <div className="flex items-baseline justify-between gap-2"><strong>{name}</strong><span className="text-sm"><strong className="font-display text-2xl font-normal tabular-nums">{fmt(x.ppg, 2)}</strong> puntos por partido</span></div>
                <span aria-hidden="true" className="mt-2 flex h-3 gap-0.5 overflow-hidden rounded">{([[x.wins, "bg-analytics-win"], [x.draws, "bg-analytics-draw"], [x.losses, "bg-analytics-loss"]] as const).map(([n, c]) => n > 0 && <span key={c} className={c} style={{ flexGrow: n, flexBasis: 0 }} />)}</span>
                <p className="mt-2 text-xs text-analytics-muted">{plural(x.wins, "victoria", "victorias")}, {plural(x.draws, "empate", "empates")}, {plural(x.losses, "derrota", "derrotas")}. Goles: {x.gf} a favor y {x.ga} en contra.</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm">Tiene el <strong>{t.attackRank}.º ataque</strong> ({fmt(t.gf / t.played, 2)} goles por partido) y la <strong>{t.defenceRank}.ª defensa</strong> ({fmt(t.ga / t.played, 2)} recibidos). La media de la liga es {fmt(t.average, 2)}.</p>
          {s.europe && <p className="mt-2 text-sm">En la Champions League suma {s.europe.points} puntos en {s.europe.played} partidos: {s.europe.position}.º de {s.europe.teams}.</p>}
          <p className="mt-3 text-xs text-analytics-muted">La posición ordena por puntos, diferencia de goles y goles a favor; la tabla oficial puede desempatar de otra forma o incluir sanciones.</p>
        </section>
      )}
      {s.next[0] && <section className={panel}><h2 className={heading}>Próximo partido</h2><NextMatches matches={s.next.slice(0, 1)} /></section>}
      {!s.next[0] && s.planned[0] && <section className={panel}><h2 className={heading}>Próximo partido de liga</h2><PlannedMatches matches={s.planned.slice(0, 1)} /></section>}
    </>
  );
}
function SquadTab({ d }: { d: ClubProfile }) {
  const f = d.figures!;
  return (
    <>
      <section className={panel} data-club-squad><h2 className={heading}>Plantilla</h2><Squad players={d.squad!} /></section>
      <section className={panel} data-club-xray>
        <h2 className={heading}>Radiografía de la plantilla</h2>
        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Figure value={fmt(f.age)} label="Edad promedio" note="años" />
          <Figure value={f.young} label="Jóvenes" note="21 años o menos" />
          <Figure value={f.veterans} label="Veteranos" note="30 años o más" />
          <Figure value={f.nations.length} label="Nacionalidades" />
        </dl>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div><h3 className="font-sans text-base font-extrabold">Por edad</h3><Bars rows={f.bands} unit="jugadores" /></div>
          <div><h3 className="font-sans text-base font-extrabold">Por nacionalidad</h3><Bars rows={f.nations.slice(0, 6)} unit="jugadores" />{f.nations.length > 6 && <p className="mt-2 text-xs text-analytics-muted">Y {plural(f.nations.length - 6, "país más", "países más")}.</p>}</div>
        </div>
        <p className="mt-4 text-xs text-analytics-muted">Calculado con los {f.size} jugadores identificados de {d.name}. No indica cuántos minutos juega cada uno.</p>
      </section>
    </>
  );
}
