import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { TeamCrest } from "@/components/analytics/Club";
import { PlannedMatches } from "@/components/analytics/PlannedMatches";
import { Career } from "@/components/profiles/Career";
import { Crumbs, Figure, Frame, NextMatches, Notice, Sources, Stories, Videos, crumbGraph, heading, link, panel, plural, profileHead } from "@/components/profiles/Parts";
import { PlayerTile } from "@/components/profiles/Discover";
import { ShareButton } from "@/components/share/ShareButton";
import { playerCard } from "@/lib/share-cards";
import { PlayerRow } from "@/components/profiles/Squad";
import { day, fmt } from "@/lib/analytics/format";
import { LINES, LINE_NAME } from "@/lib/profiles/clubs";
import { playerPage } from "@/lib/profiles/profiles.functions";

export const Route = createFileRoute("/jugadores/$slug")({
  loader: async ({ params }) => {
    const found = /^[a-z0-9-]{2,80}$/.test(params.slug) ? await playerPage({ data: params.slug }) : null;
    if (!found) throw notFound();
    return found;
  },
  staleTime: 60_000,
  head: ({ loaderData: d }) => {
    if (!d) return { meta: [{ title: "Futbolista no disponible | DelDeporte" }, { name: "robots", content: "noindex" }] };
    const path = "/jugadores/" + d.slug, club = d.clubInfo;
    return profileHead({
      title: `${d.name}: ficha, trayectoria y noticias | DelDeporte`,
      description: `${d.name}, ${LINE_NAME[d.line].toLowerCase()} de ${club.name}, ${d.age} años. Ficha, trayectoria, momento de su equipo, próximos partidos y noticias.`,
      path, indexable: d.indexable,
      graph: [
        { "@type": "Person", name: d.name, url: "https://deldeporte.com" + path, birthDate: d.born, jobTitle: "Futbolista", ...(d.countries.length ? { nationality: { "@type": "Country", name: d.countries[0] } } : {}), ...(d.height ? { height: { "@type": "QuantitativeValue", value: d.height, unitCode: "CMT" } } : {}), memberOf: { "@type": "SportsTeam", name: club.name, url: "https://deldeporte.com/clubes/" + club.slug } },
        crumbGraph([["Clubes", "/clubes"], [club.name, "/clubes/" + club.slug], [d.name, path]]),
      ],
    });
  },
  notFoundComponent: () => <Notice title="Este futbolista todavía no tiene perfil" />,
  errorComponent: () => <Notice title="No pudimos cargar el perfil" />,
  component: PlayerPage,
});

function PlayerPage() {
  const d = Route.useLoaderData();
  const club = d.clubInfo, s = d.clubStats, year = Number(d.retrieved.slice(0, 4));
  const clubs = d.career.filter((x) => !x.national), nation = d.career.filter((x) => x.national);
  const born = new Intl.DateTimeFormat("es-MX", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(d.born + "T12:00:00Z"));
  const facts = [["Nombre completo", d.full], ["Nacimiento", born], ["Lugar", d.birthplace], ["Nacionalidad deportiva", d.countries[0]], ["Otra nacionalidad", d.countries[1]], ["Estatura", d.height && `${(d.height / 100).toFixed(2)} m`]].filter(([, v]) => v);
  const gap = d.squadAge === null ? null : d.age - d.squadAge;
  return (
    <Frame>
      <Crumbs items={[{ name: "Clubes", to: "/clubes" }, { name: club.name, to: "/clubes/" + club.slug }, { name: d.name }]} />
      <section data-player-hero className="analytics-console relative mt-3 min-w-0 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-7">
        {d.no && <span aria-hidden="true" className="pointer-events-none !absolute -right-1 -top-4 font-display text-[9rem] leading-none text-white/10 sm:right-6 sm:text-[17rem]">{d.no}</span>}
        <Link to="/clubes/$slug" params={{ slug: club.slug }} className="inline-flex items-center gap-2 text-sm font-bold text-analytics-gold underline underline-offset-2"><TeamCrest name={club.name} className="size-9" />{club.name}</Link>
        <h1 className="mt-3 max-w-[85%] break-words font-display text-5xl font-normal leading-[0.95] tracking-wide sm:text-8xl">{d.name}</h1>
        <p className="mt-2 text-sm font-semibold sm:text-base">{[LINE_NAME[d.line], d.no && `Dorsal ${d.no}`, `${d.age} años`].filter(Boolean).join(" · ")}</p>
        <ShareButton tone="gold" className="relative mt-4" card={() => playerCard(d)} text={`${d.name}: ficha y trayectoria en DelDeporte.`} path={"/jugadores/" + d.slug} />
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-analytics-line pt-4 text-sm sm:grid-cols-3">
          {facts.map(([name, value]) => <div key={name} className="min-w-0"><dt className="text-xs text-analytics-muted">{name}</dt><dd className="break-words font-bold">{value}</dd></div>)}
        </dl>
      </section>

      {clubs.length > 0 && (
        <section className={panel} data-player-career>
          <h2 className={heading}>Trayectoria</h2>
          <Career spells={clubs} year={year} />
          {nation.length > 0 && <><h3 className="mt-6 font-sans text-base font-extrabold">Selecciones</h3><Career spells={nation} year={year} /></>}
          <p className="mt-4 text-xs text-analytics-muted">Años de inicio y final en cada equipo, según Wikidata. Puede incluir cesiones y equipos filiales.</p>
        </section>
      )}

      {s && (
        <section className={panel} data-player-club>
          <h2 className={heading}>El momento de {club.name}</h2>
          <p className="mt-1 text-sm text-analytics-muted">Datos del equipo, no del jugador. Últimos {s.recent.sample} partidos en {club.league.name}, hasta el {day(s.last)}.</p>
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Figure value={`${s.recent.wins}-${s.recent.draws}-${s.recent.losses}`} label="Ganados, empatados, perdidos" />
            <Figure value={fmt(s.recent.gf, 2)} label="Goles a favor" note="por partido" />
            <Figure value={fmt(s.recent.ga, 2)} label="Goles en contra" note="por partido" />
            {s.table ? <Figure value={`${s.table.position}.º`} label="Posición calculada" note={`${s.table.points} puntos en ${s.table.played} partidos`} /> : <Figure value={fmt(s.recent.points, 2)} label="Puntos por partido" />}
          </dl>
          {s.next.length > 0 && <><h3 className="mt-6 font-sans text-base font-extrabold">Próximos partidos del equipo</h3><NextMatches matches={s.next.slice(0, 2)} /></>}
          {!s.next.length && s.planned.length > 0 && <><h3 className="mt-6 font-sans text-base font-extrabold">Próximos partidos del equipo</h3><PlannedMatches matches={s.planned.slice(0, 2)} /></>}
          <p className="mt-4 text-sm"><Link to="/clubes/$slug" params={{ slug: club.slug }} className={link}>Ver el perfil de {club.name}</Link></p>
        </section>
      )}

      <Stories stories={d.stories} title={`Noticias de ${d.name}`} />
      <Videos videos={d.videos} title={`Videos de ${d.name}`} />

      {d.others.length > 0 && (
        <section data-player-others className="analytics-console relative mt-5 min-w-0 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-7">
          <h2 className="font-display text-3xl font-normal leading-none tracking-wide sm:text-4xl">Otros {LINES.find(([id]) => id === d.line)![1].toLowerCase()} en las noticias</h2>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{d.others.map((p) => <li key={p.slug} className="min-w-0"><PlayerTile p={p} dark /></li>)}</ul>
        </section>
      )}

      {d.mates.length > 0 && (
        <section className={panel} data-player-mates>
          <h2 className={heading}>{LINES.find(([id]) => id === d.line)![1]} de {club.name}</h2>
          {gap !== null && <p className="mt-1 text-sm text-analytics-muted">{d.name} tiene {d.age} años; la plantilla promedia {fmt(d.squadAge)}.{" "}Comparte posición con {plural(d.mates.length, "compañero", "compañeros")}.</p>}
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{d.mates.map((p) => <li key={p.slug} className="min-w-0"><PlayerRow p={p} /></li>)}</ul>
        </section>
      )}
      <Sources retrieved={d.retrieved} squadDate={d.squadDate} />
    </Frame>
  );
}
