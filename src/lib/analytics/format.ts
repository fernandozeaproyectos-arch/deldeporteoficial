import { locale, tr } from "@/lib/i18n/core";
export const fmt = (n: number | null, digits = 1) =>
  n === null ? "—" : new Intl.NumberFormat(locale(), { maximumFractionDigits: digits }).format(n);
export const day = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat(locale(), {
        day: "numeric",
        month: "short",
        year: "numeric",
        timeZone: "America/Mexico_City",
      }).format(new Date(value))
    : "—";
/** The day of a match, or what is known of it when the source does not confirm the day. */
export const when = (g: { date: string; when?: number | string }) => {
  if (g.when === undefined) return day(g.date);
  if (typeof g.when === "number") return tr("Jornada {0}", [g.when]);
  const [from, to] = g.when.split("/").map((m) => new Date(m + "-15T12:00:00Z"));
  const part = (d: Date, year = false) => new Intl.DateTimeFormat(locale(), { month: "short", ...(year && { year: "numeric" }), timeZone: "UTC" }).format(d);
  return `${part(from)}–${part(to, true)}`;
};
/** Sequential brand-green scale for heat maps; 0–100 intensity. */
export const heat = (value: number) => ({
  background: `color-mix(in srgb, #098926 ${value > 90 ? 100 : Math.round(4 + value * 0.9)}%, #FFFFFF)`,
  color: value > 90 ? "#FFFFFF" : "#0E1217",
});

/** Simulations never prove an event impossible or certain, so the ends of the scale stay open. */
export const chance = (value: number) =>
  value < 0.1 ? "<0.1%" : value > 99.9 ? ">99.9%" : `${fmt(value)}%`;
/** Kick-off in central Mexico time. */
export const kickoffTime = (value: string) =>
  new Intl.DateTimeFormat(locale(), {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "America/Mexico_City",
  }).format(new Date(value));
