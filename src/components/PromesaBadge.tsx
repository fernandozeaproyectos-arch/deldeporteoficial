// Banner de la promesa de Kelbys que lleva a su página (portada, ficha y notas de Kelbys):
// Kelbys frente a Cristiano, los goles que faltan y la barra hacia el 1.000.
import { useQuery } from "@tanstack/react-query";
import { Scissors, Radio, ChevronRight } from "lucide-react";
import { getPromesa } from "@/lib/promesa.functions";
import { PROMESA_PATH } from "@/lib/promesa";
import { tr } from "@/lib/i18n/core";

const num = (v: number) => v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

function Face({ src, name, ring, pos, children }: { src: string | null; name: string; ring: string; pos?: string; children?: React.ReactNode }) {
  return (
    <div className="relative flex shrink-0 flex-col items-center">
      <div className="relative">
      <div className={`relative size-14 overflow-hidden rounded-full border-[3px] ${ring} bg-[#01142f] shadow-lg transition-transform duration-300 group-hover:scale-105 sm:size-20 lg:size-24`}>
        {src ? (
          <img src={src} alt={name} loading="lazy" decoding="async" referrerPolicy="no-referrer" className="size-full object-cover" style={{ objectPosition: pos ?? "50% 20%" }} />
        ) : (
          <span className="flex size-full items-center justify-center font-display text-xl">{name.slice(0, 2)}</span>
        )}
      </div>
      {children}
      </div>
      <span className="mt-1 text-[10px] font-black uppercase tracking-wider text-white/85 sm:text-xs">{name}</span>
    </div>
  );
}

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
  const faces = data.faces;
  return (
    <a
      href={PROMESA_PATH}
      className={`group relative block overflow-hidden rounded-2xl bg-gradient-to-r from-[#011a3d] via-[#022B63] to-[#011a3d] p-3 text-white shadow-lg ring-1 ring-[#E0A526]/30 transition hover:ring-[#E0A526] sm:p-4 ${className}`}
    >
      <style>{`@keyframes pb-shine{from{transform:translateX(-100%)}to{transform:translateX(300%)}}@keyframes pb-snip{0%,100%{transform:rotate(0)}50%{transform:rotate(-18deg)}}
        .pb-shine{animation:pb-shine 2.8s ease-in-out infinite}.pb-snip{animation:pb-snip 1.6s ease-in-out infinite}
        @media (prefers-reduced-motion:reduce){.pb-shine,.pb-snip{animation:none}}`}</style>
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_left,rgba(224,165,38,.22),transparent_55%),radial-gradient(ellipse_at_right,rgba(22,179,74,.22),transparent_55%)]" />
      <div className="relative flex items-center gap-3 sm:gap-5">
        <Face src={faces?.kelbys ?? null} name="Kelbys" ring="border-[#E0A526]" pos={faces?.kelbysPos}>
          <span className="pb-snip absolute -bottom-1 -right-1 flex size-6 items-center justify-center rounded-full bg-[#E0A526] text-[#022B63] shadow sm:size-7">
            <Scissors className="size-3.5 sm:size-4" />
          </span>
        </Face>

        <div className="min-w-0 flex-1 text-center">
          <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[10px] font-black uppercase tracking-[0.2em] text-[#E0A526] sm:text-[11px]">
            {tr("La promesa de Kelbys")}
            {live && (
              <span className="inline-flex items-center gap-1 rounded bg-red-600 px-1.5 py-0.5 tracking-normal text-white">
                <Radio className="h-3 w-3 animate-pulse" /> {tr("Cristiano juega ahora")}
              </span>
            )}
            {today && <span className="rounded bg-white/15 px-1.5 py-0.5 tracking-normal text-white">{tr("Cristiano juega hoy")}</span>}
          </p>
          {data.done ? (
            <p className="mt-1 font-display text-2xl leading-none sm:text-4xl">{tr("¡Cristiano llegó a {0} goles! Kelbys se corta el pelo").replace("{0}", num(data.goal))}</p>
          ) : (
            <>
              <p className="mt-0.5 font-display leading-none">
                <span className="text-sm text-white/80 sm:text-lg">{tr("Faltan")} </span>
                <span className="bg-gradient-to-b from-[#ffe08a] to-[#E0A526] bg-clip-text text-4xl text-transparent drop-shadow sm:text-6xl">{data.left}</span>
                <span className="text-sm text-white/80 sm:text-lg"> {data.left === 1 ? tr("gol") : tr("goles")}</span>
              </p>
              <p className="hidden text-xs text-white/75 sm:block">{tr("para que Kelbys se corte el pelo")}</p>
            </>
          )}
          <div className="relative mx-auto mt-2 h-2.5 max-w-xl overflow-hidden rounded-full bg-white/15">
            <div className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#16b34a] to-[#4ade80]" style={{ width: pct + "%" }}>
              <span className="pb-shine absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 to-transparent" />
            </div>
          </div>
          <p className="mt-1 flex items-center justify-center gap-1 text-[11px] text-white/70 sm:text-xs">
            <b className="font-display text-base tabular-nums text-white sm:text-lg">{num(data.count)}</b> / {num(data.goal)}
            <span className="ml-2 hidden items-center font-bold sm:inline-flex text-[#E0A526] group-hover:underline">
              {tr("Ver la promesa")} <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </p>
        </div>

        <Face src={faces?.cr7 ?? null} name="Cristiano" ring="border-[#16b34a]" pos="50% 15%" />
      </div>
    </a>
  );
}
