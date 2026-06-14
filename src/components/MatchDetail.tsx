import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { cn } from "@/lib/utils";

type Player = {
  name: string;
  shortName: string;
  number: string | number;
  position: string;
  starter: boolean;
  formationPlace: number | null;
};
type Lineup = {
  team: string;
  abbr: string;
  homeAway: string;
  formation: string;
  starters: Player[];
  bench: Player[];
};
type EventItem = { minute: string; type: string; text: string; team: string; isGoal: boolean };
type Resp = { events: EventItem[]; lineups: Lineup[]; lastTeam: string | null };

export function MatchDetail({
  league,
  eventId,
  homeName,
  awayName,
  live,
}: {
  league: string;
  eventId: string;
  homeName: string;
  awayName: string;
  live: boolean;
}) {
  const [section, setSection] = useState<"pitch" | "lineups" | "events">("pitch");
  const { data, isLoading } = useQuery<Resp>({
    queryKey: ["football-detail", league, eventId],
    queryFn: async () => {
      const r = await fetch(`/api/public/live/football-events?league=${league}&eventId=${eventId}`);
      if (!r.ok) throw new Error("network");
      return r.json();
    },
    refetchInterval: live ? 10_000 : false,
  });

  return (
    <div className="border-t border-border bg-secondary/30">
      <nav className="flex gap-1 border-b border-border bg-background/60 px-3 py-2">
        {([
          ["pitch", "Tablero"],
          ["lineups", "Alineaciones"],
          ["events", "Relato"],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            onClick={() => setSection(id)}
            className={cn(
              "rounded px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider transition",
              section === id
                ? "bg-primary text-primary-foreground"
                : "text-muted-foreground hover:bg-secondary",
            )}
          >
            {label}
          </button>
        ))}
      </nav>

      {isLoading && !data ? (
        <p className="px-3 py-4 text-xs text-muted-foreground">Cargando datos del partido…</p>
      ) : (
        <div className="px-3 py-3">
          {section === "pitch" && (
            <AnimatedPitch
              lineups={data?.lineups ?? []}
              homeName={homeName}
              awayName={awayName}
              lastTeam={data?.lastTeam ?? null}
              lastEvent={data?.events?.[0] ?? null}
            />
          )}
          {section === "lineups" && <Lineups lineups={data?.lineups ?? []} />}
          {section === "events" && <Commentary events={data?.events ?? []} />}
        </div>
      )}
    </div>
  );
}

/* ─────────────── Animated pitch ─────────────── */

function formationRows(formation: string, starters: Player[]) {
  // formation like "4-3-3" or "4-2-3-1". First row is the GK.
  const cleaned = (formation ?? "").replace(/[^0-9-]/g, "");
  const counts = cleaned ? cleaned.split("-").map((n) => parseInt(n, 10)).filter((n) => n > 0) : [];
  const outfield = counts.reduce((a, b) => a + b, 0);
  // First player is keeper, rest in lines back→front
  const gk = starters[0] ?? null;
  const field = starters.slice(1, 1 + outfield);
  if (counts.length === 0 || field.length === 0) {
    // fallback: classic 4-3-3 even if missing data
    return { gk, rows: chunkEven(starters.slice(1, 11), [4, 3, 3]) };
  }
  return { gk, rows: chunkEven(field, counts) };
}

function chunkEven(arr: Player[], counts: number[]): Player[][] {
  const out: Player[][] = [];
  let i = 0;
  for (const c of counts) {
    out.push(arr.slice(i, i + c));
    i += c;
  }
  return out;
}

function AnimatedPitch({
  lineups,
  homeName,
  awayName,
  lastTeam,
  lastEvent,
}: {
  lineups: Lineup[];
  homeName: string;
  awayName: string;
  lastTeam: string | null;
  lastEvent: EventItem | null;
}) {
  const home = lineups.find((l) => l.homeAway === "home") ?? lineups[0];
  const away = lineups.find((l) => l.homeAway === "away") ?? lineups[1];

  // Ball drifts toward attacking team (last event team). Default center.
  const ballTarget = useMemo(() => {
    if (!lastTeam) return { x: 50, y: 50 };
    const homeAttacking = home && (lastTeam === home.team || lastTeam.includes(home.team));
    const awayAttacking = away && (lastTeam === away.team || lastTeam.includes(away.team));
    if (homeAttacking) return { x: 75 + Math.random() * 10, y: 40 + Math.random() * 20 };
    if (awayAttacking) return { x: 15 + Math.random() * 10, y: 40 + Math.random() * 20 };
    return { x: 50, y: 50 };
  }, [lastTeam, home?.team, away?.team, lastEvent?.minute]);

  // Animate ball over time
  const [ball, setBall] = useState({ x: 50, y: 50 });
  useEffect(() => {
    let raf: number;
    let cancelled = false;
    const tick = () => {
      if (cancelled) return;
      setBall((b) => ({
        x: b.x + (ballTarget.x - b.x) * 0.04 + (Math.random() - 0.5) * 0.6,
        y: b.y + (ballTarget.y - b.y) * 0.04 + (Math.random() - 0.5) * 0.6,
      }));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [ballTarget.x, ballTarget.y]);

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-[11px] font-semibold">
        <span className="text-foreground">{home?.team ?? homeName} {home?.formation ? `· ${home.formation}` : ""}</span>
        <span className="text-foreground">{away?.team ?? awayName} {away?.formation ? `· ${away.formation}` : ""}</span>
      </div>
      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-md border border-border bg-[#1a8a3d]">
        {/* pitch markings */}
        <svg viewBox="0 0 100 62" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
          <rect x="1" y="1" width="98" height="60" fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="0.4" />
          <line x1="50" y1="1" x2="50" y2="61" stroke="rgba(255,255,255,0.8)" strokeWidth="0.4" />
          <circle cx="50" cy="31" r="6" fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="0.4" />
          <rect x="1" y="19" width="13" height="24" fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="0.4" />
          <rect x="86" y="19" width="13" height="24" fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="0.4" />
          <rect x="1" y="25" width="5" height="12" fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="0.4" />
          <rect x="94" y="25" width="5" height="12" fill="none" stroke="rgba(255,255,255,0.8)" strokeWidth="0.4" />
        </svg>
        {/* Home team — left half */}
        {home && <TeamMarkers lineup={home} side="left" ball={ball} />}
        {/* Away team — right half */}
        {away && <TeamMarkers lineup={away} side="right" ball={ball} />}
        {/* Ball */}
        <div
          className="absolute h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow ring-1 ring-black/40"
          style={{ left: `${ball.x}%`, top: `${ball.y}%`, transition: "left 120ms linear, top 120ms linear" }}
          aria-label="balón"
        />
      </div>
      {lastEvent && (
        <div className="mt-2 text-[11px] text-muted-foreground">
          <span className="font-bold tabular-nums text-foreground">{lastEvent.minute || "—"}</span>{" "}
          {lastEvent.text}
        </div>
      )}
    </div>
  );
}

type Spot = { base: { x: number; y: number }; pos: { x: number; y: number }; player: Player; key: string };

function TeamMarkers({
  lineup,
  side,
  ball,
}: {
  lineup: Lineup;
  side: "left" | "right";
  ball: { x: number; y: number };
}) {
  const color = side === "left" ? "#c8102e" : "#1e3a8a";

  // Compute formation bases once per lineup
  const baseSpots = useMemo<Spot[]>(() => {
    const { gk, rows } = formationRows(lineup.formation, lineup.starters);
    const spots: Spot[] = [];
    if (gk) {
      const x = side === "left" ? 5 : 95;
      spots.push({ base: { x, y: 50 }, pos: { x, y: 50 }, player: gk, key: `gk-${side}` });
    }
    const totalRows = rows.length;
    rows.forEach((row, ri) => {
      const xBase =
        side === "left"
          ? 10 + ((ri + 1) / (totalRows + 1)) * 38
          : 90 - ((ri + 1) / (totalRows + 1)) * 38;
      row.forEach((p, pi) => {
        const y = ((pi + 1) / (row.length + 1)) * 100;
        spots.push({
          base: { x: xBase, y },
          pos: { x: xBase, y },
          player: p,
          key: `${side}-${ri}-${pi}`,
        });
      });
    });
    return spots;
  }, [lineup, side]);

  const [spots, setSpots] = useState<Spot[]>(baseSpots);
  // Reset when lineup changes
  useEffect(() => {
    setSpots(baseSpots);
  }, [baseSpots]);

  // Continuous tick: each player drifts toward (base + pull toward ball + jitter)
  useEffect(() => {
    let raf: number;
    let cancelled = false;
    let last = performance.now();
    const tick = (now: number) => {
      if (cancelled) return;
      const dt = Math.min(60, now - last);
      last = now;
      setSpots((prev) =>
        prev.map((s, i) => {
          const t = now / 1000;
          // Distance from base to ball — players closer to the ball react more
          const dx = ball.x - s.base.x;
          const dy = ball.y - s.base.y;
          const dist = Math.hypot(dx, dy);
          const pull = Math.max(0, 1 - dist / 35); // 0..1
          // Per-player offset that wanders smoothly
          const wanderX = Math.sin(t * 0.9 + i * 1.3) * 1.6 + Math.sin(t * 0.37 + i) * 0.8;
          const wanderY = Math.cos(t * 0.8 + i * 1.7) * 1.6 + Math.sin(t * 0.41 + i * 0.7) * 0.8;
          const targetX = s.base.x + dx * pull * 0.35 + wanderX;
          const targetY = s.base.y + dy * pull * 0.35 + wanderY;
          const k = 1 - Math.exp(-dt / 220); // ease toward target
          return {
            ...s,
            pos: {
              x: s.pos.x + (targetX - s.pos.x) * k,
              y: s.pos.y + (targetY - s.pos.y) * k,
            },
          };
        }),
      );
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelled = true;
      cancelAnimationFrame(raf);
    };
  }, [ball.x, ball.y]);

  return (
    <>
      {spots.map((s) => (
        <PlayerDot
          key={s.key}
          color={color}
          x={s.pos.x}
          y={s.pos.y}
          label={s.player.number ? String(s.player.number) : s.player.shortName?.slice(0, 3) ?? ""}
          name={s.player.shortName || s.player.name}
        />
      ))}
    </>
  );
}

function PlayerDot({ color, x, y, label, name }: { color: string; x: number; y: number; label: string; name: string }) {
  return (
    <div
      className="group absolute -translate-x-1/2 -translate-y-1/2"
      style={{ left: `${x}%`, top: `${y}%` }}
      title={name}
    >
      <div
        className="flex h-5 w-5 items-center justify-center rounded-full text-[8px] font-bold text-white shadow ring-1 ring-black/30"
        style={{ backgroundColor: color }}
      >
        {label}
      </div>
    </div>
  );
}

/* ─────────────── Lineups list ─────────────── */

function Lineups({ lineups }: { lineups: Lineup[] }) {
  if (lineups.length === 0)
    return <p className="text-xs text-muted-foreground">Aún no se publicaron las alineaciones.</p>;
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {lineups.map((l) => (
        <div key={l.team} className="rounded-md border border-border bg-background p-2.5">
          <div className="mb-1 flex items-baseline justify-between">
            <span className="font-display text-sm font-bold">{l.team}</span>
            {l.formation && (
              <span className="rounded bg-secondary px-1.5 py-0.5 text-[10px] font-bold tabular-nums">
                {l.formation}
              </span>
            )}
          </div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Titulares</div>
          <ul className="mb-2 grid grid-cols-1 gap-0.5 text-xs">
            {l.starters.map((p, i) => (
              <li key={i} className="flex items-center gap-2">
                <span className="w-5 shrink-0 text-right tabular-nums text-muted-foreground">{p.number}</span>
                <span className="flex-1 truncate">{p.name}</span>
                <span className="text-[10px] uppercase tracking-wider text-muted-foreground">{p.position}</span>
              </li>
            ))}
          </ul>
          {l.bench.length > 0 && (
            <>
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Suplentes</div>
              <ul className="grid grid-cols-1 gap-0.5 text-xs">
                {l.bench.slice(0, 12).map((p, i) => (
                  <li key={i} className="flex items-center gap-2 text-muted-foreground">
                    <span className="w-5 shrink-0 text-right tabular-nums">{p.number}</span>
                    <span className="flex-1 truncate">{p.name}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ))}
    </div>
  );
}

/* ─────────────── Commentary ─────────────── */

function Commentary({ events }: { events: EventItem[] }) {
  if (events.length === 0)
    return (
      <p className="text-xs text-muted-foreground">
        Sin jugadas registradas todavía. Vuelve cuando empiece el partido.
      </p>
    );
  return (
    <ol className="space-y-2 text-xs">
      {events.slice(0, 40).map((ev, i) => (
        <li key={i} className="flex gap-2">
          <span
            className={cn(
              "shrink-0 rounded px-1.5 py-0.5 font-bold tabular-nums",
              ev.isGoal
                ? "bg-primary text-primary-foreground"
                : "bg-muted text-muted-foreground",
            )}
          >
            {ev.minute || "—"}
          </span>
          <span className="leading-snug text-foreground/90">
            {ev.isGoal && <span className="mr-1">⚽</span>}
            {ev.text}
          </span>
        </li>
      ))}
    </ol>
  );
}