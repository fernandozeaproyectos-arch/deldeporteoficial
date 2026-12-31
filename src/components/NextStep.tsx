import { tr } from "@/lib/i18n/core";
import { Link } from "@tanstack/react-router";
import { ArrowRight, CalendarDays, ChartNoAxesCombined, ListChecks, Radio, Trophy } from "lucide-react";

type Step = "en-vivo" | "resultados" | "posiciones" | "calendario";
type To = "/en-vivo" | "/resultados" | "/posiciones" | "/calendario" | "/analytics";

const STEPS: { id: Step; to: To; label: string; Icon: typeof Radio }[] = [
  { id: "en-vivo", to: "/en-vivo", label: "En vivo", Icon: Radio },
  { id: "resultados", to: "/resultados", label: "Resultados", Icon: ListChecks },
  { id: "posiciones", to: "/posiciones", label: "Posiciones", Icon: Trophy },
  { id: "calendario", to: "/calendario", label: "Calendario", Icon: CalendarDays },
];

/** Lo que se le ofrece a quien termina de ver cada página: el paso natural siguiente. */
const NEXT: Record<Step, { to: To; title: string; text: string; Icon: typeof Radio }> = {
  "en-vivo": { to: "/resultados", title: "Mira los resultados", text: "Los marcadores finales de la jornada, liga por liga.", Icon: ListChecks },
  resultados: { to: "/posiciones", title: "¿Cómo queda la tabla?", text: "Consulta las posiciones después de estos resultados.", Icon: Trophy },
  posiciones: { to: "/calendario", title: "Lo que sigue en el calendario", text: "Los próximos partidos, en tu hora local.", Icon: CalendarDays },
  calendario: { to: "/analytics", title: "Anticípate con Analytics", text: "Rachas, radar y comparador para los próximos partidos.", Icon: ChartNoAxesCombined },
};

/** Pages that understand ?liga=: the reader's league travels with them. */
const KEEPS_LEAGUE = new Set<To>(["/resultados", "/posiciones", "/calendario"]);

export function NextStep({ current, liga }: { current: Step; liga?: number | null }) {
  const keep = (to: To) => (liga && KEEPS_LEAGUE.has(to) ? { liga } : {});
  const next = NEXT[current];
  const index = STEPS.findIndex((s) => s.id === current);
  return (
    <nav aria-label={tr("Sigue explorando")} className="mt-10">
      <ol className="mb-3 flex items-center gap-1 overflow-x-auto whitespace-nowrap pb-1 text-xs font-semibold text-muted-foreground">
        {STEPS.map((s, i) => (
          <li key={s.id} className="flex items-center gap-1">
            {i > 0 && <span aria-hidden="true" className={`h-px w-3 shrink-0 sm:w-6 ${i <= index ? "bg-primary" : "bg-border"}`} />}
            <Link
              to={s.to}
              search={keep(s.to) as never}
              aria-current={s.id === current ? "page" : undefined}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 transition-colors ${
                s.id === current ? "bg-primary text-primary-foreground" : i < index ? "text-primary-text hover:bg-secondary" : "hover:bg-secondary hover:text-foreground"
              }`}
            >
              <s.Icon className="size-3.5" aria-hidden="true" />
              {tr(s.label)}
            </Link>
          </li>
        ))}
      </ol>
      <Link
        to={next.to}
        search={keep(next.to) as never}
        className="group flex items-center gap-4 rounded-2xl border border-border bg-card p-4 transition-colors hover:border-primary sm:p-5"
      >
        <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary-text">
          <next.Icon className="size-6" aria-hidden="true" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{tr("Sigue con")}</span>
          <span className="mt-0.5 block font-display text-2xl leading-tight tracking-wide sm:text-3xl">{tr(next.title)}</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">{tr(next.text)}</span>
        </span>
        <span className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground transition-transform group-hover:translate-x-1">
          <ArrowRight className="size-5" aria-hidden="true" />
        </span>
      </Link>
    </nav>
  );
}
