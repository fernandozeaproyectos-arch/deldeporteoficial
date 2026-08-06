import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { Calendar } from "lucide-react";

// Static placeholder calendar — replace with API once events are wired up.
const UPCOMING = [
  { date: "2026-08-08", competition: "LaLiga", match: "Real Madrid vs. Sevilla", venue: "Santiago Bernabéu" },
  { date: "2026-08-09", competition: "Premier League", match: "Arsenal vs. Manchester City", venue: "Emirates Stadium" },
  { date: "2026-08-09", competition: "Fórmula 1", match: "Gran Premio de Hungría", venue: "Hungaroring" },
  { date: "2026-08-10", competition: "Liga MX", match: "América vs. Chivas", venue: "Estadio Azteca" },
];

export const Route = createFileRoute("/calendario")({
  head: () => {
    const url = "https://deldeporte.com/calendario";
    return {
      meta: [
        { title: "Calendario deportivo | DelDeporte.com" },
        { name: "description", content: "Próximos partidos, grandes premios y eventos deportivos." },
        { property: "og:title", content: "Calendario — DelDeporte.com" },
        { property: "og:description", content: "Agenda completa del deporte internacional." },
        { property: "og:url", content: url },
      ],
      links: [{ rel: "canonical", href: url }],
    };
  },
  notFoundComponent: () => <div className="p-10 text-center"><Link to="/">Volver</Link></div>,
  errorComponent: ({ error, reset }) => (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl">No pudimos cargar el calendario</h1>
        <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>
        <button onClick={reset} className="mt-4 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">Reintentar</button>
      </div>
    </div>
  ),
  component: CalendarPage,
});

function CalendarPage() {
  return (
    <div className="min-h-screen">
      <SiteHeader />
      <div className="mx-auto max-w-5xl px-4 py-8">
        <div className="flex items-center gap-3 border-b-2 border-primary pb-3">
          <Calendar className="h-8 w-8 text-primary" />
          <h1 className="font-display text-4xl md:text-5xl">Calendario</h1>
        </div>
        <p className="mt-3 text-muted-foreground">Próximos partidos y eventos.</p>
        <ul className="mt-8 divide-y divide-border">
          {UPCOMING.map((e, i) => (
            <li key={i} className="py-4 flex flex-wrap items-center gap-4">
              <time className="w-28 font-mono text-sm font-bold text-primary">{new Date(e.date).toLocaleDateString("es-ES", { day: "2-digit", month: "short" })}</time>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold uppercase tracking-widest text-muted-foreground">{e.competition}</div>
                <div className="font-display text-lg">{e.match}</div>
                <div className="text-sm text-muted-foreground">{e.venue}</div>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <SiteFooter />
    </div>
  );
}