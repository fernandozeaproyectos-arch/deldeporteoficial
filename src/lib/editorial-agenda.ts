import { editorialText } from "./editorial-policy";
import { coverageAngle, type CoverageAngle } from "./rss-editorial-engine.server";

export interface AgendaFixture {
  fixture_id: number;
  home_team_name: string;
  away_team_name: string;
  league_name?: string;
  league_id?: number;
  kickoff_at: string;
  status_short: string;
}
export interface CoverageTask {
  fixtureId: number;
  home: string;
  away: string;
  kickoffAt: string;
  angle: CoverageAngle;
}
const CLUB = /\b(club america|america|chivas|guadalajara|real madrid|barcelona|barca)\b/;
const FINISHED = new Set(["FT", "AET", "PEN"]);
function teamMention(text: string, name: string): boolean {
  const full = editorialText(name);
  return (
    text.includes(full) ||
    full
      .split(" ")
      .filter((t) => t.length >= 5 && !["futbol", "united", "club"].includes(t))
      .some((t) => text.split(" ").includes(t))
  );
}
/** Agenda independiente de la captación: registrar huecos, nunca inventar contenido para llenarlos. */
export function coverageAgenda(
  fixtures: AgendaFixture[],
  articles: { title: string; excerpt?: string | null; published_at?: string | null }[],
  now = Date.now(),
): CoverageTask[] {
  const tasks: CoverageTask[] = [];
  for (const fixture of fixtures) {
    const kickoff = Date.parse(fixture.kickoff_at);
    if (!Number.isFinite(kickoff) || kickoff < now - 24 * 3600_000 || kickoff > now + 24 * 3600_000)
      continue;
    const teams = editorialText(`${fixture.home_team_name} ${fixture.away_team_name}`);
    if (
      !CLUB.test(teams) &&
      fixture.league_id !== 2 &&
      !/\b(champions league|liga de campeones)\b/.test(editorialText(fixture.league_name ?? ""))
    )
      continue;
    const angles: CoverageAngle[] =
      kickoff > now && fixture.status_short === "NS"
        ? ["previa"]
        : FINISHED.has(fixture.status_short)
          ? ["resultado", "analisis", "figuras", "claves", "consecuencias"]
          : [];
    for (const angle of angles) {
      const covered = articles.some((article) => {
        const published = Date.parse(article.published_at ?? "");
        if (!Number.isFinite(published) || published < kickoff - 24 * 3600_000 || published > now)
          return false;
        const text = editorialText(`${article.title} ${article.excerpt ?? ""}`);
        return (
          teamMention(text, fixture.home_team_name) &&
          teamMention(text, fixture.away_team_name) &&
          coverageAngle(text) === angle
        );
      });
      if (!covered)
        tasks.push({
          fixtureId: fixture.fixture_id,
          home: fixture.home_team_name,
          away: fixture.away_team_name,
          kickoffAt: fixture.kickoff_at,
          angle,
        });
    }
  }
  return tasks;
}
/** Promover únicamente una nota que ya contiene el ángulo pendiente y ambos equipos. */
export function agendaMatch(text: string, tasks: CoverageTask[]): boolean {
  const normalized = editorialText(text);
  return tasks.some(
    (task) =>
      teamMention(normalized, task.home) &&
      teamMention(normalized, task.away) &&
      coverageAngle(normalized) === task.angle,
  );
}
