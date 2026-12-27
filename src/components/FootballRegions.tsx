import { tr } from "@/lib/i18n/core";
import { Link } from "@tanstack/react-router";
import { FOOTBALL_REGIONS } from "@/lib/football-region";

const GROUPS = [
  ["competicion", "Competiciones"],
  ["pais", "Países"],
] as const;

/** Country and competition filters of the football section, shared by the menu and the page. */
export function FootballRegions({ active, onNavigate, inline = false }: { active?: string; onNavigate?: () => void; /** One sliding row per group on phones. */ inline?: boolean }) {
  const chip = (on: boolean) =>
    `inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${on ? "border-primary bg-primary text-primary-foreground" : "border-border bg-background text-foreground hover:border-primary hover:text-primary"}`;
  return (
    <div className="space-y-3">
      {GROUPS.map(([group, label]) => (
        <div key={group}>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground">{label}</p>
          <ul className={inline ? "-mx-4 flex gap-1.5 overflow-x-auto px-4 py-1 [scrollbar-width:none] [&>li]:shrink-0 sm:mx-0 sm:flex-wrap sm:px-0" : "flex flex-wrap gap-1.5"}>
            {group === "competicion" && (
              <li>
                <Link to="/categoria/$slug" params={{ slug: "futbol" }} search={{}} onClick={onNavigate} activeProps={{}} className={chip(active === "")} aria-current={active === "" ? "page" : undefined}>{tr("Todo el fútbol")}</Link>
              </li>
            )}
            {FOOTBALL_REGIONS.filter((r) => r.group === group).map((r) => (
              <li key={r.slug}>
                <Link to="/categoria/$slug" params={{ slug: "futbol" }} search={{ etiqueta: r.slug }} onClick={onNavigate} activeProps={{}} className={chip(active === r.slug)} aria-current={active === r.slug ? "page" : undefined}>
                  {r.image && <img src={r.image} alt="" width={16} height={16} loading="lazy" className="size-4 object-contain" />}
                  {r.name === "Amistoso" ? tr("Amistosos") : tr(r.name)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
