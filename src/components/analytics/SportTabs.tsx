import { tr } from "@/lib/i18n/core";
import { Link } from "@tanstack/react-router";

type Sport = "futbol" | "nfl" | "nba" | "mlb";

type Item = {
  id: Sport;
  n: string;
  name: string;
  hint: string;
  to: "/analytics" | "/analytics/nfl" | "/analytics/nba" | "/analytics/mlb";
};

const ITEMS: Item[] = [
  { id: "futbol", n: "01", name: "Fútbol", hint: "Ligas y Champions", to: "/analytics" },
  { id: "nfl", n: "02", name: "NFL", hint: "Temporada y playoffs", to: "/analytics/nfl" },
  { id: "nba", n: "03", name: "NBA", hint: "Equipos y jugadores", to: "/analytics/nba" },
  { id: "mlb", n: "04", name: "MLB", hint: "Bateo y pitcheo", to: "/analytics/mlb" },
];

/**
 * Índice de secciones de Analytics, al estilo de las pestañas de un archivo de prensa:
 * la pestaña activa es más alta, toma el color del panel de datos y se funde con él,
 * de modo que el deporte elegido y su panel se leen como una sola pieza.
 * Sin degradados ni brillos: jerarquía por tamaño, peso y contraste.
 */
export function SportTabs({ current }: { current: Sport }) {
  return (
    <nav aria-label={tr("Deportes de Analytics")} className="relative z-[1] -mb-px">
      <ul className="grid grid-cols-4 items-end gap-1 sm:gap-1.5">
        {ITEMS.map((s) => {
          const active = s.id === current;
          return (
            <li key={s.id} className="min-w-0">
              <Link
                to={s.to}
                search={{}}
                aria-current={active ? "page" : undefined}
                className={`group relative block rounded-t-xl border px-2 transition-[padding,color,background-color] duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal sm:px-4 ${
                  active
                    ? "border-[#2C353F] border-b-[#0E1217] bg-[#0E1217] pb-3 pt-3.5 text-white sm:pb-4 sm:pt-5"
                    : "border-analytics-line border-b-transparent bg-analytics-panel-strong pb-2 pt-2 text-analytics-muted hover:pt-2.5 hover:text-analytics-ink sm:pb-2.5 sm:pt-3 sm:hover:pt-3.5"
                }`}
              >
                {active && <span aria-hidden="true" className="absolute inset-x-0 -top-px h-[3px] rounded-t-xl bg-analytics-signal" />}
                <span className="flex items-baseline gap-1.5 sm:gap-2.5">
                  <span
                    className={`hidden font-mono text-[11px] tabular-nums sm:inline ${active ? "text-[#4CCB6A]" : "text-analytics-muted/70"}`}
                    aria-hidden="true"
                  >
                    {s.n}
                  </span>
                  <span className={`truncate pt-0.5 font-display leading-[1.1] tracking-wide ${active ? "text-[21px] sm:text-[34px]" : "text-[18px] sm:text-[26px]"}`}>
                    {tr(s.name)}
                  </span>
                </span>
                <span
                  className={`mt-1 hidden truncate text-[11px] font-medium md:block ${active ? "text-[#B4BDC6]" : "text-analytics-muted/80"}`}
                >
                  {tr(s.hint)}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
