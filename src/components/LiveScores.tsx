import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { MatchDetail } from "./MatchDetail";
import { F1Circuit } from "./F1Circuit";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

type Match = {
  id: string;
  league: string;
  leagueName: string;
  status: string;
  state: "in" | "pre" | "post";
  clock: string;
  date: string;
  home: { name: string; abbr: string; score: string; logo: string };
  away: { name: string; abbr: string; score: string; logo: string };
};

type FootballResp = { matches: Match[]; updatedAt: string };
type EventItem = { minute: string; type: string; text: string; team: string; isGoal: boolean };
type F1Resp = {
  session: {
    name: string;
    type: string;
    location: string;
    country: string;
    circuit: string;
    start: string;
    end: string;
    isLive: boolean;
  } | null;
  standings: Array<{
    position: number;
    driver_number: number;
    name: string;
    acronym: string;
    team: string;
    teamColor: string;
  }>;
  events: Array<{
    date: string;
    category: string;
    flag: string | null;
    message: string;
    lap: number | null;
  }>;
};

type Tab = "mundial-2026" | "futbol" | "formula-1";

const TAB_META: Record<Tab, { label: string; short: string }> = {
  "mundial-2026": { label: "Mundial 2026", short: "Mundial" },
  futbol: { label: "Fútbol", short: "Fútbol" },
  "formula-1": { label: "Fórmula 1", short: "F1" },
};

export function LiveScores({
  variant = "full",
  defaultTab,
  tabs = ["mundial-2026", "futbol", "formula-1"],
}: {
  variant?: "full" | "compact";
  defaultTab?: Tab;
  tabs?: Tab[];
}) {
  const [tab, setTab] = useState<Tab>(defaultTab ?? tabs[0]);

  return (
    <section
      aria-label="Marcadores en vivo"
      className={cn(
        "rounded-xl border border-border bg-card shadow-sm overflow-hidden",
        variant === "compact" ? "" : "",
      )}
    >
      <header className="flex items-center justify-between gap-2 border-b border-border bg-secondary/50 px-4 py-2.5">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-primary opacity-75" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-primary" />
          </span>
          <h2 className="font-display text-sm font-bold uppercase tracking-widest">
            En vivo
          </h2>
        </div>
        {tabs.length > 1 && (
          <nav className="flex gap-1" role="tablist">
            {tabs.map((t) => (
              <button
                key={t}
                role="tab"
                aria-selected={tab === t}
                onClick={() => setTab(t)}
                className={cn(
                  "rounded px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wider transition",
                  tab === t
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-secondary",
                )}
              >
                {TAB_META[t].short}
              </button>
            ))}
          </nav>
        )}
      </header>

      <div className={cn("p-3", variant === "compact" && "max-h-[520px] overflow-y-auto")}>
        {tab === "formula-1" ? <F1Panel /> : <FootballPanel group={tab} />}
      </div>
    </section>
  );
}

/* ─────────────────────────── FÚTBOL ─────────────────────────── */

function FootballPanel({ group }: { group: "mundial-2026" | "futbol" }) {
  const { data, isLoading, isError } = useQuery<FootballResp>({
    queryKey: ["live-football", group],
    queryFn: async () => {
      const r = await fetch(`/api/public/live/football?group=${group}`);
      if (!r.ok) throw new Error("network");
      return r.json();
    },
    refetchInterval: 5_000,
    refetchIntervalInBackground: true,
    staleTime: 3_000,
  });

  if (isLoading) return <Loading label="Cargando partidos…" />;
  if (isError || !data) return <Empty label="No pudimos cargar los partidos." />;

  const matches = data.matches;
  if (matches.length === 0)
    return <Empty label="No hay partidos programados ahora mismo." />;

  return (
    <ul className="divide-y divide-border">
      {matches.map((m) => (
        <MatchRow key={`${m.league}-${m.id}`} match={m} />
      ))}
    </ul>
  );
}

function MatchRow({ match }: { match: Match }) {
  const [open, setOpen] = useState(false);
  const live = match.state === "in";
  const done = match.state === "post";
  const kickoff = match.date
    ? new Date(match.date).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" })
    : "";
  const ctaLabel = live ? "Seguir en vivo" : done ? "Ver resumen" : "Ver partido";

  return (
    <li className="px-2 py-3">
      <div className="flex items-center justify-between gap-2">
        <span className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
          {match.leagueName}
        </span>
        <div className="flex items-center gap-2">
          {!live && !done && kickoff && (
            <span className="text-[10px] font-semibold tabular-nums text-muted-foreground">
              {kickoff}
            </span>
          )}
          <StatusPill live={live} done={done} text={match.status} />
        </div>
      </div>
      <div className="mt-2 grid gap-1">
        <TeamLine team={match.home} score={live || done ? match.home.score : null} />
        <TeamLine team={match.away} score={live || done ? match.away.score : null} />
      </div>
      <div className="mt-2 flex justify-end">
        <button
          onClick={() => setOpen(true)}
          className={cn(
            "rounded px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider transition",
            live
              ? "bg-primary text-primary-foreground hover:opacity-90"
              : "border border-border text-foreground hover:bg-secondary",
          )}
        >
          {ctaLabel}
        </button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogDescription className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {match.leagueName}
            </DialogDescription>
            <DialogTitle className="font-display text-xl flex items-center justify-between gap-3">
              <span className="truncate">{match.home.name} vs {match.away.name}</span>
              <StatusPill live={live} done={done} text={match.status} />
            </DialogTitle>
          </DialogHeader>
          {open && (
            <MatchDetail
              league={match.league}
              eventId={match.id}
              homeName={match.home.name}
              awayName={match.away.name}
              live={live}
            />
          )}
        </DialogContent>
      </Dialog>
    </li>
  );
}

function TeamLine({
  team,
  score,
}: {
  team: { name: string; logo: string; abbr: string };
  score: string | null;
}) {
  return (
    <div className="flex items-center gap-2">
      {team.logo ? (
        <img src={team.logo} alt="" className="h-5 w-5 object-contain" loading="lazy" />
      ) : (
        <span className="inline-block h-5 w-5 rounded bg-muted" />
      )}
      <span className="flex-1 truncate text-sm font-medium">{team.name}</span>
      {score !== null && (
        <span className="font-display text-base font-bold tabular-nums">{score}</span>
      )}
    </div>
  );
}

function StatusPill({ live, done, text }: { live: boolean; done: boolean; text: string }) {
  return (
    <span
      className={cn(
        "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
        live && "bg-primary text-primary-foreground",
        done && "bg-muted text-muted-foreground",
        !live && !done && "bg-secondary text-foreground/70",
      )}
    >
      {live && "● "}
      {text || (done ? "Final" : "Próximo")}
    </span>
  );
}

/* ─────────────────────────── F1 ─────────────────────────── */

function F1Panel() {
  const [open, setOpen] = useState(false);
  const { data, isLoading, isError } = useQuery<F1Resp>({
    queryKey: ["live-f1"],
    queryFn: async () => {
      const r = await fetch("/api/public/live/f1");
      if (!r.ok) throw new Error("network");
      return r.json();
    },
    refetchInterval: 5_000,
    refetchIntervalInBackground: true,
    staleTime: 3_000,
  });

  if (isLoading) return <Loading label="Cargando sesión F1…" />;
  if (isError || !data || !data.session)
    return <Empty label="Sin sesión de F1 disponible." />;

  const s = data.session;
  const ctaLabel = s.isLive ? "Seguir en vivo" : "Ver sesión";

  return (
    <div className="space-y-3">
      <div className="rounded-lg border border-border bg-background p-3">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {s.country} · {s.circuit}
            </div>
            <h3 className="truncate font-display text-lg font-bold">{s.name}</h3>
            <div className="mt-0.5 text-[10px] uppercase tracking-wider text-muted-foreground">
              {new Date(s.start).toLocaleString("es-ES", { dateStyle: "medium", timeStyle: "short" })}
            </div>
          </div>
          <StatusPill live={s.isLive} done={false} text={s.isLive ? "En vivo" : "Próx."} />
        </div>
        <div className="mt-3 flex justify-end">
          <button
            onClick={() => setOpen(true)}
            className={cn(
              "rounded px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider transition",
              s.isLive
                ? "bg-primary text-primary-foreground hover:opacity-90"
                : "border border-border text-foreground hover:bg-secondary",
            )}
          >
            {ctaLabel}
          </button>
        </div>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogDescription className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
              {s.country} · {s.circuit}
            </DialogDescription>
            <DialogTitle className="font-display text-xl flex items-center justify-between gap-3">
              <span className="truncate">{s.name}</span>
              <StatusPill live={s.isLive} done={false} text={s.isLive ? "En vivo" : "Próx."} />
            </DialogTitle>
          </DialogHeader>

          {open && data.standings.length > 0 && <F1Circuit standings={data.standings} />}

          {data.standings.length > 0 && (
            <div>
              <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Posiciones
              </h4>
              <ol className="space-y-1">
                {data.standings.slice(0, 20).map((d) => (
                  <li
                    key={d.driver_number}
                    className="flex items-center gap-2 rounded px-2 py-1.5 text-sm even:bg-secondary/40"
                  >
                    <span className="w-5 text-right font-display text-sm font-bold tabular-nums">
                      {d.position}
                    </span>
                    <span
                      className="h-5 w-1 rounded-sm"
                      style={{ background: d.teamColor }}
                      aria-hidden
                    />
                    <span className="flex-1 truncate font-medium">{d.name}</span>
                    <span className="truncate text-xs text-muted-foreground">{d.team}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {data.events.length > 0 && (
            <div>
              <h4 className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                Relato de carrera
              </h4>
              <ol className="space-y-2 text-xs">
                {data.events.slice(0, 25).map((ev, i) => (
                  <li key={i} className="flex gap-2">
                    <span className="shrink-0 rounded bg-muted px-1.5 py-0.5 font-bold tabular-nums text-muted-foreground">
                      {ev.lap ? `L${ev.lap}` : "—"}
                    </span>
                    <span className="leading-snug">
                      {ev.flag && <span className="mr-1 font-bold">[{ev.flag}]</span>}
                      {ev.message}
                    </span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

/* ─────────────────────────── helpers ─────────────────────────── */

function Loading({ label }: { label: string }) {
  return (
    <div className="py-6 text-center text-xs text-muted-foreground">{label}</div>
  );
}
function Empty({ label }: { label: string }) {
  return (
    <div className="py-6 text-center text-xs text-muted-foreground">{label}</div>
  );
}
