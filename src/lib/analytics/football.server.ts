import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { buildAnalysis, type AnalysisFilters, type Match } from "./football";

const FIELDS =
  "fixture_id,league_id,season,kickoff_at,status_short,home_team_id,away_team_id,home_team_name,away_team_name,home_score,away_score,updated_at";
const TTL = 5 * 60_000,
  PAGE = 500,
  MAX_ROWS = 2500;
const cache = new Map<number, { until: number; rows: Match[]; truncated: boolean }>();
const pending = new Map<number, Promise<{ rows: Match[]; truncated: boolean }>>();

function publicClient() {
  const url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) throw Error("Datos deportivos no configurados");
  return createClient<Database>(url, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers, signal: AbortSignal.timeout(8000) });
      },
    },
  });
}
async function readLeague(league: number) {
  const now = Date.now(),
    stored = cache.get(league);
  if (stored && stored.until > now) return stored;
  const existing = pending.get(league);
  if (existing) return existing;
  const promise = (async () => {
    const db = publicClient();
    const rows: Match[] = [];
    // Only recent regulation results, bounded range; no provider calls or DB writes.
    const since = new Date(now - 400 * 86_400_000).toISOString(),
      until = new Date(now + 14 * 86_400_000).toISOString();
    for (let offset = 0; offset < MAX_ROWS; offset += PAGE) {
      const { data, error } = await db
        .from("football_fixtures")
        .select(FIELDS)
        .eq("league_id", league)
        .in("status_short", ["FT", "NS"])
        .gte("kickoff_at", since)
        .lte("kickoff_at", until)
        .order("kickoff_at", { ascending: false })
        .order("fixture_id", { ascending: false })
        .range(offset, offset + PAGE - 1);
      if (error) throw Error("No se pudo leer el historial deportivo");
      rows.push(...(data ?? []));
      if ((data ?? []).length < PAGE) break;
    }
    const result = { rows, truncated: rows.length >= MAX_ROWS, until: Date.now() + TTL };
    cache.set(league, result);
    return result;
  })();
  pending.set(league, promise);
  try {
    return await promise;
  } finally {
    pending.delete(league);
  }
}
export async function getFootballAnalytics(filters: AnalysisFilters) {
  const snapshot = await readLeague(filters.league);
  return buildAnalysis(snapshot.rows, filters, Date.now(), snapshot.truncated);
}
