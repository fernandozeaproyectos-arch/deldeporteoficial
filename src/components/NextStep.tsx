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

/** Lo que se le ofrece a quien termina de ver cada página: el paso natural siguiente, como pregunta. */
const NEXT: Record<Step, { to: To; title: string; text: string; cta: string; Icon: typeof Radio }> = {
  "en-vivo": { to: "/resultados", title: "¿Cómo terminaron los partidos?", text: "Los marcadores finales de la jornada, liga por liga.", cta: "Ver resultados", Icon: ListChecks },
  resultados: { to: "/posiciones", title: "¿Cómo queda la tabla?", text: "Consulta las posiciones después de estos resultados.", cta: "Ver posiciones", Icon: Trophy },
  posiciones: { to: "/calendario", title: "¿Qué partidos vienen?", text: "Los próximos partidos, en tu hora local.", cta: "Ver calendario", Icon: CalendarDays },
  calendario: { to: "/analytics", title: "¿Quién llega mejor?", text: "Rachas, radar y comparador para los próximos partidos.", cta: "Abrir Analytics", Icon: ChartNoAxesCombined },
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
        className="group relative isolate flex min-h-44 items-center overflow-hidden rounded-3xl border border-[#2C353F] bg-[#0E1217] p-6 text-white shadow-elegant sm:min-h-52 sm:p-10"
      >
        <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 opacity-40 [background-image:linear-gradient(#2C353F_1px,transparent_1px),linear-gradient(90deg,#2C353F_1px,transparent_1px)] [background-size:32px_32px] [mask-image:linear-gradient(90deg,#000,transparent_75%)]" />
        {/* Glow and a giant outline of the next step's icon: the card reads as a doorway, not a link. */}
        <span aria-hidden="true" className="pointer-events-none absolute -left-24 -top-24 -z-10 size-72 rounded-full bg-[#098926]/35 blur-3xl transition-opacity group-hover:opacity-80" />
        <span aria-hidden="true" className="pointer-events-none absolute -bottom-28 right-10 -z-10 size-64 rounded-full bg-[#DE9300]/15 blur-3xl" />
        <next.Icon aria-hidden="true" strokeWidth={1} className="pointer-events-none absolute -right-6 top-1/2 -z-10 size-56 -translate-y-1/2 text-white/[0.07] transition-transform duration-500 group-hover:scale-110 group-hover:-rotate-6 motion-reduce:transition-none sm:size-72" />
        <span className="relative min-w-0 max-w-2xl">
          <span className="block font-display text-4xl leading-[0.95] tracking-wide sm:text-6xl">{tr(next.title)}</span>
          <span className="mt-3 block text-sm text-white/75 sm:text-base">{tr(next.text)}</span>
          <span className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#098926] px-5 text-sm font-bold text-white shadow-lg shadow-[#098926]/30 transition-colors group-hover:bg-[#0aa52e]">
            {tr(next.cta)}
            <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </span>
        </span>
      </Link>
    </nav>
  );
}
