// Banner de la promesa de Kelbys que lleva a su página (portada, ficha y notas de Kelbys):
// Cristiano y sus goles a la izquierda, los que faltan y Kelbys a la derecha, y la barra hacia el 1.000.
import { useQuery } from "@tanstack/react-query";
import { Scissors, Radio, ChevronRight } from "lucide-react";
import { getPromesa } from "@/lib/promesa.functions";
import { PROMESA_PATH } from "@/lib/promesa";
import { tr } from "@/lib/i18n/core";

const num = (v: number) => v.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");

function Face({ src, name, ring, pos, small, children }: { src: string | null; name: string; ring: string; pos?: string; small?: boolean; children?: React.ReactNode }) {
  return (
    <div className="relative flex shrink-0 flex-col items-center">
      <div className="relative">
      <div className={`relative size-14 overflow-hidden rounded-full border-[3px] ${ring} bg-[#01142f] shadow-lg transition-transform duration-300 group-hover:scale-105 ${small ? "sm:size-16" : "sm:size-20 lg:size-24"}`}>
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
      className={`group relative block overflow-hidden rounded-2xl bg-gradient-to-l from-[#011a3d] to-[#022B63] p-3 text-white shadow-lg ring-1 ring-[#E0A526]/30 transition hover:ring-[#E0A526] sm:p-4 ${className}`}
    >
      <style>{`@keyframes pb-shine{from{transform:translateX(-100%)}to{transform:translateX(300%)}}@keyframes pb-zoom{from{transform:scale(1)}to{transform:scale(1.08)}}@keyframes pb-snip{0%,100%{transform:rotate(0)}50%{transform:rotate(-18deg)}}
        .pb-shine{animation:pb-shine 2.8s ease-in-out infinite}.pb-snip{animation:pb-snip 1.6s ease-in-out infinite}.pb-zoom{animation:pb-zoom 14s ease-in-out infinite alternate;transform-origin:50% 20%}
        @media (prefers-reduced-motion:reduce){.pb-shine,.pb-snip,.pb-zoom{animation:none}}`}</style>
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_right,rgba(224,165,38,.22),transparent_55%)]" />
      {faces?.cr7 && (
        <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 w-[42%] sm:w-[38%]" style={{ maskImage: "linear-gradient(to left, transparent, #000 45%)", WebkitMaskImage: "linear-gradient(to left, transparent, #000 45%)" }}>
          <img src={faces.cr7} alt="" loading="lazy" decoding="async" className="pb-zoom size-full object-cover" style={{ objectPosition: "50% 18%" }} />
          <div className="absolute inset-0 bg-gradient-to-t from-[#011a3d]/80 via-transparent to-transparent" />
          <span className="absolute bottom-2 left-3 hidden max-w-[80%] text-left font-display text-[10px] uppercase sm:block leading-tight tracking-wider text-white/90 drop-shadow sm:text-lg lg:text-xl">
            Cristiano Ronaldo
            <span className="block text-[#E0A526]">{tr("rumbo a los {0} goles").replace("{0}", num(data.goal))}</span>
          </span>
        </div>
      )}
      <div className="relative flex items-center gap-3 sm:gap-5">
        {/* Hueco para la foto de Cristiano, que ocupa el lado izquierdo */}
        <div aria-hidden className="w-[26%] shrink-0 sm:w-[30%]" />

        <div className="min-w-0 flex-1 text-center">
          <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1 text-[11px] font-black uppercase tracking-[0.16em] text-[#E0A526] sm:text-xs">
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
            <div className="mt-1 flex items-stretch justify-center gap-3 sm:gap-8">
              <div className="flex flex-col items-center">
                <span className="font-display text-4xl leading-[0.85] tabular-nums text-white drop-shadow-[0_2px_12px_rgba(22,179,74,.55)] sm:text-7xl lg:text-8xl">{num(data.count)}</span>
                <span className="mt-1 text-[11px] font-bold uppercase leading-tight tracking-wide text-white/85 sm:text-xs sm:tracking-widest">{tr("goles de {0}").replace("{0}", num(data.goal))}</span>
              </div>
              <span aria-hidden className="w-px bg-gradient-to-b from-transparent via-white/30 to-transparent" />
              <div className="flex flex-col items-center">
                <span className="bg-gradient-to-b from-[#fff1b8] via-[#ffd35a] to-[#E0A526] bg-clip-text font-display text-4xl leading-[0.85] tabular-nums text-transparent drop-shadow-[0_2px_12px_rgba(224,165,38,.6)] sm:text-7xl lg:text-8xl">{data.left}</span>
                <span className="mt-1 text-[11px] font-bold uppercase leading-tight tracking-wide text-[#E0A526] sm:text-xs sm:tracking-widest">{data.left === 1 ? tr("falta para el corte") : tr("faltan para el corte")}</span>
              </div>
            </div>
          )}
          <div className="relative mx-auto mt-3 h-2.5 max-w-xl overflow-hidden rounded-full bg-white/15">
            <div className="relative h-full overflow-hidden rounded-full bg-gradient-to-r from-[#16b34a] to-[#4ade80]" style={{ width: pct + "%" }}>
              <span className="pb-shine absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/60 to-transparent" />
            </div>
          </div>
          <p className="mt-1.5 font-display text-base uppercase leading-tight tracking-wide text-white sm:hidden">
            Cristiano Ronaldo <span className="text-[#E0A526]">{tr("rumbo a los {0} goles").replace("{0}", num(data.goal))}</span>
          </p>
          <p className="mt-1.5 hidden items-center justify-center text-xs font-bold text-[#E0A526] group-hover:underline sm:flex">
            {tr("Ver la promesa")} <ChevronRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
          </p>
        </div>

        <Face small src={faces?.kelbys ?? null} name="Kelbys" ring="border-[#E0A526]" pos={faces?.kelbysPos}>
          <span className="pb-snip absolute -bottom-1 -right-1 flex size-5 items-center justify-center rounded-full bg-[#E0A526] text-[#022B63] shadow sm:size-6">
            <Scissors className="size-3 sm:size-3.5" />
          </span>
        </Face>
      </div>
    </a>
  );
}
