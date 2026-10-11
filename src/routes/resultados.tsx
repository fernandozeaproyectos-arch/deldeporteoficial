import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { FootballFixtures, LiveBoard, fixturesQuery, useBoard } from "@/components/FootballFixtures";
import { isLive } from "@/lib/football";
import { useState } from "react";
import { LeagueSelector } from "@/components/LeagueSelector";
import { filterByLeague } from "@/lib/football-leagues";

export const Route = createFileRoute("/resultados")({
  // Precarga en el servidor: el HTML inicial ya trae los resultados.
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(fixturesQuery("board")).catch(() => null),
      context.queryClient.ensureQueryData(fixturesQuery("results")).catch(() => null),
    ]).then(() => null),
  head: () => {
    const url = "https://deldeporte.com/resultados";
    return {
      meta: [
        { title: "Resultados deportivos en vivo | DelDeporte.com" },
        { name: "description", content: "Resultados de fútbol, F1, NBA, NFL, tenis y MotoGP actualizados al minuto." },
        { property: "og:title", content: "Resultados — DelDeporte.com" },
        { property: "og:description", content: "Marcadores actualizados al instante." },
        { property: "og:url", content: url },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  errorComponent: ({ error, reset }) => (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl">No pudimos cargar los resultados</h1>
        <p className="mt-2 text-sm text-muted-foreground">{(error as Error).message}</p>
        <button onClick={reset} className="mt-4 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Reintentar</button>
      </div>
    </div>
  ),
  notFoundComponent: () => <div className="p-10 text-center"><Link to="/">Volver</Link></div>,
  component: ResultsPage,
});

function ResultsPage() {
  const [leagueId, setLeagueId] = useState<number | null>(null);
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="font-display text-4xl md:text-5xl border-b-2 border-primary pb-3">Resultados</h1>
        <p className="mt-3 text-muted-foreground">Partidos finalizados, con fecha y hora en tu zona horaria.</p>
        <LeagueSelector selected={leagueId} onSelect={setLeagueId} />

        <LiveNowSection leagueId={leagueId} />

        <section className="mt-8">
          <h2 className="font-display text-2xl border-b border-border pb-2">Resultados recientes</h2>
          <div className="mt-3 rounded-xl border border-border bg-card p-3">
            <FootballFixtures mode="results" leagueId={leagueId} />
          </div>
        </section>
      </div>
      <SiteFooter />
    </div>
  );
}

/** Bloque "En vivo ahora": se oculta por completo si no hay partidos activos. */
function LiveNowSection({ leagueId }: { leagueId: number | null }) {
  const board = useBoard();
  const fixtures = filterByLeague(board.fixtures, leagueId);
  const unconfirmed = filterByLeague(board.unconfirmed, leagueId);
  const live = fixtures.filter(isLive);
  if (live.length === 0 && unconfirmed.length === 0) return null;
  return (
    <>
      {live.length > 0 && (
        <section className="mt-6">
          <h2 className="font-display text-2xl border-b border-border pb-2">En vivo ahora</h2>
          <div className="mt-3 rounded-xl border border-border bg-card p-3">
            <LiveBoard onlyLive leagueId={leagueId} note="Marcador en directo · resultado parcial" />
          </div>
        </section>
      )}
      {unconfirmed.length > 0 && (
        <section className="mt-6">
          <h2 className="font-display text-2xl border-b border-border pb-2">
            Datos pendientes de confirmación
          </h2>
          <ul className="mt-3 divide-y divide-border rounded-xl border border-border bg-card p-3">
            {unconfirmed.map((f) => (
              <li key={f.fixture_id} className="px-2 py-3 text-sm">
                <span className="font-medium">
                  {f.home_team_name} vs {f.away_team_name}
                </span>
                <span className="ml-2 text-muted-foreground">
                  {f.league_name} · último marcador {f.home_score ?? 0}-{f.away_score ?? 0}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
