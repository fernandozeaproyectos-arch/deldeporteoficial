import { tr } from "@/lib/i18n/core";
import { Button } from "@/components/ui/button";
import { LEAGUE_ORDER, LEAGUE_NAMES, leagueLogo } from "@/lib/football-leagues";
import { cn } from "@/lib/utils";

export function LeagueSelector({ selected, onSelect }: { selected: number | null; onSelect: (id: number | null) => void }) {
  return (
    <div className="mt-6 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-6" role="group" aria-label={tr("Seleccionar liga")}>
      {LEAGUE_ORDER.map((id) => (
        <Button key={id} type="button" variant="outline" aria-label={LEAGUE_NAMES[id]} aria-pressed={selected === id}
          onClick={() => onSelect(selected === id ? null : id)}
          className={cn("h-auto min-h-24 flex-col whitespace-normal p-3 text-center text-xs font-semibold", selected === id ? "border-primary bg-primary/10" : "border-border bg-card hover:border-primary/60")}>
          <img src={leagueLogo(id)} alt="" className="h-10 w-10 object-contain" loading="lazy" />
          {LEAGUE_NAMES[id]}
        </Button>
      ))}
    </div>
  );
}