import { countryName, locale, tr } from "@/lib/i18n/core";
import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { TeamCrest } from "@/components/analytics/Club";
import { photoPage, photoSrc } from "@/components/profiles/PlayerPhoto";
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
    if (!d) return { meta: [{ title: tr("Futbolista no disponible | DelDeporte") }, { name: "robots", content: "noindex" }] };
    const path = "/jugadores/" + d.slug, club = d.clubInfo;
    return profileHead({
      title: `${d.name}: ficha, trayectoria y noticias | DelDeporte`,
      description: tr("{0}, {1} de {2}, {3} años. Ficha, trayectoria, momento de su equipo, próximos partidos y noticias.", [d.name, tr(LINE_NAME[d.line]).toLowerCase(), club.name, d.age]),
      path, indexable: d.indexable,
      graph: [
        { "@type": "Person", name: d.name, url: "https://deldeporte.com" + path, birthDate: d.born, jobTitle: tr("Futbolista"), ...(d.countries.length ? { nationality: { "@type": "Country", name: d.countries[0] } } : {}), ...(d.height ? { height: { "@type": "QuantitativeValue", value: d.height, unitCode: "CMT" } } : {}), memberOf: { "@type": "SportsTeam", name: club.name, url: "https://deldeporte.com/clubes/" + club.slug } },
        crumbGraph([[tr("Clubes"), "/clubes"], [club.name, "/clubes/" + club.slug], [d.name, path]]),
      ],
    });
  },
  notFoundComponent: () => <Notice title={tr("Este futbolista todavía no tiene perfil")} />,
  errorComponent: () => <Notice title={tr("No pudimos cargar el perfil")} />,
  component: PlayerPage,
});

function PlayerPage() {
  const d = Route.useLoaderData();
  const club = d.clubInfo, s = d.clubStats, year = Number(d.retrieved.slice(0, 4));
  const clubs = d.career.filter((x) => !x.national), nation = d.career.filter((x) => x.national);
  const born = new Intl.DateTimeFormat(locale(), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(d.born + "T12:00:00Z"));
  const facts = [[tr("Nombre completo"), d.full], [tr("Nacimiento"), born], [tr("Lugar"), d.birthplace], [tr("Nacionalidad deportiva"), countryName(d.countries[0])], [tr("Otra nacionalidad"), countryName(d.countries[1])], [tr("Estatura"), d.height && `${(d.height / 100).toFixed(2)} m`]].filter(([, v]) => v);
  const gap = d.squadAge === null ? null : d.age - d.squadAge;
  return (
    <Frame>
      <Crumbs items={[{ name: tr("Clubes"), to: "/clubes" }, { name: club.name, to: "/clubes/" + club.slug }, { name: d.name }]} />
      <section data-player-hero className="analytics-console relative mt-3 min-w-0 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-7">
        {d.no && !d.photo && <span aria-hidden="true" className="pointer-events-none !absolute -right-1 -top-4 font-display text-[9rem] leading-none text-white/10 sm:right-6 sm:text-[17rem]">{d.no}</span>}
        {d.photo && (
          <figure className="relative float-right mb-3 ml-4 w-28 sm:w-56">
            <div className="relative aspect-[4/5] overflow-hidden rounded-xl border-2 border-analytics-gold bg-[#0E1217] shadow-2xl">
              <img src={photoSrc(d.photo, 500)} alt={d.name} className="size-full object-cover object-[50%_15%]" />
              {d.no && <span className="absolute bottom-0 right-0 rounded-tl-lg bg-[#098926] px-2 font-display text-2xl leading-tight text-white tabular-nums sm:text-4xl" aria-hidden="true">{d.no}</span>}
            </div>
            <figcaption className="mt-1 text-[10px] leading-tight text-analytics-muted">
              {tr("Foto")}: <a href={photoPage(d.photo)} target="_blank" rel="noopener noreferrer" className="underline">{d.photoCredit ? `${d.photoCredit.author}${d.photoCredit.license ? ", " + d.photoCredit.license : ""}` : "Wikimedia Commons"}</a>
            </figcaption>
          </figure>
        )}
        <Link to="/clubes/$slug" params={{ slug: club.slug }} className="inline-flex items-center gap-2 text-sm font-bold text-analytics-gold underline underline-offset-2"><TeamCrest name={club.name} className="size-9" />{club.name}</Link>
        <h1 className="mt-3 max-w-[85%] break-words font-display text-5xl font-normal leading-[0.95] tracking-wide sm:text-8xl">{d.name}</h1>
        <p className="mt-2 text-sm font-semibold sm:text-base">{[tr(LINE_NAME[d.line]), d.no && tr("Dorsal {0}", [d.no]), tr("{0} años", [d.age])].filter(Boolean).join(" · ")}</p>
        <ShareButton tone="gold" className="relative mt-4" card={() => playerCard(d)} text={tr("{0}: ficha y trayectoria en DelDeporte.", [d.name])} path={"/jugadores/" + d.slug} />
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-analytics-line pt-4 text-sm sm:grid-cols-3">
          {facts.map(([name, value]) => <div key={name} className="min-w-0"><dt className="text-xs text-analytics-muted">{name}</dt><dd className="break-words font-bold">{value}</dd></div>)}
        </dl>
      </section>

      {clubs.length > 0 && (
        <section className={panel} data-player-career>
          <h2 className={heading}>{tr("Trayectoria")}</h2>
          <Career spells={clubs} year={year} />
          {nation.length > 0 && <><h3 className="mt-6 font-sans text-base font-extrabold">{tr("Selecciones")}</h3><Career spells={nation} year={year} /></>}
          <p className="mt-4 text-xs text-analytics-muted">{tr("Años de inicio y final en cada equipo, según Wikidata. Puede incluir cesiones y equipos filiales.")}</p>
        </section>
      )}

      {s && (
        <section className={panel} data-player-club>
          <h2 className={heading}>{tr("El momento de {0}", [club.name])}</h2>
          <p className="mt-1 text-sm text-analytics-muted">{tr("Datos del equipo, no del jugador. Últimos {0} partidos en {1}, hasta el {2}.", [s.recent.sample, club.league.name, day(s.last)])}</p>
          <dl className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Figure value={`${s.recent.wins}-${s.recent.draws}-${s.recent.losses}`} label={tr("Ganados, empatados, perdidos")} />
            <Figure value={fmt(s.recent.gf, 2)} label={tr("Goles a favor")} note={tr("por partido")} />
            <Figure value={fmt(s.recent.ga, 2)} label={tr("Goles en contra")} note={tr("por partido")} />
            {s.table ? <Figure value={`${s.table.position}.º`} label={tr("Posición calculada")} note={tr("{0} puntos en {1} partidos", [s.table.points, s.table.played])} /> : <Figure value={fmt(s.recent.points, 2)} label={tr("Puntos por partido")} />}
          </dl>
          {s.next.length > 0 && <><h3 className="mt-6 font-sans text-base font-extrabold">{tr("Próximos partidos del equipo")}</h3><NextMatches matches={s.next.slice(0, 2)} /></>}
          {!s.next.length && s.planned.length > 0 && <><h3 className="mt-6 font-sans text-base font-extrabold">{tr("Próximos partidos del equipo")}</h3><PlannedMatches matches={s.planned.slice(0, 2)} /></>}
          <p className="mt-4 text-sm"><Link to="/clubes/$slug" params={{ slug: club.slug }} className={link}>{tr("Ver el perfil de {0}", [club.name])}</Link></p>
        </section>
      )}

      <Stories stories={d.stories} title={tr("Noticias de {0}", [d.name])} />
      <Videos videos={d.videos} title={tr("Videos de {0}", [d.name])} />

      {d.others.length > 0 && (
        <section data-player-others className="analytics-console relative mt-5 min-w-0 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-7">
          <h2 className="font-display text-3xl font-normal leading-none tracking-wide sm:text-4xl">{tr("Otros {0} en las noticias", [LINES.find(([id]) => id === d.line)![1].toLowerCase()])}</h2>
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{d.others.map((p) => <li key={p.slug} className="min-w-0"><PlayerTile p={p} dark /></li>)}</ul>
        </section>
      )}

      {d.mates.length > 0 && (
        <section className={panel} data-player-mates>
          <h2 className={heading}>{tr("{0} de {1}", [LINES.find(([id]) => id === d.line)![1], club.name])}</h2>
          {gap !== null && <p className="mt-1 text-sm text-analytics-muted">{tr("{0} tiene {1} años; la plantilla promedia {2}. Comparte posición con {3}.", [d.name, d.age, fmt(d.squadAge), plural(d.mates.length, "compañero", "compañeros")])}</p>}
          <ul className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{d.mates.map((p) => <li key={p.slug} className="min-w-0"><PlayerRow p={p} /></li>)}</ul>
        </section>
      )}
      <Sources retrieved={d.retrieved} squadDate={d.squadDate} />
    </Frame>
  );
}
