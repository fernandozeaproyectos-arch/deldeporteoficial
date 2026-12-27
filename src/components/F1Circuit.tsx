import { tr } from "@/lib/i18n/core";
import { useEffect, useState } from "react";

type Driver = { position: number; driver_number: number; name: string; acronym: string; team: string; teamColor: string };

/**
 * Stylized animated circuit. Cars move continuously around a closed track at
 * slightly different speeds (faster for higher positions) so leaders pull away
 * and overtakes happen naturally over time. Position from API drives ranking.
 */
export function F1Circuit({ standings }: { standings: Driver[] }) {
  const [t, setT] = useState(0);
  useEffect(() => {
    let raf: number;
    let cancelled = false;
    const start = performance.now();
    const loop = (now: number) => {
      if (cancelled) return;
      setT((now - start) / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, []);

  // Closed bezier-ish path approximated by points
  // Use parametric ellipse with chicane offsets
  const trackPath = "M50,10 C85,10 95,25 95,40 C95,55 80,60 60,60 C40,60 35,50 25,55 C10,60 5,50 5,35 C5,20 20,10 50,10 Z";

  const positionFor = (lapProgress: number) => {
    // Sample the bezier path approximately via DOM in user code is overkill;
    // we just walk along an ellipse plus small wiggle to look like a circuit.
    const angle = lapProgress * Math.PI * 2 - Math.PI / 2;
    const rx = 42, ry = 24;
    const cx = 50, cy = 35;
    const wiggle = Math.sin(angle * 3) * 3;
    return {
      x: cx + Math.cos(angle) * (rx + wiggle * 0.2),
      y: cy + Math.sin(angle) * (ry + wiggle * 0.5),
    };
  };

  const top = standings.slice(0, 20);

  return (
    <div className="space-y-2">
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-md border border-border bg-gradient-to-b from-zinc-900 to-zinc-800">
        <svg viewBox="0 0 100 70" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
          <path d={trackPath} fill="none" stroke="#666" strokeWidth="3.5" strokeLinejoin="round" />
          <path d={trackPath} fill="none" stroke="#222" strokeWidth="3" strokeDasharray="0.6 1.2" strokeLinejoin="round" />
          {/* start/finish */}
          <line x1="50" y1="7" x2="50" y2="13" stroke="white" strokeWidth="0.6" />
        </svg>
        {top.map((d, i) => {
          // Leader has highest base speed; gap grows with position
          const speed = 0.045 - i * 0.001;
          const offset = i * 0.012;
          const lapProgress = ((t * speed + offset) % 1 + 1) % 1;
          const { x, y } = positionFor(lapProgress);
          return (
            <div
              key={d.driver_number}
              className="absolute -translate-x-1/2 -translate-y-1/2"
              style={{ left: `${x}%`, top: `${y}%`, transition: "left 200ms linear, top 200ms linear" }}
              title={`${d.position}. ${d.name}`}
            >
              <div
                className="flex h-4 w-4 items-center justify-center rounded-full text-[8px] font-bold text-white shadow ring-1 ring-black/40"
                style={{ backgroundColor: d.teamColor }}
              >
                {d.position}
              </div>
            </div>
          );
        })}
      </div>
      <p className="text-[10px] italic text-muted-foreground">{tr("Animación simulada: refleja posiciones reales y velocidades relativas, no telemetría exacta.")}</p>
    </div>
  );
}