import { tr } from "@/lib/i18n/core";
import { Link } from "@tanstack/react-router";

type Sport = "futbol" | "nfl" | "nba" | "mlb";

const ITEMS: { id: Sport; name: string; to: "/analytics" | "/analytics/nfl" | "/analytics/nba" | "/analytics/mlb"; icon: string }[] = [
  { id: "futbol", name: "Fútbol", to: "/analytics", icon: "⚽" },
  { id: "nfl", name: "NFL", to: "/analytics/nfl", icon: "🏈" },
  { id: "nba", name: "NBA", to: "/analytics/nba", icon: "🏀" },
  { id: "mlb", name: "MLB", to: "/analytics/mlb", icon: "⚾" },
];

/** Submenú de Analytics: un deporte por pestaña, siempre a la vista arriba de cada página. */
export function SportTabs({ current }: { current: Sport }) {
  return (
    <nav aria-label={tr("Deportes de Analytics")} className="mb-3 -mx-3 overflow-x-auto px-3 sm:mx-0 sm:px-0">
      <ul className="flex min-w-max gap-1.5 rounded-2xl border border-analytics-line bg-analytics-panel p-1.5 sm:min-w-0">
        {ITEMS.map((s) => {
          const active = s.id === current;
          return (
            <li key={s.id} className="flex-1">
              <Link
                to={s.to}
                search={{}}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-extrabold tracking-tight transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-signal ${active ? "bg-analytics-signal text-analytics-signal-ink shadow-sm" : "text-analytics-ink hover:bg-analytics-panel-strong"}`}
              >
                <span aria-hidden="true" className="text-base leading-none">{s.icon}</span>
                {tr(s.name)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
