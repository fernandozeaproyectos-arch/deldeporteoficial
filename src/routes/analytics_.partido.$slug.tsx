import { createFileRoute, Link, notFound } from "@tanstack/react-router";
import { ArrowRight, Share2 } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Club, TeamCrest } from "@/components/analytics/Club";
import { GameList } from "@/components/analytics/GameList";
import { MarketTable, OddsCalculator } from "@/components/analytics/BettingTools";
import { ClubLinks } from "@/components/profiles/ClubLinks";
import { PowerDuel } from "@/components/analytics/PowerRanking";
import { day, fmt, kickoffTime } from "@/lib/analytics/format";
import { LEAGUE_SLUGS } from "@/lib/analytics/leagues";
import { matchId, matchSlug, roundLabel } from "@/lib/analytics/match-link";
import type { MatchCenter } from "@/lib/analytics/match.server";
import { matchPage } from "@/lib/analytics/page.functions";
import { leagueLogo } from "@/lib/football-leagues";

const BASE = "https://deldeporte.com";
const pathOf = ({ match: m }: MatchCenter) => `/analytics/partido/${matchSlug(m.home, m.away, m.id)}`;

export const Route = createFileRoute("/analytics_/partido/$slug")({
  loader: async ({ params }) => {
    const id = matchId(params.slug);
    const found = id === null ? null : await matchPage({ data: id });
    if (!found) throw notFound();
    return found;
  },
  staleTime: 60_000,
  head: ({ loaderData: d }) => {
    if (!d) return { meta: [{ title: "Partido no disponible | DelDeporte Analytics" }, { name: "robots", content: "noindex" }] };
    const m = d.match;
    const url = BASE + pathOf(d);
    const title = `${m.home} vs. ${m.away}: análisis y estadísticas | DelDeporte`;
    const description = `${m.league.name}, ${day(m.kickoff)}. Fuerza de cada equipo, resultados recientes, historial y mercados de ${m.home} y ${m.away} antes del partido.`;
    const image = `${BASE}/analytics-og.jpg`;
    const club = (name: string) => ({ "@type": "SportsTeam", name });
    return {
      meta: [
        { title },
        { name: "description", content: description },
        // Without enough matches of both clubs there is nothing worth a search result.
        ...(d.estimate ? [] : [{ name: "robots", content: "noindex, follow" }]),
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: url },
        { property: "og:type", content: "website" },
        { property: "og:image", content: image },
        { property: "og:image:secure_url", content: image },
        { property: "og:image:type", content: "image/jpeg" },
        { property: "og:image:width", content: "1200" },
        { property: "og:image:height", content: "675" },
        { property: "og:image:alt", content: "DelDeporte Analytics: estadísticas, tendencias y análisis deportivo." },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: title },
        { name: "twitter:description", content: description },
        { name: "twitter:image", content: image },
      ],
      links: [{ rel: "canonical", href: url }],
      scripts: [
        {
          type: "application/ld+json",
          children: JSON.stringify({
            "@context": "https://schema.org",
            "@graph": [
              {
                "@type": "SportsEvent",
                name: `${m.home} vs. ${m.away}`,
                sport: "Fútbol",
                startDate: m.kickoff,
                url,
                homeTeam: club(m.home),
                awayTeam: club(m.away),
                ...(m.venue ? { location: { "@type": "Place", name: m.venue } } : {}),
              },
              {
                "@type": "BreadcrumbList",
                itemListElement: [
                  { "@type": "ListItem", position: 1, name: "Analytics", item: `${BASE}/analytics` },
                  { "@type": "ListItem", position: 2, name: m.league.name, item: `${BASE}/analytics/${LEAGUE_SLUGS[m.league.id]}` },
                  { "@type": "ListItem", position: 3, name: `${m.home} vs. ${m.away}`, item: url },
                ],
              },
            ],
          }).replace(/</g, "\\u003c"),
        },
      ],
    };
  },
  notFoundComponent: () => (
    <Notice title="Este partido no está disponible">
      Mostramos los partidos de los próximos días y los de las últimas semanas de nuestras diez competiciones.
    </Notice>
  ),
  errorComponent: () => <Notice title="No pudimos cargar el partido">Inténtalo de nuevo en unos minutos.</Notice>,
  component: MatchPage,
});

const panel = "mt-5 min-w-0 rounded-2xl border border-analytics-line bg-analytics-panel p-4 sm:p-6";
const heading = "font-sans text-xl font-extrabold tracking-tight sm:text-2xl";
const link = "font-semibold text-analytics-signal underline underline-offset-2";

function Frame({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main className="min-w-0 bg-analytics-bg text-analytics-ink">
        <div className="mx-auto max-w-5xl px-3 py-4 sm:px-6 sm:py-7">{children}</div>
      </main>
      <SiteFooter />
    </div>
  );
}
function Notice({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Frame>
      <section className={panel}>
        <h1 className="font-display text-4xl font-normal tracking-wide">{title}</h1>
        <p className="mt-2 text-sm text-analytics-muted">{children}</p>
        <p className="mt-4 flex flex-wrap gap-4 text-sm">
          <Link to="/calendario" className={link}>Ver el calendario</Link>
          <Link to="/analytics" className={link}>Ir a Analytics</Link>
        </p>
      </section>
    </Frame>
  );
}

function MatchPage() {
  const d = Route.useLoaderData();
  const { match: m, others, analysis, estimate } = d;
  const sides = analysis?.a && analysis.b ? [analysis.a, analysis.b] : null;
  const round = roundLabel(m.round);
  const league = { liga: LEAGUE_SLUGS[m.league.id] };
  const share = `https://wa.me/?text=${encodeURIComponent(`${m.home} vs. ${m.away}: análisis previo en DelDeporte\n${BASE}${pathOf(d)}`)}`;
  return (
    <Frame>
      <nav aria-label="Ruta" className="flex flex-wrap gap-x-2 text-xs text-analytics-muted">
        <Link to="/analytics" className={link}>Analytics</Link>
        <span aria-hidden="true">›</span>
        <Link to="/analytics/$liga" params={league} className={link}>{m.league.name}</Link>
      </nav>

      <section data-match-hero className="analytics-console relative mt-3 min-w-0 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-7">
        <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-center text-xs font-bold">
          <img src={leagueLogo(m.league.id === 239 ? 242 : m.league.id)} alt="" className="size-7 rounded bg-white object-contain p-0.5" />
          {m.league.name}{round && ` · ${round}`}
        </p>
        <h1 className="sr-only">{m.home} vs. {m.away}: análisis del partido</h1>
        <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-start gap-2 sm:gap-6">
          {[m.home, m.away].map((name, i) => (
            <div key={i} className={`flex min-w-0 flex-col items-center gap-2 text-center ${i ? "order-3" : ""}`}>
              <TeamCrest name={name} className="size-16 sm:size-24" />
              <p className="max-w-full break-words font-display text-2xl leading-none tracking-wide sm:text-4xl">{name}</p>
              <p className="text-xs text-analytics-muted">{i ? "Visitante" : "Local"}</p>
            </div>
          ))}
          <p className="order-2 pt-4 font-display text-4xl leading-none text-analytics-gold tabular-nums sm:pt-7 sm:text-6xl">
            {m.score ? `${m.score[0]}–${m.score[1]}` : "VS"}
          </p>
        </div>
        <div className="mt-5 text-center text-sm">
          <p className="font-bold"><time dateTime={m.kickoff}>{kickoffTime(m.kickoff)}</time></p>
          <p className="text-xs text-analytics-muted">Hora del centro de México{m.venue && ` · ${m.venue}`}</p>
          {m.state !== "next" && (
            <p className="mt-2 text-xs font-bold text-analytics-gold">
              {m.state === "final" ? `Finalizado${m.decided ? ` · ${m.decided}` : ""}. El análisis usa solo datos anteriores al partido.${m.backup ? " Marcador de respaldo: ESPN." : ""}` : m.state === "off" ? "Partido aplazado o suspendido." : <>Ya comenzó. Sigue el marcador en <Link to="/en-vivo" className="underline underline-offset-2">En Vivo</Link>.</>}
            </p>
          )}
        </div>
      </section>

      <ClubLinks names={[m.home, m.away]} className="mt-4 justify-center" />

      {estimate && (
        <section data-match-estimate className={panel} aria-labelledby="estimate-title">
          <h2 id="estimate-title" className={heading}>Probabilidad estimada del resultado</h2>
          <p className="mt-1 text-sm text-analytics-muted">Según nuestro modelo de fuerza y la ventaja de jugar en casa, en 90 minutos.</p>
          <div aria-hidden="true" className="mt-4 flex h-4 gap-0.5">
            <span className="analytics-grow h-full rounded-l-full bg-analytics-signal" style={{ width: `${estimate.home}%` }} />
            <span className="h-full bg-analytics-draw" style={{ width: `${estimate.draw}%` }} />
            <span className="h-full rounded-r-full bg-analytics-gold" style={{ width: `${estimate.away}%` }} />
          </div>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
            {([[m.home, estimate.home, "bg-analytics-signal"], ["Empate", estimate.draw, "bg-analytics-draw"], [m.away, estimate.away, "bg-analytics-gold"]] as const).map(([name, value, color], i) => (
              <div key={i} className="min-w-0">
                <dd className="font-display text-4xl leading-none tabular-nums sm:text-5xl">{value}%</dd>
                <dt className="mt-1 break-words text-xs text-analytics-muted sm:text-sm">
                  <span aria-hidden="true" className={`mr-1.5 inline-block size-2 rounded-full ${color}`} />{name}
                </dt>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs leading-relaxed text-analytics-muted">
            Es una estimación, no una garantía ni una recomendación de apuesta. Solo conoce marcadores: ignora lesiones, alineaciones y
            fichajes. En 2,565 partidos pasados, cuando dio al local entre 60% y 70%, el local ganó el 64%.
            {m.league.id === 253 && " En la MLS la prueba fue corta y no permite confirmar que supere a las frecuencias de la liga."} +18.
          </p>
        </section>
      )}

      {!estimate && (
        <section className={panel}>
          <p className="text-sm text-analytics-muted">
            Todavía no hay suficientes partidos de ambos equipos para estimar el resultado. No sustituimos los datos que faltan.
          </p>
        </section>
      )}

      {analysis && sides && (
        <>
          <PowerDuel data={analysis} label={null} />
          <section className={panel} aria-labelledby="form-title">
            <h2 id="form-title" className={heading}>Cómo llegan</h2>
            <p className="mt-1 text-sm text-analytics-muted">
              {m.home} en casa y {m.away} fuera, en esta competición. Datos hasta {day(analysis.coverage.last)}.
            </p>
            <div className="mt-4 grid gap-5 md:grid-cols-2">
              {sides.map(({ team, summary: s }, i) => (
                <div key={team.id} className="min-w-0">
                  <h3 className="font-sans text-base font-extrabold"><Club name={team.name} crest="size-7" /></h3>
                  {s.sample > 0 && (
                    <p className="mt-2 text-sm">
                      Últimos {s.sample} {i ? "de visitante" : "de local"}: <strong>{s.wins} G · {s.draws} E · {s.losses} P</strong>, {fmt(s.gfAvg, 2)} goles a favor y {fmt(s.gaAvg, 2)} en contra por partido.
                    </p>
                  )}
                  <GameList games={s.games.slice(0, 5)} name={team.name} />
                </div>
              ))}
            </div>
            {analysis.visibleResults !== null && (
              <p className="mt-3 text-xs text-analytics-muted">Solo se listan los marcadores más recientes; los promedios usan todos los partidos indicados.</p>
            )}
          </section>
          <section id="cuotas" className={`${panel} scroll-mt-32`} aria-label="Mercados y cuotas">
            <MarketTable data={analysis} nameA={sides[0].team.name} nameB={sides[1].team.name} />
            <OddsCalculator data={analysis} nameA={sides[0].team.name} nameB={sides[1].team.name} />
          </section>
          <section className={panel} aria-labelledby="h2h-title">
            <h2 id="h2h-title" className={heading}>Enfrentamientos directos</h2>
            {analysis.h2hRecord.sample ? (
              <>
                <p className="mt-2 text-sm">
                  <strong>{analysis.h2hRecord.sample} {analysis.h2hRecord.sample === 1 ? "partido" : "partidos"}</strong> en nuestro historial. Victorias de {m.home}: {analysis.h2hRecord.wins}. Empates: {analysis.h2hRecord.draws}. Victorias de {m.away}: {analysis.h2hRecord.losses}.
                </p>
                {analysis.h2h.length > 0 && <GameList games={analysis.h2h} name={m.home} />}
              </>
            ) : (
              <p className="mt-2 text-sm text-analytics-muted">No tenemos enfrentamientos anteriores confirmados en esta competición.</p>
            )}
          </section>
        </>
      )}

      {others.length > 0 && (
        <section className={panel} aria-labelledby="others-title">
          <h2 id="others-title" className={heading}>Otros partidos de {m.league.name}</h2>
          <MatchLinks matches={others} />
        </section>
      )}

      <section className="analytics-console relative mt-5 flex min-w-0 overflow-hidden flex-col gap-3 rounded-2xl border border-analytics-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <p className="font-display text-2xl leading-none tracking-wide sm:text-3xl">Más de {m.league.name}</p>
        <div className="flex flex-wrap gap-2">
          <a href={share} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-analytics-gold px-4 text-sm font-bold text-analytics-gold focus-visible:outline-2 focus-visible:outline-white">
            <Share2 className="size-4" aria-hidden="true" /> WhatsApp
          </a>
          <Link to="/analytics/$liga" params={league} className="inline-flex min-h-11 items-center gap-2 rounded-full bg-analytics-gold px-5 text-sm font-extrabold text-[#0E1217] focus-visible:outline-2 focus-visible:outline-white">
            Ranking y estadísticas <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>
      </section>
      {analysis && <p className="mt-4 text-xs text-analytics-muted">Fuente: {analysis.source} Calendario: API-Sports.</p>}
    </Frame>
  );
}

function MatchLinks({ matches }: { matches: MatchCenter["others"] }) {
  return (
    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
      {matches.map((u) => (
        <li key={u.id} className="min-w-0">
          <Link
            to="/analytics/partido/$slug"
            params={{ slug: matchSlug(u.home, u.away, u.id) }}
            className="block rounded-xl border border-analytics-line bg-analytics-panel-strong p-3 text-sm font-bold hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-analytics-signal"
          >
            {u.home} vs. {u.away}
            <span className="block text-xs font-normal text-analytics-muted">{kickoffTime(u.kickoff)}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
