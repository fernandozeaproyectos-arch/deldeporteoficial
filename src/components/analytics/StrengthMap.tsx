import { tr } from "@/lib/i18n/core";
import { useEffect, useRef, useState } from "react";
import type { PowerRow } from "@/lib/analytics/power";
import { TeamCrest } from "./Club";

/** Where a club stands against the league average (100) on both axes. */
function verdict(r: PowerRow) {
  if (r.attack >= 100 && r.defence >= 100) return tr("Fuerte en ataque y defensa");
  if (r.attack >= 100) return tr("Destaca en ataque");
  if (r.defence >= 100) return tr("Destaca en defensa");
  return tr("Por debajo del promedio en ambas");
}
/** A corner is only named when there is room for its name. */
const ROOM = 30;

/** Crests leave the average and travel to their place the first time the map is seen. */
function useEntrance() {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"still" | "waiting" | "arriving">("still");
  useEffect(() => {
    const node = ref.current;
    if (!node || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    // Already on screen: moving the crests now would look like a jump.
    if (node.getBoundingClientRect().top < innerHeight) return;
    setPhase("waiting");
    let done: ReturnType<typeof setTimeout>;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        watch.disconnect();
        setPhase("arriving");
        done = setTimeout(() => setPhase("still"), 2200);
      },
      { threshold: 0.35 },
    );
    watch.observe(node);
    return () => {
      watch.disconnect();
      clearTimeout(done);
    };
  }, []);
  return { ref, phase };
}

/** Attack against defence; every figure is also written in the list. */
export function StrengthMap({
  rows,
  active,
  onActive,
}: {
  rows: PowerRow[];
  active: PowerRow;
  onActive: (id: number) => void;
}) {
  const { ref, phase } = useEntrance();
  const axis = (key: "attack" | "defence", start: number, end: number) => {
    const values = [100, ...rows.map((r) => r[key])];
    const low = Math.min(...values),
      span = Math.max(...values) - low || 1;
    // Free margins for the axis values (start) and the corner names (end).
    return (n: number) => start + ((n - low) / span) * (end - start);
  };
  const x = axis("attack", 18, 86),
    y = axis("defence", 16, 81);
  const x0 = x(100),
    y0 = y(100);
  const waiting = phase === "waiting";
  const ax = x(active.attack),
    ay = y(active.defence);
  const corner = "absolute font-display text-base leading-none tracking-wide sm:text-lg";
  const top = Math.max(...rows.flatMap((r) => [r.attack, r.defence]));
  const guide = `absolute border-analytics-gold transition-all duration-500 ${waiting ? "opacity-0" : "opacity-100"}`;
  const chip = `absolute z-20 rounded px-1.5 py-0.5 font-display text-base leading-none tabular-nums transition-all duration-500 ${waiting ? "opacity-0" : "opacity-100"}`;
  return (
    <figure className="min-w-0 self-start lg:[@media(min-height:880px)]:sticky lg:[@media(min-height:880px)]:top-28">
      <figcaption>
        <h3 className="font-display text-2xl font-normal leading-none tracking-wide sm:text-3xl">{tr("Mapa de ataque y defensa")}</h3>
        <p className="mt-1 text-xs text-analytics-muted">{tr("Más a la derecha, mejor ataque; más arriba, mejor defensa. Toca un escudo.")}</p>
      </figcaption>
      <div
        ref={ref}
        className="analytics-console relative mt-3 overflow-hidden rounded-2xl border border-analytics-line p-2 sm:p-3"
      >
        <div
          aria-hidden="true"
          className="grid grid-cols-[2rem_minmax(0,1fr)] grid-rows-[auto_2rem] gap-1.5"
        >
          <div
            data-axis
            className="analytics-axis-y flex justify-center overflow-hidden rounded-lg pt-2.5 text-white"
          >
            <span className="self-start rotate-180 whitespace-nowrap font-display text-xl leading-none tracking-wider [writing-mode:vertical-rl]">{tr("Mejor defensa ")}<span className="analytics-nudge inline-block">→</span>
            </span>
          </div>
          <div
            data-power-map
            className="relative aspect-square max-h-[420px] w-full overflow-hidden rounded-xl border border-analytics-line"
          >
            <span
              className="analytics-zone absolute right-0 top-0"
              style={{ left: `${x0}%`, bottom: `${y0}%` }}
            />
            <span className="absolute inset-y-0 w-px bg-white/50" style={{ left: `${x0}%` }} />
            <span className="absolute inset-x-0 h-px bg-white/50" style={{ bottom: `${y0}%` }} />
            <span
              className="absolute size-3 -translate-x-1/2 translate-y-1/2 rotate-45 border-2 border-white bg-[#0E1217]"
              style={{ left: `${x0}%`, bottom: `${y0}%` }}
            />
            {100 - x0 >= ROOM && 100 - y0 >= ROOM && (
              <span className={`${corner} right-2 top-2 rounded bg-analytics-signal px-2 py-1 text-white`}>{tr("Fuertes en todo")}</span>
            )}
            {x0 >= ROOM && 100 - y0 >= ROOM && (
              <span className={`${corner} left-2.5 top-3 text-white/70`}>{tr("Defensivos")}</span>
            )}
            {100 - x0 >= ROOM && y0 >= ROOM && (
              <span className={`${corner} bottom-2 right-2.5 text-white/70 transition-opacity duration-300 ${ax > 60 ? "opacity-0" : ""}`}>{tr("Ofensivos")}</span>
            )}
            {x0 >= ROOM && y0 >= ROOM && (
              <span className={`${corner} bottom-2 left-2.5 text-white/70 transition-opacity duration-300 ${ax < 42 ? "opacity-0" : ""}`}>{tr("Por mejorar")}</span>
            )}

            <span
              className={`${guide} left-0 border-t-2 border-dashed`}
              style={{ width: `${ax}%`, bottom: `${ay}%` }}
            />
            <span
              className={`${guide} bottom-0 border-l-2 border-dashed`}
              style={{ height: `${ay}%`, left: `${ax}%` }}
            />
            <span
              className={`${chip} left-0.5 translate-y-1/2 bg-analytics-signal text-white`}
              style={{ bottom: `${ay}%` }}
            >
              {active.defence}
            </span>
            <span
              className={`${chip} bottom-0.5 -translate-x-1/2 bg-analytics-gold text-[#0E1217]`}
              style={{ left: `${ax}%` }}
            >
              {active.attack}
            </span>

            {rows.map((r, i) => {
              const on = r.id === active.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  tabIndex={-1}
                  title={tr("{0}: ataque {1}, defensa {2}", [r.name, r.attack, r.defence])}
                  onMouseEnter={() => onActive(r.id)}
                  onClick={() => onActive(r.id)}
                  className={`absolute -translate-x-1/2 translate-y-1/2 rounded-lg border-2 bg-white transition-all ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none ${on ? "z-10 scale-[1.35] border-analytics-gold" : "border-white hover:z-10 hover:scale-110"}`}
                  style={{
                    left: `${waiting ? x0 : x(r.attack)}%`,
                    bottom: `${waiting ? y0 : y(r.defence)}%`,
                    opacity: waiting ? 0 : 1,
                    transitionDuration: phase === "arriving" ? "1000ms" : "350ms",
                    transitionDelay: phase === "arriving" ? `${Math.min(i, 12) * 80}ms` : "0ms",
                  }}
                >
                  {on && !waiting && (
                    <span key={active.id} className="analytics-ping absolute inset-0 rounded-lg" />
                  )}
                  <TeamCrest name={r.name} className={rows.length > 12 ? "size-6" : "size-7 sm:size-8"} />
                </button>
              );
            })}
          </div>
          <div
            data-axis
            className="analytics-axis-x col-start-2 flex items-center justify-between overflow-hidden rounded-lg px-2.5"
          >
            <span className="flex items-center gap-1.5 whitespace-nowrap text-[11px] max-[359px]:invisible max-[359px]:w-0 font-semibold text-white">
              <span className="size-2 rotate-45 border-2 border-white" />{tr(" 100 = promedio")}</span>
            <span className="whitespace-nowrap font-display text-xl leading-none tracking-wider text-[#0E1217]">{tr("Mejor ataque ")}<span className="analytics-nudge inline-block">→</span>
            </span>
          </div>
        </div>

        <div data-power-readout className="mt-3 border-t border-analytics-line pt-3">
          <div key={active.id} className="analytics-rise flex min-w-0 items-center gap-3">
            <TeamCrest name={active.name} className="size-12" />
            <p className="min-w-0">
              <strong className="block break-words font-display text-2xl font-normal leading-none tracking-wide">
                {active.name}
              </strong>
              <span className="mt-1 block text-xs text-analytics-muted">{verdict(active)}</span>
            </p>
          </div>
          <dl className="mt-3 space-y-2">
            {(
              [
                [tr("Ataque"), active.attack, "bg-analytics-gold"],
                [tr("Defensa"), active.defence, "bg-analytics-signal"],
              ] as const
            ).map(([name, value, color]) => (
              <div key={name} className="grid grid-cols-[4rem_minmax(0,1fr)_2.75rem] items-center gap-2">
                <dt className="text-xs font-bold">{name}</dt>
                <dd aria-hidden="true" className="relative h-2.5 rounded-full bg-analytics-line">
                  <span
                    className={`absolute inset-y-0 left-0 rounded-full transition-[width] duration-500 motion-reduce:transition-none ${color}`}
                    style={{ width: waiting ? 0 : `${(value / top) * 100}%` }}
                  />
                  <span
                    className="absolute -inset-y-1 w-0.5 bg-white"
                    style={{ left: `${(100 / top) * 100}%` }}
                  />
                </dd>
                <dd className="text-right font-display text-2xl leading-none tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-2 text-[11px] text-analytics-muted">{tr("La marca blanca es el promedio de la competición: 100.")}</p>
        </div>
      </div>
    </figure>
  );
}
