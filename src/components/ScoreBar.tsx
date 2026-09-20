import { Link } from "@tanstack/react-router";
import { useFixtures } from "./FootballFixtures";
import { type Fixture, formatKickoff, isFinished, isLive, useUserTimeZone } from "@/lib/football";

export function ScoreBar() {
  const { data, isLoading } = useFixtures("live");
  const tz = useUserTimeZone();
  const fixtures = data ?? [];
  const liveOnes = fixtures.filter(isLive).slice(0, 3);
  const next = fixtures
    .filter((f) => !isLive(f) && !isFinished(f))
    .sort((a, b) => a.kickoff_at.localeCompare(b.kickoff_at))[0];

  if (!isLoading && liveOnes.length === 0 && !next) {
    return (
      <div className="border-y border-border bg-card">
        <div className="mx-auto max-w-[1400px] px-4 py-2.5 text-xs text-muted-foreground">
          No hay eventos en vivo en este momento
        </div>
      </div>
    );
  }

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
            {!isLoading && liveOnes.length === 0 && next && (
              <div className="px-4 py-2.5 text-xs text-muted-foreground">
                Próximo: <span className="font-semibold text-foreground">{next.home_team_name} vs {next.away_team_name}</span>
                {tz && <> · {formatKickoff(next.kickoff_at, tz)} · Hora local</>}
              </div>
            )}
            {liveOnes.map((f) => (
              <ScoreCell key={f.fixture_id} fixture={f} />
            ))}
          </div>
        </div>

        <Link
          to={liveOnes.length > 0 ? "/en-vivo" : "/calendario"}
          aria-label={liveOnes.length > 0 ? "Ver todos los partidos en vivo" : "Ver el calendario"}
          className="flex shrink-0 items-center border-l border-border px-3 text-[11px] font-semibold uppercase tracking-widest text-muted-foreground hover:text-primary"
        >
          {liveOnes.length > 0 ? "Ver todos →" : "Calendario →"}
        </Link>
      </div>
    </div>
  );
}

function ScoreCell({ fixture: f }: { fixture: Fixture }) {
  return (
    <div className="shrink-0 px-3 py-1.5 min-w-[180px]">
      <div className="flex items-center justify-between gap-2 text-[10px] uppercase tracking-wider text-muted-foreground">
        <span className="truncate">{f.league_name}</span>
        <span className="font-bold text-red-600">
          ● {f.status_short === "HT" ? "MT" : `${f.elapsed ?? ""}'`}
        </span>
      </div>
      <Row name={f.home_team_name} logo={f.home_team_logo} score={f.home_score} />
      <Row name={f.away_team_name} logo={f.away_team_logo} score={f.away_score} />
    </div>
  );
}

function Row({
  name,
  logo,
  score,
}: {
  name: string;
  logo: string | null;
  score: number | null;
}) {
  return (
    <div className="flex items-center gap-1.5 text-xs leading-snug">
      {logo ? (
        <img src={logo} alt="" className="h-4 w-4 object-contain" loading="lazy" />
      ) : (
        <span className="inline-block h-4 w-4 rounded-sm bg-muted" />
      )}
      <span className="flex-1 truncate font-medium">{name}</span>
      {score !== null && <span className="font-display font-bold tabular-nums">{score}</span>}
    </div>
  );
}
