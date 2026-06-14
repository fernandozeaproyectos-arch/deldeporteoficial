import { createFileRoute } from "@tanstack/react-router";

// ESPN public scoreboard. Free, no key required.
const LEAGUE_GROUPS: Record<string, string[]> = {
  "mundial-2026": [
    "fifa.world",
    "fifa.worldq.uefa",
    "fifa.worldq.conmebol",
    "fifa.worldq.concacaf",
    "fifa.worldq.afc",
    "fifa.worldq.caf",
  ],
  futbol: [
    "esp.1",
    "eng.1",
    "ita.1",
    "ger.1",
    "fra.1",
    "uefa.europa",
    "conmebol.libertadores",
    "usa.1",
    "mex.1",
  ],
};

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

function ymd(d: Date) {
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
}

async function fetchLeague(league: string): Promise<Match[]> {
  try {
    // ESPN defaults to a single day (often yesterday in UTC). Query a 3-day
    // window (yesterday → tomorrow UTC) so we always catch live matches that
    // started on a date boundary.
    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    const dates = `${ymd(yesterday)}-${ymd(tomorrow)}`;
    const url = `https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/scoreboard?lang=es&region=es&dates=${dates}`;
    const res = await fetch(url, {
      headers: { "user-agent": "DelDeporte/1.0", "Accept-Language": "es-ES,es;q=0.9" },
    });
    if (!res.ok) return [];
    const json = (await res.json()) as any;
    const leagueName = json.leagues?.[0]?.name ?? league;
    const events: any[] = json.events ?? [];
    return events.map((e) => {
      const comp = e.competitions?.[0];
      const competitors = comp?.competitors ?? [];
      const home = competitors.find((c: any) => c.homeAway === "home") ?? competitors[0];
      const away = competitors.find((c: any) => c.homeAway === "away") ?? competitors[1];
      const status = comp?.status?.type;
      return {
        id: String(e.id),
        league,
        leagueName,
        status: status?.shortDetail ?? "",
        state: (status?.state ?? "pre") as "in" | "pre" | "post",
        clock: status?.displayClock ?? "",
        date: e.date,
        home: {
          name: home?.team?.displayName ?? "—",
          abbr: home?.team?.abbreviation ?? "",
          score: home?.score ?? "0",
          logo: home?.team?.logo ?? "",
        },
        away: {
          name: away?.team?.displayName ?? "—",
          abbr: away?.team?.abbreviation ?? "",
          score: away?.score ?? "0",
          logo: away?.team?.logo ?? "",
        },
      } as Match;
    });
  } catch (err) {
    console.error(`[live/football] ${league} failed`, err);
    return [];
  }
}

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
  "Cache-Control": "public, max-age=2",
};

export const Route = createFileRoute("/api/public/live/football")({
  server: {
    handlers: {
      OPTIONS: async () => new Response(null, { status: 204, headers: CORS }),
      GET: async ({ request }) => {
        const url = new URL(request.url);
        const group = url.searchParams.get("group") ?? "all";
        const leagues =
          group === "all"
            ? Array.from(new Set([...LEAGUE_GROUPS["mundial-2026"], ...LEAGUE_GROUPS.futbol]))
            : LEAGUE_GROUPS[group] ?? LEAGUE_GROUPS.futbol;

        const results = await Promise.all(leagues.map(fetchLeague));
        const all = results.flat();

        // Sort: live first, then upcoming (soonest), then finished (most recent)
        all.sort((a, b) => {
          const order = (s: string) => (s === "in" ? 0 : s === "pre" ? 1 : 2);
          if (order(a.state) !== order(b.state)) return order(a.state) - order(b.state);
          return a.date.localeCompare(b.date);
        });

        return new Response(
          JSON.stringify({ matches: all.slice(0, 30), updatedAt: new Date().toISOString() }),
          { headers: { "content-type": "application/json", ...CORS } },
        );
      },
    },
  },
});
