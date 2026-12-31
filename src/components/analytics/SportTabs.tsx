import { tr } from "@/lib/i18n/core";
import { Link } from "@tanstack/react-router";

type Sport = "futbol" | "nfl" | "nba" | "mlb";

type Item = {
  id: Sport;
  name: string;
  hint: string;
  to: "/analytics" | "/analytics/nfl" | "/analytics/nba" | "/analytics/mlb";
};

const ITEMS: Item[] = [
  { id: "futbol", name: "Fútbol", hint: "Ligas y Champions", to: "/analytics" },
  { id: "nfl", name: "NFL", hint: "Temporada y playoffs", to: "/analytics/nfl" },
  { id: "nba", name: "NBA", hint: "Equipos y jugadores", to: "/analytics/nba" },
  { id: "mlb", name: "MLB", hint: "Bateo y pitcheo", to: "/analytics/mlb" },
];

/** Iconos de línea propios (sin emojis): mismo trazo para los cuatro deportes. */
function SportIcon({ id }: { id: Sport }) {
  const common = {
    width: 22,
    height: 22,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true,
  };
  if (id === "futbol")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7.2l3.6 2.6-1.4 4.2H9.8L8.4 9.8z" fill="currentColor" fillOpacity=".18" />
        <path d="M12 3v4.2M15.6 9.8l4.6-1.6M14.2 14l2.8 3.9M9.8 14L7 17.9M8.4 9.8L3.8 8.2" />
      </svg>
    );
  if (id === "nfl")
    return (
      <svg {...common}>
        <path d="M4.5 19.5c-1.6-4.8.3-10.3 4.6-13.1 3-2 6.9-2.5 10.4-1.4 1.1 3.5.6 7.4-1.4 10.4-2.8 4.3-8.3 6.2-13.6 4.1z" />
        <path d="M8.5 15.5l7-7M10 10.5l1.2 1.2M11.8 8.7l1.2 1.2M12.6 12.1l1.2 1.2" />
      </svg>
    );
  if (id === "nba")
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3v18M5.6 5.6c3.2 3.1 3.2 9.7 0 12.8M18.4 5.6c-3.2 3.1-3.2 9.7 0 12.8" />
      </svg>
    );
  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="9" />
      <path d="M6.2 5.2c2.4 3.9 2.4 9.7 0 13.6M17.8 5.2c-2.4 3.9-2.4 9.7 0 13.6" />
      <path d="M7.6 8.2l1.5-.5M8.2 11.2l1.6-.1M8.1 14.2l1.6.3M16.4 8.2l-1.5-.5M15.8 11.2l-1.6-.1M15.9 14.2l-1.6.3" />
    </svg>
  );
}

/**
 * Submenú de Analytics: un deporte por pestaña, siempre a la vista arriba de cada página.
 * Franja de marcador en azul DelDeporte (igual en modo claro y oscuro), con la pestaña
 * activa iluminada en verde y una barra de acento inferior.
 */
export function SportTabs({ current }: { current: Sport }) {
  return (
    <nav aria-label={tr("Deportes de Analytics")} className="mb-4">
      <ul
        className="relative grid grid-cols-2 gap-1 overflow-hidden rounded-2xl p-1.5 sm:grid-cols-4 shadow-[0_18px_40px_-24px_rgba(2,43,99,.9)] ring-1 ring-white/10"
        style={{
          background:
            "radial-gradient(120% 160% at 0% 0%, rgba(47,209,90,.16), transparent 45%), linear-gradient(135deg, #011a3d 0%, #022B63 55%, #04306e 100%)",
        }}
      >
        {ITEMS.map((s) => {
          const active = s.id === current;
          return (
            <li key={s.id} className="min-w-0">
              <Link
                to={s.to}
                search={{}}
                aria-current={active ? "page" : undefined}
                className={`group relative flex min-h-14 items-center gap-2.5 sm:gap-3 overflow-hidden rounded-xl px-3.5 py-2 transition-all duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2FD15A] ${
                  active
                    ? "bg-gradient-to-br from-[#0aa83a] to-[#077a26] text-white shadow-[0_8px_24px_-8px_rgba(47,209,90,.75)] ring-1 ring-white/25"
                    : "text-white/75 hover:bg-white/[.07] hover:text-white"
                }`}
              >
                <span
                  className={`grid h-8 w-8 shrink-0 sm:h-9 sm:w-9 place-items-center rounded-full transition-transform duration-300 group-hover:scale-110 ${
                    active ? "bg-white/20 text-white" : "bg-white/[.06] text-[#7fe39a] ring-1 ring-white/10"
                  }`}
                >
                  <SportIcon id={s.id} />
                </span>
                <span className="min-w-0 text-left leading-none">
                  <span className="block font-display text-[20px] tracking-wide sm:text-[22px]">{tr(s.name)}</span>
                  <span className={`mt-1 hidden truncate text-[10px] sm:block font-semibold uppercase tracking-[.14em] ${active ? "text-white/85" : "text-white/45 group-hover:text-white/70"}`}>
                    {tr(s.hint)}
                  </span>
                </span>
                {active && (
                  <span aria-hidden="true" className="absolute inset-x-4 bottom-0 h-[3px] rounded-t-full bg-[#FFC94D]" />
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
