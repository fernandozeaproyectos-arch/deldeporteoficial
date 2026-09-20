import { createFileRoute } from "@tanstack/react-router";
import process from "node:process";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ALLOWED_LEAGUE_IDS, FINISHED_STATUSES, LIVE_STATUSES } from "@/lib/football";

/**
 * sync-live-football
 *
 * Única puerta hacia API-Football v3. Se ejecuta desde una tarea programada
 * (cada 5 min) y decide por sí misma si corresponde llamar a la API:
 *   - calendario: máx. 2 veces al día (hoy + mañana = 4 solicitudes/día)
 *   - en vivo: solo dentro de la ventana activa (10 min antes del primer
 *     partido hasta 20 min después del último), con intervalo adaptativo
 *     según el presupuesto restante.
 * Presupuesto duro: 95 solicitudes/día, con 5 de margen.
 */

const API = "https://v3.football.api-sports.io";
const DAILY_CAP = 95;
const SAFETY_MARGIN = 5;
const OPERATIONAL_TZ = "America/Mexico_City";

function operationalDay(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  // en-CA => YYYY-MM-DD
  return new Intl.DateTimeFormat("en-CA", { timeZone: OPERATIONAL_TZ }).format(d);
}

type Usage = {
  day: string;
  requests: number;
  remaining: number | null;
  last_live_sync: string | null;
  last_calendar_sync: string | null;
};

async function getUsage(): Promise<Usage> {
  const day = operationalDay();
  const { data } = await supabaseAdmin
    .from("api_football_usage")
    .select("day, requests, remaining, last_live_sync, last_calendar_sync")
    .eq("day", day)
    .maybeSingle();
  if (data) return data as Usage;
  await supabaseAdmin.from("api_football_usage").insert({ day });
  return { day, requests: 0, remaining: null, last_live_sync: null, last_calendar_sync: null };
}

async function saveUsage(day: string, patch: Record<string, unknown>) {
  await supabaseAdmin
    .from("api_football_usage")
    .update({ ...patch, updated_at: new Date().toISOString() })
    .eq("day", day);
}

let usedThisRun = 0;
let remainingHeader: number | null = null;

async function apiGet(path: string, key: string): Promise<any | null> {
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(`${API}${path}`, {
        headers: { "x-apisports-key": key },
      });
      usedThisRun += 1;
      const rem = res.headers.get("x-ratelimit-requests-remaining");
      if (rem != null && rem !== "") remainingHeader = Number(rem);
      if (!res.ok) {
        if (attempt === 0) continue; // un solo reintento controlado
        return { __error: `HTTP ${res.status}` };
      }
      return await res.json();
    } catch (err) {
      if (attempt === 0) continue;
      return { __error: String(err) };
    }
  }
  return null;
}

function mapFixture(item: any) {
  const f = item.fixture ?? {};
  const l = item.league ?? {};
  const t = item.teams ?? {};
  const g = item.goals ?? {};
  return {
    fixture_id: Number(f.id),
    league_id: Number(l.id),
    league_name: String(l.name ?? ""),
    league_logo: l.logo ?? null,
    country: l.country ?? null,
    season: l.season ?? null,
    round: l.round ?? null,
    kickoff_at: new Date((f.timestamp ?? 0) * 1000).toISOString(),
    status_short: String(f.status?.short ?? "NS"),
    status_long: f.status?.long ?? null,
    elapsed: f.status?.elapsed ?? null,
    home_team_id: t.home?.id ?? null,
    home_team_name: String(t.home?.name ?? ""),
    home_team_logo: t.home?.logo ?? null,
    away_team_id: t.away?.id ?? null,
    away_team_name: String(t.away?.name ?? ""),
    away_team_logo: t.away?.logo ?? null,
    home_score: g.home ?? null,
    away_score: g.away ?? null,
    venue: f.venue?.name ?? null,
    updated_at: new Date().toISOString(),
  };
}

async function upsertFixtures(rows: any[]) {
  if (rows.length === 0) return 0;
  const { error } = await supabaseAdmin
    .from("football_fixtures")
    .upsert(rows, { onConflict: "fixture_id" });
  if (error) throw new Error(error.message);
  // Sella una sola vez el instante real de finalización (nunca se reescribe).
  await supabaseAdmin
    .from("football_fixtures")
    .update({ finished_at: new Date().toISOString() })
    .in("fixture_id", rows.map((r) => r.fixture_id))
    .in("status_short", FINISHED_STATUSES)
    .is("finished_at", null);
  return rows.length;
}

function allowed(item: any) {
  return ALLOWED_LEAGUE_IDS.includes(Number(item?.league?.id));
}

/** ¿Hay ventana activa? 10 min antes del primer partido → 20 min después del último. */
async function hasActiveWindow(): Promise<boolean> {
  const now = Date.now();
  const { data } = await supabaseAdmin
    .from("football_fixtures")
    .select("kickoff_at, status_short")
    .gte("kickoff_at", new Date(now - 5 * 3600_000).toISOString())
    .lte("kickoff_at", new Date(now + 3600_000).toISOString());
  for (const row of data ?? []) {
    const ko = new Date(row.kickoff_at).getTime();
    const short = row.status_short as string;
    if (FINISHED_STATUSES.includes(short)) continue;
    if (LIVE_STATUSES.includes(short)) return true;
    if (now >= ko - 10 * 60_000 && now <= ko + 140 * 60_000) return true;
  }
  return false;
}

function liveIntervalMinutes(remaining: number): number {
  if (remaining > 60) return 5;
  if (remaining > 30) return 10;
  return 15;
}

export const Route = createFileRoute("/api/public/hooks/sync-live-football")({
  server: {
    handlers: {
      GET: async () => {
        usedThisRun = 0;
        remainingHeader = null;

        const key = process.env["API_FOOTBALL_KEY"];
        if (!key) {
          return Response.json({
            ok: false,
            skipped: "missing_api_key",
            hint: "Agrega el secreto API_FOOTBALL_KEY para activar la sincronización.",
          });
        }

        const usage = await getUsage();
        const budgetLeft = Math.min(
          DAILY_CAP - usage.requests,
          usage.remaining ?? Number.POSITIVE_INFINITY,
        );
        const actions: string[] = [];

        if (budgetLeft <= SAFETY_MARGIN) {
          await saveUsage(usage.day, { last_error: "daily_budget_reached" , last_error_at: new Date().toISOString() });
          return Response.json({ ok: true, skipped: "daily_budget_reached", requests: usage.requests });
        }

        let lastError: string | null = null;

        // 1) Calendario: hoy + mañana, máximo dos veces al día.
        const calAgeMs = usage.last_calendar_sync
          ? Date.now() - new Date(usage.last_calendar_sync).getTime()
          : Number.POSITIVE_INFINITY;
        if (calAgeMs > 11 * 3600_000 && budgetLeft - usedThisRun > SAFETY_MARGIN + 2) {
          const rows: any[] = [];
          for (const offset of [0, 1]) {
            const json = await apiGet(
              `/fixtures?date=${operationalDay(offset)}&timezone=UTC`,
              key,
            );
            if (!json || json.__error) {
              lastError = json?.__error ?? "calendar_failed";
              continue;
            }
            for (const item of json.response ?? []) {
              if (allowed(item)) rows.push(mapFixture(item));
            }
          }
          if (!lastError || rows.length > 0) {
            await upsertFixtures(rows);
            await saveUsage(usage.day, { last_calendar_sync: new Date().toISOString() });
            actions.push(`calendar:${rows.length}`);
          }
        }

        // 2) Ventana activa: UNA sola consulta con todos los partidos del día
        //    (no `live=all`, que deja de devolver el encuentro al terminar y
        //    dejaba registros congelados en 2H). Así se actualizan en el mismo
        //    proceso próximos, en vivo, descanso, finalizados y suspendidos.
        const liveAgeMin = usage.last_live_sync
          ? (Date.now() - new Date(usage.last_live_sync).getTime()) / 60_000
          : Number.POSITIVE_INFINITY;
        const interval = liveIntervalMinutes(budgetLeft - usedThisRun);
        if (
          budgetLeft - usedThisRun > SAFETY_MARGIN &&
          liveAgeMin >= interval &&
          (await hasActiveWindow())
        ) {
          const json = await apiGet(
            `/fixtures?date=${operationalDay()}&timezone=${encodeURIComponent(OPERATIONAL_TZ)}`,
            key,
          );
          if (!json || json.__error) {
            lastError = json?.__error ?? "live_failed";
          } else {
            const rows = (json.response ?? []).filter(allowed).map(mapFixture);
            await upsertFixtures(rows);
            await saveUsage(usage.day, { last_live_sync: new Date().toISOString() });
            actions.push(`live:${rows.length}`);
          }
        }

        const patch: Record<string, unknown> = {
          requests: usage.requests + usedThisRun,
        };
        if (remainingHeader != null) patch.remaining = remainingHeader;
        if (lastError) {
          patch.last_error = lastError;
          patch.last_error_at = new Date().toISOString();
        }
        await saveUsage(usage.day, patch);

        return Response.json({
          ok: true,
          actions,
          requestsToday: usage.requests + usedThisRun,
          remaining: remainingHeader,
          error: lastError,
        });
      },
    },
  },
});
