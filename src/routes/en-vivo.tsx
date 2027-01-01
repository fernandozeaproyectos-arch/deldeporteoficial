import { RadarPreview } from "@/components/radar/RadarPreview";
import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, queryOptions } from "@tanstack/react-query";
import { listLive } from "@/lib/articles.functions";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";
import { LiveScores } from "@/components/LiveScores";
import { LiveBoard, fixturesQuery } from "@/components/FootballFixtures";
import { NextStep } from "@/components/NextStep";

const liveQ = queryOptions({
  queryKey: ["live-articles"],
  queryFn: () => listLive(),
  refetchInterval: 20_000,
});

export const Route = createFileRoute("/en-vivo")({
  // Precarga en el servidor: el HTML inicial ya trae los partidos.
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(fixturesQuery("board")).catch(() => null),
      context.queryClient.ensureQueryData(fixturesQuery("live")).catch(() => null),
    ]).then(() => null),
  head: () => {
    const url = "https://deldeporte.com/en-vivo";
    return {
      meta: [
        { title: tr("En vivo — Marcadores y resultados de fútbol en directo | DelDeporte.com") },
        { name: "description", content: tr("Marcadores y resultados de fútbol en directo: sigue los partidos del día con marcador y estado actualizados.") },
        { property: "og:title", content: tr("En vivo — DelDeporte.com") },
        { property: "og:description", content: tr("Marcadores y resultados de fútbol en directo.") },
        { property: "og:url", content: pageUrl(url) },
      ],
      links: pageLinks(url),
    };
  },
  errorComponent: ({ error, reset }) => (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl">{tr("No pudimos cargar la cobertura en vivo")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{(error as Error).message}</p>
        <button onClick={reset} className="mt-4 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{tr("Reintentar")}</button>
      </div>
    </div>
  ),
  notFoundComponent: () => <div className="p-10 text-center"><Link to="/">{tr("Volver")}</Link></div>,
  component: LivePage,
});

function LivePage() {
  const { data } = useQuery(liveQ);
  const items = data?.articles ?? [];
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-7xl px-4 py-8">
        <div className="flex items-center gap-3 border-b-2 border-emerald-600 pb-3">
          <span className="inline-flex h-3 w-3 animate-pulse rounded-full bg-emerald-600" />
          <h1 className="font-display text-4xl md:text-5xl">{tr("En vivo")}</h1>
        </div>
        <p className="mt-3 text-muted-foreground">{tr("Marcadores y resultados de fútbol en directo.")}</p>

        <section className="mt-6">
          <LiveScores />
        </section>

        <section className="mt-10">
          <h2 className="font-display text-2xl border-b border-border pb-2">{tr("Coberturas en directo")}</h2>
          <div className="mt-3 rounded-xl border border-border bg-card p-3">
            <LiveBoard
              onlyLive
              note={tr("Marcador en directo")}
              emptyText="No hay partidos en directo en este momento."
            />
          </div>
          {items.length > 0 && (
            <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {items.map((a) => <ArticleCard key={a.id} article={a} size="md" />)}
            </div>
          )}
        </section>
        <NextStep current="en-vivo" />
      </div>
      <RadarPreview className="mx-auto mb-14 mt-12 max-w-[1400px] px-4" />
      <SiteFooter />
    </div>
  );
}