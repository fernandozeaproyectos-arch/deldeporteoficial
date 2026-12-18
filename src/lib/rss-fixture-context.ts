/** Un nombre compartido (Real, Manchester...) no identifica a dos equipos. */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}
function teamWords(name: string): string[] {
  return normalize(name)
    .split(" ")
    .filter((w) => w.length >= 3 && !["club", "futbol", "football", "del"].includes(w));
}
export function bothFixtureTeamsMentioned(text: string, home: string, away: string): boolean {
  const words = new Set(teamWords(text));
  const h = teamWords(home),
    a = teamWords(away);
  const uniqueHome = h.filter((w) => !a.includes(w));
  const uniqueAway = a.filter((w) => !h.includes(w));
  const aliases = (name: string) => {
    const t = normalize(name);
    if (/\bguadalajara\b/.test(t)) return ["chivas"];
    if (/\bbarcelona\b/.test(t)) return ["barca"];
    return [];
  };
  const homeHit = [...uniqueHome, ...aliases(home)]
    .filter((w) => ![...a, ...aliases(away)].includes(w))
    .some((w) => words.has(w));
  const awayHit = [...uniqueAway, ...aliases(away)]
    .filter((w) => ![...h, ...aliases(home)].includes(w))
    .some((w) => words.has(w));
  return homeHit && awayHit;
}
export interface CalendarFixture {
  kickoff_at: string;
  status_short: string;
  home_team_name: string;
  away_team_name: string;
}
export function nearestEditorialFixture(
  text: string,
  fixtures: CalendarFixture[],
  kind: string,
  now = Date.now(),
) {
  const matches = fixtures.filter(
    (f) =>
      Number.isFinite(Date.parse(f.kickoff_at)) &&
      bothFixtureTeamsMentioned(text, f.home_team_name, f.away_team_name),
  );
  const preferred = (f: CalendarFixture) =>
    kind === "resultado"
      ? /^(FT|AET|PEN|AWD|WO)$/i.test(f.status_short)
      : kind === "previa"
        ? /^(NS|TBD)$/i.test(f.status_short)
        : true;
  matches.sort(
    (a, b) =>
      Number(preferred(b)) - Number(preferred(a)) ||
      Math.abs(Date.parse(a.kickoff_at) - now) - Math.abs(Date.parse(b.kickoff_at) - now),
  );
  return matches[0] ?? null;
}
