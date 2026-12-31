// Contador pequeño de la promesa de Kelbys que lleva a su página (portada, ficha y notas de Kelbys).
import { useQuery } from "@tanstack/react-query";
import { Scissors, Radio } from "lucide-react";
import { getPromesa } from "@/lib/promesa.functions";
import { PROMESA_PATH } from "@/lib/promesa";
import { tr } from "@/lib/i18n/core";

export function PromesaBadge({ className = "" }: { className?: string }) {
  const { data } = useQuery({
    queryKey: ["promesa"],
    queryFn: () => getPromesa(),
    staleTime: 60_000,
    refetchInterval: 120_000,
  });
  if (!data) return null;
  const pct = Math.min(100, (data.count / data.goal) * 100);
  const live = data.match.state === "live" && !data.done;
  const today = data.match.state === "today" && !data.done;
  return (
    <a
      href={PROMESA_PATH}
      className={`group flex items-center gap-4 rounded-xl bg-[#022B63] p-4 text-white shadow transition hover:brightness-110 ${className}`}
    >
      <Scissors className="h-8 w-8 shrink-0 text-[#E0A526]" />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-black uppercase tracking-widest text-[#E0A526]">
          {tr("La promesa de Kelbys")}
          {live && (
            <span className="ml-2 inline-flex items-center gap-1 rounded bg-red-600 px-1.5 py-0.5 text-white">
              <Radio className="h-3 w-3" /> {tr("Cristiano juega ahora")}
            </span>
          )}
          {today && <span className="ml-2 rounded bg-white/15 px-1.5 py-0.5 text-white">{tr("Cristiano juega hoy")}</span>}
        </p>
        <p className="truncate text-sm font-bold">
          {data.done
            ? tr("¡Cristiano llegó a {0} goles! Kelbys se corta el pelo").replace("{0}", data.goal.toLocaleString())
            : tr("Faltan {0} goles de Cristiano para que Kelbys se corte el pelo").replace("{0}", String(data.left))}
        </p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full bg-[#16b34a]" style={{ width: pct + "%" }} />
        </div>
      </div>
      <div className="text-right">
        <span className="block font-display text-3xl tabular-nums leading-none">{data.count.toLocaleString()}</span>
        <span className="text-xs text-white/70">/ {data.goal.toLocaleString()}</span>
      </div>
    </a>
  );
}
