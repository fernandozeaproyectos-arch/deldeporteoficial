// Datos de Analytics para una nota de fútbol, leídos en el servidor para que Google los vea en la página.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { StoryFacts } from "./story-facts";

const TTL = 30 * 60_000;
const cache = new Map<string, { at: number; value: StoryFacts | null }>();
/** La nota nunca espera más que esto por los datos: sin ellos se publica igual. */
const BUDGET = 2500;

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
      const fixtures = ((rows ?? []) as { kickoff_at: string; home_team_name: string; away_team_name: string }[]).flatMap((r) => {
        // Contra todos los equipos de la liga: «Barcelona» es el Barça, no el «Espanyol de Barcelona».
        const pick = (n: string) => found.clubs.find((c) => c.id === matchTeam(n, analysis.teams)?.id);
        const home = pick(r.home_team_name);
        const away = pick(r.away_team_name);
        return home || away
          ? [{ kickoff_at: r.kickoff_at, home_team_id: home?.id ?? null, away_team_id: away?.id ?? null, home_team_name: home?.name ?? r.home_team_name, away_team_name: away?.name ?? r.away_team_name }]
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
