import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { publishLiveNews } from "@/lib/publish-live-news.server";

// Mundial 2026 leagues to monitor (FIFA + qualifiers).
const LEAGUES = [
  "fifa.world",
  "fifa.worldq.uefa",
  "fifa.worldq.conmebol",
  "fifa.worldq.concacaf",
  "fifa.worldq.afc",
  "fifa.worldq.caf",
];

type Snapshot = {
  matchId: string;
  league: string;
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  state: string;
  clock: string;
};

function ymd(d: Date) {
  return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}${String(d.getUTCDate()).padStart(2, "0")}`;
}

async function fetchLiveMatches(): Promise<Snapshot[]> {
  const all: Snapshot[] = [];
  // ESPN defaults to a single UTC day (often yesterday). Query a 3-day window
  // so matches crossing midnight UTC are always seen.
  const now = new Date();
  const dates = `${ymd(new Date(now.getTime() - 24 * 60 * 60_000))}-${ymd(new Date(now.getTime() + 24 * 60 * 60_000))}`;
  await Promise.all(
    LEAGUES.map(async (league) => {
      try {
        const res = await fetch(
          `https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/scoreboard?lang=es&region=es&dates=${dates}`,
          { headers: { "user-agent": "DelDeporte/1.0" } },
        );
        if (!res.ok) return;
        const json = (await res.json()) as any;
        const events: any[] = json.events ?? [];
        for (const e of events) {
          const comp = e.competitions?.[0];
          const status = comp?.status?.type;
          const state = status?.state ?? "pre";
          // Track live, just-kicked-off and just-finished games so we can
          // emit kickoff/fulltime flashes too (not only mid-match events).
          if (state !== "in" && state !== "post") continue;
          const cs = comp?.competitors ?? [];
          const home = cs.find((c: any) => c.homeAway === "home") ?? cs[0];
          const away = cs.find((c: any) => c.homeAway === "away") ?? cs[1];
          all.push({
            matchId: String(e.id),
            league,
            homeName: home?.team?.displayName ?? "Local",
            awayName: away?.team?.displayName ?? "Visitante",
            homeScore: Number(home?.score ?? 0),
            awayScore: Number(away?.score ?? 0),
            state,
            clock: status?.displayClock ?? "",
          });
        }
      } catch (err) {
        console.error("detect-events league failed", league, err);
      }
    }),
  );
  return all;
}

async function fetchMatchKeyEvents(matchId: string, league: string): Promise<
  Array<{ key: string; type: "red_card" | "penalty" | "var"; text: string }>
> {
  try {
    const res = await fetch(
      `https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/summary?event=${matchId}&lang=es&region=es`,
      { headers: { "user-agent": "DelDeporte/1.0" } },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as any;
    const raw: any[] = json.keyEvents ?? json.commentary ?? [];
    const out: Array<{ key: string; type: any; text: string }> = [];
    for (const c of raw) {
      const rawType = String(c.type?.text ?? c.play?.type?.text ?? "").toLowerCase();
      const text = String(c.text ?? c.play?.text ?? "");
      const id = String(c.id ?? c.sequence ?? `${c.time?.displayValue ?? ""}-${text.slice(0, 40)}`);
      if (rawType.includes("red card")) out.push({ key: `red-${id}`, type: "red_card", text });
      else if (rawType.includes("penalty")) out.push({ key: `pen-${id}`, type: "penalty", text });
      else if (rawType.includes("var")) out.push({ key: `var-${id}`, type: "var", text });
    }
    return out;
  } catch {
    return [];
  }
}

const SELF_ORIGIN = "https://project--846ae50b-798c-4b04-8246-0c61e748f57d.lovable.app";

async function triggerBurst(
  type: "goal" | "red_card" | "penalty" | "var",
  context: string,
  count: number,
) {
  try {
    const url = new URL("/api/public/hooks/generate-chat", SELF_ORIGIN);
    await fetch(url.toString(), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: { type, context }, count }),
    });
  } catch (e) {
    console.error("triggerBurst failed", e);
  }
}

async function run() {
  const snaps = await fetchLiveMatches();
  if (snaps.length === 0) return { live: 0, events: 0 };

  // Load previous snapshots
  const ids = snaps.map((s) => s.matchId);
  const { data: prev } = await supabaseAdmin
    .from("match_state" as never)
    .select("*")
    .in("match_id", ids);
  const prevMap = new Map<string, any>(((prev as any[]) ?? []).map((r) => [r.match_id, r]));

  let eventsFired = 0;
  const publishTasks: Promise<unknown>[] = [];

  for (const s of snaps) {
    const p = prevMap.get(s.matchId);
    const prevHome = p?.home_score ?? s.homeScore;
    const prevAway = p?.away_score ?? s.awayScore;
    const prevState = p?.state ?? null;
    const newGoals = !p
      ? 0
      : Math.max(0, s.homeScore - prevHome) + Math.max(0, s.awayScore - prevAway);

    // Upsert state
    await supabaseAdmin
      .from("match_state" as never)
      .upsert({
        match_id: s.matchId,
        league: s.league,
        home_name: s.homeName,
        away_name: s.awayName,
        home_score: s.homeScore,
        away_score: s.awayScore,
        state: s.state,
        clock: s.clock,
        updated_at: new Date().toISOString(),
      } as never);

    // Kickoff: previous state was "pre" (or unknown) and now it's "in".
    if (s.state === "in" && (!p || prevState === "pre")) {
      const { error: dupErr } = await supabaseAdmin
        .from("match_events" as never)
        .insert({
          match_id: s.matchId,
          event_key: `kickoff-${s.matchId}`,
          event_type: "kickoff",
          payload: { snapshot: s } as any,
        } as never);
      if (!dupErr) {
        eventsFired++;
        publishTasks.push(
          publishLiveNews({
            matchId: s.matchId,
            eventType: "kickoff",
            snapshot: {
              matchId: s.matchId,
              homeName: s.homeName,
              awayName: s.awayName,
              homeScore: s.homeScore,
              awayScore: s.awayScore,
              clock: s.clock || "0",
            },
          }),
        );
      }
    }

    // Full time: state transitioned from "in" to "post".
    if (s.state === "post" && prevState === "in") {
      const { error: dupErr } = await supabaseAdmin
        .from("match_events" as never)
        .insert({
          match_id: s.matchId,
          event_key: `fulltime-${s.matchId}-${s.homeScore}-${s.awayScore}`,
          event_type: "fulltime",
          payload: { snapshot: s } as any,
        } as never);
      if (!dupErr) {
        eventsFired++;
        publishTasks.push(
          publishLiveNews({
            matchId: s.matchId,
            eventType: "fulltime",
            snapshot: {
              matchId: s.matchId,
              homeName: s.homeName,
              awayName: s.awayName,
              homeScore: s.homeScore,
              awayScore: s.awayScore,
              clock: s.clock || "90",
            },
          }),
        );
      }
    }

    // Skip mid-match event polling for finished games.
    if (s.state !== "in") continue;

    if (newGoals > 0 && p) {
      const scorer = s.homeScore > prevHome ? s.homeName : s.awayName;
      const eventKey = `goal-${s.homeScore}-${s.awayScore}-${s.clock}`;
      const { error: dupErr } = await supabaseAdmin
        .from("match_events" as never)
        .insert({
          match_id: s.matchId,
          event_key: eventKey,
          event_type: "goal",
          payload: { scorer, snapshot: s } as any,
        } as never);
      if (!dupErr) {
        eventsFired++;
        const context = `GOOOL de ${scorer}! ${s.homeName} ${s.homeScore} - ${s.awayScore} ${s.awayName} (${s.clock}')`;
        // Stagger 3 bursts → ~24 mensajes en segundos para emular ráfaga real
        await triggerBurst("goal", context, 10);
        setTimeout(() => { void triggerBurst("goal", context, 8); }, 5_000);
        setTimeout(() => { void triggerBurst("goal", context, 6); }, 12_000);
        // Publish instant news linked to match
        publishTasks.push(
          publishLiveNews({
            matchId: s.matchId,
            eventType: "goal",
            scorer,
            snapshot: {
              matchId: s.matchId,
              homeName: s.homeName,
              awayName: s.awayName,
              homeScore: s.homeScore,
              awayScore: s.awayScore,
              clock: s.clock,
            },
          }),
        );
      }
    }

    // Check for red/penalty/var via summary endpoint (limit to live games)
    const key = await fetchMatchKeyEvents(s.matchId, s.league);
    for (const ev of key) {
      const { error: dupErr } = await supabaseAdmin
        .from("match_events" as never)
        .insert({
          match_id: s.matchId,
          event_key: ev.key,
          event_type: ev.type,
          payload: { text: ev.text, snapshot: s } as any,
        } as never);
      if (!dupErr) {
        eventsFired++;
        const context = `${s.homeName} vs ${s.awayName} (${s.clock}'): ${ev.text}`;
        await triggerBurst(ev.type, context, ev.type === "var" ? 6 : 8);
        publishTasks.push(
          publishLiveNews({
            matchId: s.matchId,
            eventType: ev.type,
            extra: ev.text,
            snapshot: {
              matchId: s.matchId,
              homeName: s.homeName,
              awayName: s.awayName,
              homeScore: s.homeScore,
              awayScore: s.awayScore,
              clock: s.clock,
            },
          }),
        );
      }
    }
  }

  await Promise.allSettled(publishTasks);
  return { live: snaps.length, events: eventsFired, published: publishTasks.length };
}

export const Route = createFileRoute("/api/public/hooks/detect-events")({
  server: {
    handlers: {
      GET: async () => Response.json({ ok: true, ...(await run()) }),
      POST: async () => Response.json({ ok: true, ...(await run()) }),
    },
  },
});