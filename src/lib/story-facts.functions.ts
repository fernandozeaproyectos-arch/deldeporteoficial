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
      const clubs = [
        clubFacts(a, analysis.a?.summary, analysis.power, analysis.upcoming),
        b ? clubFacts(b, analysis.b?.summary, analysis.power, analysis.upcoming) : null,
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
