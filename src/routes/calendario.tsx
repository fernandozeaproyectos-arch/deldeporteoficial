import { RadarPreview } from "@/components/radar/RadarPreview";
import { pageLinks, pageUrl } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { FootballFixtures, fixturesQuery } from "@/components/FootballFixtures";
import { Calendar } from "lucide-react";
import { LeagueSelector } from "@/components/LeagueSelector";
import { NextStep } from "@/components/NextStep";
import { leagueSearch } from "@/lib/football-leagues";

export const Route = createFileRoute("/calendario")({
  validateSearch: leagueSearch,
  loader: ({ context }) =>
    Promise.all([
      context.queryClient.ensureQueryData(fixturesQuery("board")).catch(() => null),
      context.queryClient.ensureQueryData(fixturesQuery("calendar")).catch(() => null),
    ]).then(() => null),
  head: () => {
    const url = "https://deldeporte.com/calendario";
    return {
      meta: [
        { title: tr("Calendario deportivo | DelDeporte.com") },
        { name: "description", content: tr("Próximos partidos, grandes premios y eventos deportivos.") },
        { property: "og:title", content: tr("Calendario — DelDeporte.com") },
        { property: "og:description", content: tr("Agenda completa del deporte internacional.") },
        { property: "og:url", content: pageUrl(url) },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
      links: pageLinks(url),
    };
  },
  notFoundComponent: () => <div className="p-10 text-center"><Link to="/">{tr("Volver")}</Link></div>,
  errorComponent: ({ error, reset }) => (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl">{tr("No pudimos cargar el calendario")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{(error as Error).message}</p>
        <button onClick={reset} className="mt-4 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{tr("Reintentar")}</button>
      </div>
    </div>
  ),
  component: CalendarPage,
});

function CalendarPage() {
  const { liga } = Route.useSearch();
  const navigate = Route.useNavigate();
  const leagueId = liga ?? null;
  const setLeagueId = (id: number | null) => navigate({ search: id ? { liga: id } : {}, replace: true, resetScroll: false });
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-5xl px-4 py-8">
        <div className="flex items-center gap-3 border-b-2 border-primary pb-3">
          <Calendar className="h-8 w-8 text-primary" />
          <h1 className="font-display text-4xl md:text-5xl">{tr("Calendario")}</h1>
        </div>
        <p className="mt-3 text-muted-foreground">{tr("Próximos partidos, en tu hora local.")}</p>
        <LeagueSelector selected={leagueId} onSelect={setLeagueId} />
        <div className="mt-6 rounded-xl border border-border bg-card p-3">
          <FootballFixtures mode="calendar" leagueId={leagueId} />
        </div>
        <NextStep current="calendario" liga={leagueId} />
      </div>
      <RadarPreview className="mx-auto mb-14 mt-12 max-w-[1400px] px-4" />
      <SiteFooter />
    </div>
  );
}
