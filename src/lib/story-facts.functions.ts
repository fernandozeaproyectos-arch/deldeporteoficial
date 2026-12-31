// Datos de Analytics para una nota de fútbol, leídos en el servidor para que Google los vea en la página.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { StoryFacts } from "./story-facts";

const TTL = 30 * 60_000;
const cache = new Map<string, { at: number; value: StoryFacts | null }>();
/** La nota nunca espera más que esto por los datos: sin ellos se publica igual. */
const BUDGET = 2500;

/** Ligas con calendario público en ESPN (la agenda propia sólo guarda hoy y mañana para cuidar la cuota). */
const ESPN_SLUG: Record<number, string> = {
  262: "mex.1", 140: "esp.1", 39: "eng.1", 2: "uefa.champions", 3: "uefa.europa", 135: "ita.1",
  78: "ger.1", 61: "fra.1", 253: "usa.1", 128: "arg.1", 71: "bra.1", 239: "col.1",
};
type Row = { kickoff_at: string; home_team_name: string; away_team_name: string };
const schedules = new Map<number, { at: number; rows: Promise<Row[]> }>();
/** Partidos por jugar de los próximos 14 días, día por día (ESPN no acepta rangos). */
function espnSchedule(league: number): Promise<Row[]> {
  const slug = ESPN_SLUG[league];
  if (!slug) return Promise.resolve([]);
  const hit = schedules.get(league);
  if (hit && Date.now() - hit.at < TTL) return hit.rows;
  const day = (i: number) => new Date(Date.now() + i * 86_400_000).toISOString().slice(0, 10).replace(/-/g, "");
  const rows = Promise.all(
    Array.from({ length: 14 }, (_, i) =>
      fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard?dates=${day(i)}`, { headers: { "user-agent": "Mozilla/5.0 DelDeporte" }, signal: AbortSignal.timeout(2000) })
        .then((r) => (r.ok ? r.json() : { events: [] }))
        .catch(() => ({ events: [] })),
    ),
  ).then((days) =>
    days.flatMap((d: any) =>
      (d?.events ?? []).flatMap((e: any) => {
        const c = e?.competitions?.[0]?.competitors ?? [];
        const home = c.find((x: any) => x.homeAway === "home")?.team?.displayName;
        const away = c.find((x: any) => x.homeAway === "away")?.team?.displayName;
        return e?.status?.type?.state === "pre" && home && away ? [{ kickoff_at: e.date, home_team_name: home, away_team_name: away }] : [];
      }),
    ),
  );
  schedules.set(league, { at: Date.now(), rows });
  return rows;
}

export const storyFacts = createServerFn({ method: "GET" })
  .validator((d: unknown) =>
    z.object({ title: z.string().max(400), excerpt: z.string().max(1200).nullable().optional(), region: z.string().max(40).nullable() }).parse(d),
  )
  .handler(async ({ data }): Promise<StoryFacts | null> => {
    const { newsLink } = await import("./analytics/news-link");
    const found = newsLink(data, data.region as never);
    if (!found?.clubs.length) return null;
    const [a, b] = found.clubs;
    const key = `${found.league}:${a.id}:${b?.id ?? ""}`;
    const hit = cache.get(key);
    if (hit && Date.now() - hit.at < TTL) return hit.value;
    const work = (async () => {
      const [{ getFootballAnalytics }, { ANALYTICS_LEAGUES }, { clubFacts }] = await Promise.all([
        import("./analytics/football.server"),
        import("./analytics/football"),
        import("./story-facts"),
      ]);
      const analysis = await getFootballAnalytics({ league: found.league, window: 10, venue: "all", teamA: a.id, teamB: b?.id });
      // El calendario de la web tiene los partidos por jugar de todas las ligas; Analytics sólo los cercanos.
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { matchTeam } = await import("./ig-cards");
      const { data: rows } = await (supabaseAdmin as any)
        .from("football_fixtures")
        .select("kickoff_at, home_team_name, away_team_name")
        .eq("league_id", found.league)
        .eq("status_short", "NS")
        .gt("kickoff_at", new Date().toISOString())
        .lte("kickoff_at", new Date(Date.now() + 21 * 86_400_000).toISOString())
        .order("kickoff_at")
        .limit(200);
      const all = [...((rows ?? []) as Row[]), ...(await espnSchedule(found.league))];
      const fixtures = all.flatMap((r) => {
        // Contra todos los equipos de la liga: «Barcelona» es el Barça, no el «Espanyol de Barcelona».
        const pick = (n: string) => found.clubs.find((c) => c.id === matchTeam(n, analysis.teams)?.id);
        const home = pick(r.home_team_name);
        const away = pick(r.away_team_name);
        // El rival con el mismo nombre que usa Analytics, para que no cambie de una nota a otra.
        const named = (n: string) => matchTeam(n, analysis.teams)?.name ?? n;
        return home || away
          ? [{ kickoff_at: r.kickoff_at, home_team_id: home?.id ?? null, away_team_id: away?.id ?? null, home_team_name: home?.name ?? named(r.home_team_name), away_team_name: away?.name ?? named(r.away_team_name) }]
          : [];
      });
      const upcoming = [...analysis.upcoming, ...fixtures];
      const clubs = [
        clubFacts(a, analysis.a?.summary, analysis.power, upcoming),
        b ? clubFacts(b, analysis.b?.summary, analysis.power, upcoming) : null,
      ].filter((c) => c !== null);
      const leagueName = ANALYTICS_LEAGUES.find((l) => l.id === found.league)?.name ?? "";
      return clubs.length ? { league: found.league, leagueName, clubs } : null;
    })();
    const value = await Promise.race([
      work.catch(() => null),
      new Promise<null>((ok) => setTimeout(() => ok(null), BUDGET)),
    ]);
    // Un fallo o una espera agotada se reintenta en la siguiente visita; un resultado se guarda.
    if (value) cache.set(key, { at: Date.now(), value });
    else work.then((v) => v && cache.set(key, { at: Date.now(), value: v })).catch(() => {});
    return value;
  });
