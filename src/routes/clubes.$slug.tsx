import { CALENDAR_YEAR } from "@/lib/analytics/football";
import { countryName, tr } from "@/lib/i18n/core";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { TeamCrest } from "@/components/analytics/Club";
import { PlannedMatches } from "@/components/analytics/PlannedMatches";
import { GameList } from "@/components/analytics/GameList";
import { BureauTeaser } from "@/components/Bureau";
import { Bars, Crumbs, Figure, Frame, NextMatches, Notice, Sources, Stories, Tabs, Videos, crumbGraph, heading, link, panel, plural, profileHead } from "@/components/profiles/Parts";
import { Form } from "@/components/profiles/Board";
import { Rivals } from "@/components/profiles/Rivals";
import { ShareButton } from "@/components/share/ShareButton";
import { clubCard, squadCard } from "@/lib/share-cards";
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
    if (!d) return { meta: [{ title: tr("Club no disponible | DelDeporte") }, { name: "robots", content: "noindex" }] };
    const path = "/clubes/" + d.slug;
    return profileHead({
      title: tr("{0}: plantilla, forma y próximos partidos | DelDeporte", [d.name]),
      description: tr("{0}, {1}: {2}resultados recientes, rendimiento en casa y fuera, calendario y noticias.", [d.name, d.league.name, d.squad && !d.missing ? tr("plantilla de {0} jugadores, ", [d.squad.length]) : ""]),
      path, indexable: d.indexable,
      graph: [
        { "@type": "SportsTeam", name: d.name, sport: "Fútbol", url: "https://deldeporte.com" + path, ...(d.facts.founded ? { foundingDate: String(d.facts.founded) } : {}), ...(d.facts.venue ? { location: { "@type": "Place", name: d.facts.venue } } : {}), ...(d.facts.coach ? { coach: { "@type": "Person", name: d.facts.coach } } : {}), memberOf: { "@type": "SportsOrganization", name: d.league.name } },
        crumbGraph([[tr("Analytics"), "/analytics"], [tr("Clubes"), "/clubes"], [d.name, path]]),
      ],
    });
  },
  notFoundComponent: () => <Notice title={tr("Este club todavía no tiene perfil")} />,
  errorComponent: () => <Notice title={tr("No pudimos cargar el club")} />,
  component: ClubPage,
});

const signed = (n: number) => (n > 0 ? `+${n}` : String(n));

function ClubPage() {
  const d = Route.useLoaderData();
  const s = d.stats, t = s?.table;
  const facts = [[tr("Ciudad"), d.facts.city], [tr("Fundación"), d.facts.founded], [tr("Estadio"), d.facts.venue], [tr("Capacidad"), d.facts.capacity && fmt(d.facts.capacity, 0)], [tr("Entrenador"), d.facts.coach]].filter(([, v]) => v);
  return (
    <Frame>
      <Crumbs items={[{ name: tr("Analytics"), to: "/analytics" }, { name: tr("Clubes"), to: "/clubes" }, { name: d.name }]} />
      <section data-club-hero className="analytics-console relative mt-3 min-w-0 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-7">
        <div className="flex min-w-0 items-center gap-4 sm:gap-6">
          <TeamCrest name={d.name} className="size-20 sm:size-28" />
          <div className="min-w-0 flex-1">
            <Link to="/analytics/$liga" params={{ liga: d.league.slug }} search={{}} className="text-sm font-bold text-analytics-gold underline underline-offset-2">{d.league.name}</Link>
            <h1 className="mt-1 break-words font-display text-4xl font-normal leading-none tracking-wide sm:text-7xl">{d.name}</h1>
          </div>
        </div>
        {s && <ShareButton tone="gold" className="mt-4" card={() => clubCard(d)} text={tr("Así llega {0}: {1} victorias, {2} empates y {3} derrotas en sus últimos {4} partidos.", [d.name, s.recent.wins, s.recent.draws, s.recent.losses, s.recent.sample])} path={"/clubes/" + d.slug} />}
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-analytics-line pt-4 text-sm sm:grid-cols-3 lg:grid-cols-5">
          {facts.map(([name, value]) => <div key={name} className="min-w-0"><dt className="text-xs text-analytics-muted">{name}</dt><dd className="break-words font-bold">{value}</dd></div>)}
        </dl>
      </section>

      <Tabs tabs={[
        { id: "resumen", name: tr("Resumen"), body: <Overview d={d} /> },
        ...(d.squad ? [{ id: "plantilla", name: tr("Plantilla"), body: <SquadTab d={d} /> }] : []),
        ...(s ? [{ id: "partidos", name: tr("Partidos"), body: (
          <>
            {s.next.length > 0 && <section className={panel}><h2 className={heading}>{tr("Próximos partidos")}</h2><p className="mt-1 text-xs text-analytics-muted">{tr("Hora del centro de México. Abre cada uno para ver su análisis.")}</p><NextMatches matches={s.next} /></section>}
            {s.planned.length > 0 && <section className={panel}><h2 className={heading}>{s.next.length ? tr("Más adelante") : tr("Próximos partidos")}</h2><p className="mt-1 text-xs text-analytics-muted">{tr("Las fechas por confirmar pueden moverse uno o dos días. Abre uno para comparar a los equipos.")}</p><PlannedMatches matches={s.planned} /></section>}
            <section className={panel}><h2 className={heading}>{tr("Últimos resultados en {0}", [d.league.name])}</h2><GameList games={s.recent.games} name={d.name} /></section>
          </>
        ) }] : []),
      ]} />

      <Rivals d={d} />
      {d.slug === "real-madrid" && <BureauTeaser look="banner" className="mt-5" />}
      <Stories stories={d.stories} title={tr("Noticias de {0}", [d.name])} />
      <Videos videos={d.videos} title={tr("Videos de {0}", [d.name])} />
      <Sources retrieved={d.retrieved} squadDate={d.squad && d.facts.squadDate} results={s && { source: s.source, last: s.last }} />
    </Frame>
  );
}

function Overview({ d }: { d: ClubProfile }) {
  const s = d.stats;
  if (!s) return <section className={panel}><p className="text-sm text-analytics-muted">{tr("Aún no hay suficientes resultados confirmados de esta temporada para medir su rendimiento.")}</p></section>;
  const t = s.table, r = s.recent;
  return (
    <>
      <section className={panel} data-club-form>
        <h2 className={heading}>{tr("Cómo llega")}</h2>
        <p className="mt-1 text-sm text-analytics-muted">{tr("Últimos {0} partidos de {1}, hasta el {2}: ", [r.sample, d.league.name, day(s.last)])}<strong className="text-analytics-ink">{r.wins} {r.wins === 1 ? "victoria" : "victorias"}, {plural(r.draws, "empate", "empates")} y {plural(r.losses, "derrota", "derrotas")}</strong>.
        </p>
        <p className="mt-4 flex flex-wrap items-center gap-2"><Form last={r.last} large /><span aria-hidden="true" className="text-xs text-analytics-muted">{tr("Más reciente primero")}</span></p>
        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Figure value={fmt(r.points, 2)} label={tr("Puntos por partido")} />
          <Figure value={fmt(r.gf, 2)} label={tr("Goles a favor")} note={tr("por partido")} />
          <Figure value={fmt(r.ga, 2)} label={tr("Goles en contra")} note={tr("por partido")} />
          <Figure value={r.cleanSheets} label={tr("Porterías a cero")} note={tr("en {0} partidos", [r.sample])} />
        </dl>
        {(r.winning > 1 || r.unbeaten > 2 || r.scoring > 3) && (
          <p className="mt-4 text-sm">{tr("Racha actual: ")}<strong>{[r.winning > 1 ? `${r.winning} victorias seguidas` : r.unbeaten > 2 ? tr("{0} partidos sin perder", [r.unbeaten]) : "", r.scoring > 3 ? tr("{0} partidos seguidos marcando", [r.scoring]) : ""].filter(Boolean).join(" y ")}</strong>.</p>
        )}
        {s.power && <p className="mt-2 text-sm">{tr("Es el ")}<strong>{tr("n.º {0} de {1}", [s.power.rank, s.power.of])}</strong>{tr(" en nuestro ")}<Link to="/analytics/$liga" params={{ liga: d.league.slug }} search={{}} className={link}>{tr("Power Ranking")}</Link>{tr(", que ajusta los resultados según el rival.")}{s.title !== null && s.title >= 1 && <>{tr(" Nuestro modelo estima en {0} su probabilidad de título; no es una garantía.", [chance(s.title)])}</>}</p>}
      </section>

      {t && (
        <section className={panel} data-club-season>
          <h2 className={heading}>{CALENDAR_YEAR.has(d.league.id) ? tr("Temporada {0} en {1}", [s.season, d.league.name]) : tr("Temporada {0}-{1} en {2}", [s.season, String(s.season + 1).slice(2), d.league.name])}</h2>
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Figure value={`${t.position}.º`} label={tr("Posición calculada")} note={tr("de {0}, hasta el {1}", [t.teams, day(s.last)])} />
            <Figure value={t.points} label={tr("Puntos")} note={tr("en {0} partidos", [t.played])} />
            <Figure value={`${t.wins}-${t.draws}-${t.losses}`} label={tr("Ganados, empatados, perdidos")} />
            <Figure value={signed(t.gf - t.ga)} label={tr("Diferencia de goles")} note={tr("{0} a favor, {1} en contra", [t.gf, t.ga])} />
          </dl>
          <h3 className="mt-6 font-sans text-base font-extrabold">{tr("Puntos partido a partido")}</h3>
          <PointsPath now={t.path} before={t.previous?.path ?? null} season={s.season} calendar={CALENDAR_YEAR.has(d.league.id)} />
          {t.previous && <p className="mt-1 text-xs text-analytics-muted">{tr("La línea discontinua es la temporada anterior en el mismo número de partidos.")}</p>}
          <h3 className="mt-6 font-sans text-base font-extrabold">{tr("En casa y fuera")}</h3>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {([[tr("En casa"), t.home], [tr("Fuera"), t.away]] as const).map(([name, x]) => x && (
              <div key={name} className="rounded-xl border border-analytics-line bg-analytics-panel-strong p-3">
                <div className="flex items-baseline justify-between gap-2"><strong>{name}</strong><span className="text-sm"><strong className="font-display text-2xl font-normal tabular-nums">{fmt(x.ppg, 2)}</strong>{tr(" puntos por partido")}</span></div>
                <span aria-hidden="true" className="mt-2 flex h-3 gap-0.5 overflow-hidden rounded">{([[x.wins, "bg-analytics-win"], [x.draws, "bg-analytics-draw"], [x.losses, "bg-analytics-loss"]] as const).map(([n, c]) => n > 0 && <span key={c} className={c} style={{ flexGrow: n, flexBasis: 0 }} />)}</span>
                <p className="mt-2 text-xs text-analytics-muted">{tr("{0}, {1}, {2}. Goles: {3} a favor y {4} en contra.", [plural(x.wins, "victoria", "victorias"), plural(x.draws, "empate", "empates"), plural(x.losses, "derrota", "derrotas"), x.gf, x.ga])}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-sm">{tr("Tiene el ")}<strong>{tr("{0}.º ataque", [t.attackRank])}</strong>{tr(" ({0} goles por partido) y la ", [fmt(t.gf / t.played, 2)])}<strong>{tr("{0}.ª defensa", [t.defenceRank])}</strong>{tr(" ({0} recibidos). La media de la liga es {1}.", [fmt(t.ga / t.played, 2), fmt(t.average, 2)])}</p>
          {s.europe && <p className="mt-2 text-sm">{tr("En la {4} suma {0} puntos en {1} partidos: {2}.º de {3}.", [s.europe.points, s.europe.played, s.europe.position, s.europe.teams, s.europe.cup])}</p>}
          <p className="mt-3 text-xs text-analytics-muted">{tr("La posición ordena por puntos, diferencia de goles y goles a favor; la tabla oficial puede desempatar de otra forma o incluir sanciones.")}</p>
        </section>
      )}
      {s.next[0] && <section className={panel}><h2 className={heading}>{tr("Próximo partido")}</h2><NextMatches matches={s.next.slice(0, 1)} /></section>}
      {!s.next[0] && s.planned[0] && <section className={panel}><h2 className={heading}>{tr("Próximo partido")}</h2><PlannedMatches matches={s.planned.slice(0, 1)} /></section>}
    </>
  );
}
function SquadTab({ d }: { d: ClubProfile }) {
  const f = d.figures;
  const list = <section className={panel} data-club-squad><h2 className={heading}>{tr("Plantilla")}</h2>{d.missing > 0 && <p className="mt-1 text-sm text-analytics-muted">{tr("Faltan {0} jugadores sin datos suficientes en las fuentes abiertas, por eso no calculamos promedios.", [d.missing])}</p>}<Squad players={d.squad!} /></section>;
  if (!f) return list;
  return (
    <>
      {list}
      <section className={panel} data-club-xray>
        <div className="flex flex-wrap items-center justify-between gap-2"><h2 className={heading}>{tr("Radiografía de la plantilla")}</h2><ShareButton card={() => squadCard(d)} text={tr("Así es la plantilla de {0}: {1} jugadores y {2} años de promedio.", [d.name, f.size, fmt(f.age)])} path={"/clubes/" + d.slug} /></div>
        <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <Figure value={fmt(f.age)} label={tr("Edad promedio")} note={tr("años")} />
          <Figure value={f.young} label={tr("Jóvenes")} note={tr("21 años o menos")} />
          <Figure value={f.veterans} label={tr("Veteranos")} note={tr("30 años o más")} />
          <Figure value={f.nations.length} label={tr("Nacionalidades")} />
        </dl>
        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div><h3 className="font-sans text-base font-extrabold">{tr("Por edad")}</h3><Bars rows={f.bands.map((x) => ({ ...x, name: tr(x.name) }))} unit={tr("jugadores")} /></div>
          <div><h3 className="font-sans text-base font-extrabold">{tr("Por nacionalidad")}</h3><Bars rows={f.nations.slice(0, 6).map((x) => ({ ...x, name: countryName(x.name) }))} unit={tr("jugadores")} />{f.nations.length > 6 && <p className="mt-2 text-xs text-analytics-muted">Y {plural(f.nations.length - 6, "país más", "países más")}.</p>}</div>
        </div>
        <p className="mt-4 text-xs text-analytics-muted">{tr("Calculado con los {0} jugadores identificados de {1}. No indica cuántos minutos juega cada uno.", [f.size, d.name])}</p>
      </section>
    </>
  );
}
