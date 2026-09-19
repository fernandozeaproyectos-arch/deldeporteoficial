import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";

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

type Resp = { matches: Match[]; updatedAt: string };

export function ScoreBar() {
  const { data, isLoading } = useQuery<Resp>({
    queryKey: ["scorebar"],
    queryFn: async () => {
      const r = await fetch("/api/public/live/football?group=futbol");
      if (!r.ok) throw new Error("network");
      return r.json();
    },
    refetchInterval: 3_000,
    refetchIntervalInBackground: true,
    staleTime: 1_000,
  });

  const matches = (data?.matches ?? []).slice(0, 20);
  const activeMatches = matches.filter((match) => match.state === "in");

  return (
    <div className="border-y border-border bg-card">
      <div className="mx-auto flex max-w-[1400px] items-stretch">
        <div className="hidden md:flex shrink-0 items-center gap-2 border-r border-border bg-primary px-4 text-[11px] font-bold uppercase tracking-widest text-primary-foreground">
          <span className="relative flex h-2 w-2">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-white opacity-75" />
            <span className="relative inline-flex h-2 w-2 rounded-full bg-white" />
          </span>
          En vivo
        </div>

        <div className="min-w-0 flex-1 overflow-x-auto">
          <div className="flex items-stretch divide-x divide-border">
            {isLoading && (
              <div className="px-4 py-2.5 text-xs text-muted-foreground">Cargando marcadores…</div>
            )}
            {!isLoading && activeMatches.length === 0 && (
              <div className="px-4 py-2.5 text-xs text-muted-foreground">
                No hay eventos en vivo en este momento
              </div>
            )}
            {activeMatches.map((m) => (
              <ScoreCell key={`${m.league}-${m.id}`} match={m} />
            ))}
          </div>
        </div>

        <Link
          to="/en-vivo"
          aria-label="Ver todos los eventos en vivo"
          className="flex shrink-0 items-center border-l border-border px-3 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground hover:text-primary"
        >
          Ver todo →
        </Link>
      </div>
    </div>
  );
}

function ScoreCell({ match: m }: { match: Match }) {
  const live = m.state === "in";
  const done = m.state === "post";
  const showScore = live || done;
  return (
    <div className="shrink-0 px-3 py-1.5 min-w-[180px]">
      <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
        <span className="truncate">{m.leagueName.replace(/Spanish |English |Italian |German |French /i, "")}</span>
        <span className={live ? "font-bold text-primary" : ""}>
          {live ? `● ${m.clock || "EN VIVO"}` : done ? "FIN" : m.status.slice(0, 8)}
        </span>
      </div>
      <Row team={m.home} score={showScore ? m.home.score : null} />
      <Row team={m.away} score={showScore ? m.away.score : null} />
    </div>
  );
}

function Row({
  team,
  score,
}: {
  team: { name: string; abbr: string; logo: string };
  score: string | null;
}) {
  return (
    <div className="flex items-center gap-1.5 text-xs leading-snug">
      {team.logo ? (
        <img src={team.logo} alt="" className="h-4 w-4 object-contain" loading="lazy" />
      ) : (
        <span className="inline-block h-4 w-4 rounded-sm bg-muted" />
      )}
      <span className="flex-1 truncate font-medium">{team.abbr || team.name}</span>
      {score !== null && <span className="font-display font-bold tabular-nums">{score}</span>}
    </div>
  );
}
