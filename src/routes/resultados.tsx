import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { FootballFixtures, LiveBoard, fixturesQuery, useBoard } from "@/components/FootballFixtures";
import { isLive } from "@/lib/football";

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
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  errorComponent: ({ error, reset }) => (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl">No pudimos cargar los resultados</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>
        <button onClick={reset} className="mt-4 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Reintentar</button>
      </div>
    </div>
  ),
  notFoundComponent: () => <div className="p-10 text-center"><Link to="/">Volver</Link></div>,
  component: ResultsPage,
});

function ResultsPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-4 py-8">
        <h1 className="font-display text-4xl md:text-5xl border-b-2 border-primary pb-3">Resultados</h1>
        <p className="mt-3 text-muted-foreground">Partidos finalizados, con fecha y hora en tu zona horaria.</p>

        <LiveNowSection />

        <section className="mt-8">
          <h2 className="font-display text-2xl border-b border-border pb-2">Resultados recientes</h2>
          <div className="mt-3 rounded-xl border border-border bg-card p-3">
            <FootballFixtures mode="results" />
          </div>
        </section>
      </div>
      <SiteFooter />
    </div>
  );
}

/** Bloque "En vivo ahora": se oculta por completo si no hay partidos activos. */
function LiveNowSection() {
  const { fixtures } = useBoard();
  if (fixtures.filter(isLive).length === 0) return null;
  return (
    <section className="mt-6">
      <h2 className="font-display text-2xl border-b border-border pb-2">En vivo ahora</h2>
      <div className="mt-3 rounded-xl border border-border bg-card p-3">
        <LiveBoard onlyLive note="Marcador en directo · resultado parcial" />
      </div>
    </section>
  );
}
