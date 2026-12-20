/** Match ESPN events to the EXISTING API-Football rows without guessing IDs or results. */
export type FallbackFixture = {
  fixture_id: number;
  league_id: number;
  kickoff_at: string;
  home_team_name: string;
  away_team_name: string;
  status_short: string;
  elapsed: number | null;
  updated_at: string;
};

export type FallbackUpdate = {
  fixture: FallbackFixture;
  patch: {
    status_short: string;
    status_long: string;
    elapsed: number | null;
    home_score: number;
    away_score: number;
    updated_at: string;
    finished_at?: string;
  };
};

const ALIASES: Record<number, Record<string, string>> = {
  39: { ipswich: "ipswichtown", manunited: "manchesterunited" },
  78: { "1899hoffenheim": "hoffenheim", tsghoffenheim: "hoffenheim", "1fcunionberlin": "unionberlin" },
  140: { atleticodemadrid: "atleticomadrid", deportivolacoruna: "deportivo" },
};

function normalized(value: unknown, leagueId: number): string {
  if (typeof value !== "string") return "";
  const key = value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]/g, "");
  return ALIASES[leagueId]?.[key] ?? key;
}

function matchesTeam(name: string, team: any, leagueId: number): boolean {
  const key = normalized(name, leagueId);
  return !!key && [team?.displayName, team?.shortDisplayName, team?.name, team?.location]
    .some((candidate) => normalized(candidate, leagueId) === key);
}

const LIVE_TYPES: Record<string, string> = {
  STATUS_FIRST_HALF: "1H",
  STATUS_HALFTIME: "HT",
  STATUS_HALF_TIME: "HT",
  STATUS_SECOND_HALF: "2H",
  STATUS_EXTRA_TIME: "ET",
  STATUS_EXTRA_TIME_HALFTIME: "BT",
  STATUS_PENALTY_SHOOTOUT: "P",
};
const FINAL_TYPES: Record<string, string> = {
  STATUS_FULL_TIME: "FT",
  STATUS_FINAL: "FT",
  STATUS_FINAL_AET: "AET",
  STATUS_FINAL_PEN: "PEN",
};
const PHASE: Record<string, number> = { NS: 0, "1H": 1, HT: 2, "2H": 3, ET: 4, BT: 5, P: 6 };

function score(value: unknown): number | null {
  if (!(typeof value === "number" || (typeof value === "string" && /^\d+$/.test(value)))) return null;
  const n = Number(value);
  return Number.isInteger(n) && n >= 0 && n <= 99 ? n : null;
}

function matchEvent(f: FallbackFixture, e: any): boolean {
  const competition = e?.competitions?.[0];
  const start = Date.parse(competition?.date ?? e?.date ?? "");
  const kickoff = Date.parse(f.kickoff_at);
  if (!Number.isFinite(start) || !Number.isFinite(kickoff) || Math.abs(start - kickoff) > 5 * 60_000) return false;
  const teams = competition?.competitors ?? [];
  const home = teams.filter((t: any) => t.homeAway === "home");
  const away = teams.filter((t: any) => t.homeAway === "away");
  return home.length === 1 && away.length === 1 &&
    matchesTeam(f.home_team_name, home[0].team, f.league_id) &&
    matchesTeam(f.away_team_name, away[0].team, f.league_id);
}

export function reconcileEspnFixtures(fixtures: FallbackFixture[], events: unknown[], observedAt: number): FallbackUpdate[] {
  const updated_at = new Date(observedAt).toISOString();
  return fixtures.flatMap((fixture) => {
    const matches = events.filter((event) => matchEvent(fixture, event));
    if (matches.length !== 1 || fixtures.filter((f) => matchEvent(f, matches[0])).length !== 1) return [];
    const event = matches[0] as any;
    const competition = event.competitions[0];
    const status = competition.status ?? event.status;
    const type = status?.type;
    if (Date.parse(fixture.kickoff_at) > observedAt + 60_000) return [];
    const finalStatus = type?.state === "post" && type?.completed === true ? FINAL_TYPES[type.name] : undefined;
    const liveStatus = type?.state === "in" && type?.completed === false ? LIVE_TYPES[type.name] : undefined;
    const status_short = finalStatus ?? liveStatus;
    if (!status_short) return [];
    // A final reported implausibly before regulation time is left for confirmation.
    if (finalStatus && observedAt - Date.parse(fixture.kickoff_at) < 60 * 60_000) return [];
    const home = competition.competitors.find((t: any) => t.homeAway === "home");
    const away = competition.competitors.find((t: any) => t.homeAway === "away");
    const home_score = score(home?.score), away_score = score(away?.score);
    if (home_score === null || away_score === null) return [];
    const clock = typeof status?.displayClock === "string" ? status.displayClock.match(/^(\d{1,3})['’](?:\+\d+['’])?$/) : null;
    const elapsed = clock ? Number(clock[1]) : status_short === "HT" ? 45 : null;
    // Reject a backup whose period or minute is behind the last confirmed observation.
    if (!finalStatus && (PHASE[status_short] < (PHASE[fixture.status_short] ?? 0) ||
      (elapsed !== null && fixture.elapsed !== null && elapsed + 2 < fixture.elapsed))) return [];
    return [{
      fixture,
      patch: {
        status_short,
        status_long: "ESPN: " + (type?.description ?? status_short),
        elapsed,
        home_score,
        away_score,
        updated_at,
        ...(finalStatus ? { finished_at: updated_at } : {}),
      },
    }];
  });
}
