import { locale, tr } from "@/lib/i18n/core";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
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
  const [section, setSection] = useState<"map" | "lineups" | "events">("map");
  const { data, isLoading, dataUpdatedAt } = useQuery<Resp>({
    queryKey: ["football-detail", league, eventId],
    queryFn: async () => {
      const r = await fetch(
        `/api/public/live/football-events?league=${league}&eventId=${eventId}&t=${Date.now()}`,
        { cache: "no-store" },
      );
      if (!r.ok) throw new Error("network");
      return r.json();
    },
    refetchInterval: live ? 5_000 : 30_000,
    refetchIntervalInBackground: true,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    staleTime: 0,
  });

  return (
    <div className="border-t border-border bg-secondary/30">
      <nav className="flex gap-1 border-b border-border bg-background/60 px-3 py-2">
        {([
          ["map", tr("Mapa de eventos")],
          ["lineups", tr("Alineaciones")],
          ["events", tr("Relato")],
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
        <p className="px-3 py-4 text-xs text-muted-foreground">{tr("Cargando datos del partido…")}</p>
      ) : (
        <div className="px-3 py-3">
          {section === "map" && (
            <EventsMap
              events={data?.events ?? []}
              lineups={data?.lineups ?? []}
              homeName={homeName}
              awayName={awayName}
              live={live}
              updatedAt={dataUpdatedAt}
            />
          )}
          {section === "lineups" && <Lineups lineups={data?.lineups ?? []} />}
          {section === "events" && <Commentary events={data?.events ?? []} />}
        </div>
      )}
    </div>
  );
}

/* ─────────────── Events map (real ESPN events, zoned by type) ─────────────── */

type Dot = {
  x: number;
  y: number;
  color: string;
  label: string;
  title: string;
  isGoal: boolean;
  kind: string;
  key: string;
  fresh: boolean;
};

function zoneFor(type: string, text: string): { x: number; y: number } {
  // Coordinates in the ATTACKING team's frame:
  // x=0 own goal · x=100 opponent goal · y=0 top touchline · y=100 bottom.
  const t = (type + " " + text).toLowerCase();
  const left = /por la izquierda|from the left/.test(t);
  const right = /por la derecha|from the right/.test(t);
  const centre = /centro|center|centre/.test(t);
  const inBox = /dentro del área|centro del área|inside the box|centre of the box/.test(t);
  const outBox = /fuera del área|outside the box/.test(t);
  const yBand = left ? 78 : right ? 22 : centre ? 50 : 50;

  if (/gol|goal|autogol/.test(t)) return { x: 96, y: 50 };
  if (/penal|penalty/.test(t)) return { x: 88, y: 50 };
  if (/córner|corner/.test(t)) return { x: 99, y: left ? 96 : 4 };
  if (/fuera de juego|offside/.test(t)) return { x: 72, y: yBand };
  if (/tiro|attempt|shot|blocked|saved|missed/.test(t))
    return { x: inBox ? 84 : outBox ? 74 : 80, y: yBand };
  if (/tarjeta|amarilla|roja|yellow|red card/.test(t)) return { x: 55, y: yBand };
  if (/tiro libre|free kick/.test(t)) return { x: 65, y: yBand };
  if (/falta|foul|mano|hand/.test(t)) return { x: 55, y: yBand };
  if (/saque de meta|goal kick/.test(t)) return { x: 8, y: 50 };
  if (/saque de banda|throw/.test(t)) return { x: 50, y: left ? 96 : 4 };
  if (/sustitución|substitution/.test(t)) return { x: 50, y: 2 };
  return { x: 50, y: 50 };
}

function colorFor(type: string, isGoal: boolean): string {
  if (isGoal || /gol|goal|autogol/i.test(type)) return "#16a34a";
  if (/roja|red/i.test(type)) return "#dc2626";
  if (/amarilla|yellow|tarjeta/i.test(type)) return "#eab308";
  if (/penal|penalty/i.test(type)) return "#f97316";
  if (/córner|corner/i.test(type)) return "#0ea5e9";
  if (/tiro|attempt|shot/i.test(type)) return "#a855f7";
  if (/sustitución|substitution/i.test(type)) return "#64748b";
  return "#94a3b8";
}

function classify(type: string, isGoal: boolean): "goal" | "card" | "shot" | "other" {
  if (isGoal || /gol|goal|autogol/i.test(type)) return "goal";
  if (/tarjeta|amarilla|roja|yellow|red card/i.test(type)) return "card";
  if (/tiro|attempt|shot/i.test(type)) return "shot";
  return "other";
}

function EventsMap({
  events,
  lineups,
  homeName,
  awayName,
  live,
  updatedAt,
}: {
  events: EventItem[];
  lineups: Lineup[];
  homeName: string;
  awayName: string;
  live: boolean;
  updatedAt: number;
}) {
  const home = lineups.find((l) => l.homeAway === "home") ?? lineups[0];
  const away = lineups.find((l) => l.homeAway === "away") ?? lineups[1];
  const homeTeam = home?.team ?? homeName;
  const awayTeam = away?.team ?? awayName;

  const [filter, setFilter] = useState<"all" | "goal" | "card" | "shot">("all");

  // Track which event signatures have already been seen so freshly-arrived
  // ones can pulse briefly.
  const seenRef = useRef<Set<string>>(new Set());
  const [freshKeys, setFreshKeys] = useState<Set<string>>(new Set());
  useEffect(() => {
    const currentKeys = events.map((e, i) => `${e.minute}|${e.type}|${e.team}|${i}`);
    const fresh = new Set<string>();
    for (const k of currentKeys) {
      if (!seenRef.current.has(k)) fresh.add(k);
    }
    if (seenRef.current.size === 0) {
      // first load: don't flash the whole history
      currentKeys.forEach((k) => seenRef.current.add(k));
      return;
    }
    if (fresh.size > 0) {
      currentKeys.forEach((k) => seenRef.current.add(k));
      setFreshKeys(fresh);
      const timeout = setTimeout(() => setFreshKeys(new Set()), 8000);
      return () => clearTimeout(timeout);
    }
  }, [events]);


  const dots = useMemo<Dot[]>(() => {
    return events.map((ev, i) => {
      const z = zoneFor(ev.type, ev.text);
      const isHome =
        !!ev.team && !!homeTeam &&
        (ev.team === homeTeam || ev.team.includes(homeTeam) || homeTeam.includes(ev.team));
      // Home attacks right → keep x. Away attacks left → mirror x.
      const x = isHome ? z.x : 100 - z.x;
      // deterministic fan-out to avoid overlap
      const jx = ((i * 37) % 7) - 3;
      const jy = ((i * 53) % 9) - 4;
      const kind = classify(ev.type, ev.isGoal);
      const key = `${ev.minute}|${ev.type}|${ev.team}|${i}`;
      return {
        x: Math.max(2, Math.min(98, x + jx * 0.4)),
        y: Math.max(4, Math.min(96, z.y + jy)),
        color: colorFor(ev.type, ev.isGoal),
        label: (ev.minute || "").replace("'", ""),
        title: `${ev.minute || ""} · ${ev.type} · ${ev.team}\n${ev.text}`,
        isGoal: kind === "goal",
        kind,
        key,
        fresh: freshKeys.has(key),
      };
    });
  }, [events, homeTeam, freshKeys]);

  const filtered = dots.filter((d) => filter === "all" || d.kind === filter);

  return (
    <div>
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-2 font-semibold">
          <span className="text-foreground">{homeTeam}</span>
          <span className="text-muted-foreground">{tr("← ataca · ataca →")}</span>
          <span className="text-foreground">{awayTeam}</span>
        </div>
        <div className="flex items-center gap-2">
          {live && (
            <span className="inline-flex items-center gap-1 rounded bg-emerald-600/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-600">
              <span className="inline-block h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-600" />{tr("En vivo · actualiza cada 5s")}</span>
          )}
          <div className="flex gap-1">
            {([
              ["all", tr("Todos")],
              ["goal", tr("Goles")],
              ["shot", tr("Tiros")],
              ["card", tr("Tarjetas")],
            ] as const).map(([id, l]) => (
              <button
                key={id}
                onClick={() => setFilter(id)}
                className={cn(
                  "rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                  filter === id
                    ? "bg-primary text-primary-foreground"
                    : "bg-secondary text-muted-foreground hover:text-foreground",
                )}
              >
                {l}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="relative aspect-[16/10] w-full overflow-hidden rounded-md border border-border bg-[#1a8a3d]">
        <svg viewBox="0 0 100 62" className="absolute inset-0 h-full w-full" preserveAspectRatio="none">
          <rect x="1" y="1" width="98" height="60" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="0.4" />
          <line x1="50" y1="1" x2="50" y2="61" stroke="rgba(255,255,255,0.85)" strokeWidth="0.4" />
          <circle cx="50" cy="31" r="6" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="0.4" />
          <rect x="1" y="19" width="13" height="24" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="0.4" />
          <rect x="86" y="19" width="13" height="24" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="0.4" />
          <rect x="1" y="25" width="5" height="12" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="0.4" />
          <rect x="94" y="25" width="5" height="12" fill="none" stroke="rgba(255,255,255,0.85)" strokeWidth="0.4" />
        </svg>

        {filtered.map((d) => (
          <div
            key={d.key}
            className="absolute -translate-x-1/2 -translate-y-1/2"
            style={{ left: `${d.x}%`, top: `${d.y}%` }}
            title={d.title}
          >
            {d.fresh && (
              <span
                className="absolute inset-0 -m-1 animate-ping rounded-full opacity-70"
                style={{ backgroundColor: d.color }}
              />
            )}
            <div
              className={cn(
                "relative flex h-5 w-5 items-center justify-center rounded-full text-[8px] font-bold text-white shadow ring-1 ring-black/40 transition-transform",
                d.isGoal && "h-6 w-6 ring-2 ring-white",
                d.fresh && "scale-125 ring-2 ring-white",
              )}
              style={{ backgroundColor: d.color }}
            >
              {d.label}
            </div>
          </div>
        ))}

        {filtered.length === 0 && (
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="rounded bg-black/50 px-3 py-1.5 text-xs text-white">{tr("Aún no hay eventos registrados.")}</p>
          </div>
        )}
      </div>


      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] text-muted-foreground">
        <Legend color="#16a34a" label={tr("Gol")} />
        <Legend color="#f97316" label={tr("Penal")} />
        <Legend color="#eab308" label={tr("Amarilla")} />
        <Legend color="#dc2626" label={tr("Roja")} />
        <Legend color="#a855f7" label={tr("Tiro")} />
        <Legend color="#0ea5e9" label={tr("Córner")} />
        <Legend color="#94a3b8" label={tr("Falta / otros")} />
      </div>
      <p className="mt-1 text-[10px] italic text-muted-foreground">{tr("Cada punto es un evento real registrado por la fuente oficial (ESPN), ubicado en la zona típica de la jugada. El tracking exacto de jugadores y balón requiere feeds ópticos con licencia y no está disponible en APIs públicas.")}{updatedAt > 0 && (
          <>{tr(" · Última actualización {0}", [new Date(updatedAt).toLocaleTimeString(locale(), { hour: "2-digit", minute: "2-digit", second: "2-digit" })])}</>
        )}
      </p>
    </div>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className="inline-block h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      {label}
    </span>
  );
}

/* ─────────────── Lineups list ─────────────── */

function Lineups({ lineups }: { lineups: Lineup[] }) {
  if (lineups.length === 0)
    return <p className="text-xs text-muted-foreground">{tr("Aún no se publicaron las alineaciones.")}</p>;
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
          <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{tr("Titulares")}</div>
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
              <div className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">{tr("Suplentes")}</div>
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
      <p className="text-xs text-muted-foreground">{tr("Sin jugadas registradas todavía. Vuelve cuando empiece el partido.")}</p>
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