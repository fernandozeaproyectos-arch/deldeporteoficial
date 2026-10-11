import { createFileRoute } from "@tanstack/react-router";
import process from "node:process";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ALLOWED_LEAGUE_IDS, FINISHED_STATUSES, LIVE_STATUSES, TOP_LEAGUE_IDS } from "@/lib/football";

/**
 * sync-live-football
 *
 * Única puerta hacia API-Football v3. La ejecuta un cron cada 5 minutos y
 * decide SOLO con datos de Supabase si corresponde llamar al proveedor:
 *
 *   - Agenda: UNA consulta al día (importa todos los partidos de la fecha).
 *   - Actualización: solo si existe un partido a 10 min de empezar, en curso
 *     o pendiente de confirmarse como finalizado. Una única consulta agrupada
 *     para todos ellos (nunca una por partido o por liga).
 *   - Intervalos: 5 min con ligas prioritarias, 10 min con ligas secundarias,
 *     15 min cuando quedan menos de 10 consultas.
 *   - Sin reintentos inmediatos: si falla, se espera al siguiente ciclo.
 *
 * Presupuesto: 100 consultas diarias como tope duro, 90 para actualizar
 * marcadores y 10 reservadas para agenda, pruebas y sincronizaciones manuales.
 * El contador se reinicia con el día UTC.
 */

const API = "https://v3.football.api-sports.io";
const TOTAL_CAP = 100;
const UPDATE_CAP = 90;
const LOW_BUDGET = 10;
const OPERATIONAL_TZ = "America/Mexico_City";

function operationalDay(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86_400_000);
  return new Intl.DateTimeFormat("en-CA", { timeZone: OPERATIONAL_TZ }).format(d);
}

function utcDay(): string {
  return new Date().toISOString().slice(0, 10);
}

type Usage = {
  day: string;
  requests: number;
  update_requests: number;
  remaining: number | null;
  last_live_sync: string | null;
  last_calendar_sync: string | null;
  next_allowed_at: string | null;
};

async function getUsage(): Promise<Usage> {
  const day = utcDay();
  const { data } = await supabaseAdmin
    .from("api_football_usage")
    .select("day, requests, update_requests, remaining, last_live_sync, last_calendar_sync, next_allowed_at")
    .eq("day", day)
    .maybeSingle();
  if (data) return data as unknown as Usage;
  await supabaseAdmin.from("api_football_usage").insert({ day });
  return {
    day,
    requests: 0,
    update_requests: 0,
    remaining: null,
    last_live_sync: null,
    last_calendar_sync: null,
    next_allowed_at: null,
  };
}

/** Reserva atómica de una consulta. Devuelve false si se alcanzó el tope. */
async function reserve(kind: "update" | "calendar"): Promise<boolean> {
  const { data, error } = await (supabaseAdmin as any).rpc("sports_api_reserve", {
    _kind: kind,
    _total_cap: TOTAL_CAP,
    _update_cap: UPDATE_CAP,
  });
  if (error) return false;
  return data === true;
}

async function record(patch: {
  result: string;
  nextAllowedAt?: string | null;
  remaining?: number | null;
  calendar?: boolean;
  live?: boolean;
}) {
  await (supabaseAdmin as any).rpc("sports_api_record", {
    _result: patch.result,
    _next_allowed_at: patch.nextAllowedAt ?? null,
    _remaining: patch.remaining ?? null,
    _calendar: patch.calendar ?? false,
    _live: patch.live ?? false,
  });
}

let remainingHeader: number | null = null;

/** Una sola llamada, sin reintentos: si falla se espera al siguiente ciclo. */
async function apiGet(path: string, key: string): Promise<any> {
  try {
    const res = await fetch(`${API}${path}`, { headers: { "x-apisports-key": key } });
    const rem = res.headers.get("x-ratelimit-requests-remaining");
    if (rem != null && rem !== "") remainingHeader = Number(rem);
    if (!res.ok) return { __error: `HTTP ${res.status}` };
    const json = await res.json();
    // La API responde 200 con `errors` cuando hay problema de plan o cuota:
    // se trata como error para no registrar un "ok:0" engañoso.
    const errs = json?.errors;
    const hasErrors = Array.isArray(errs) ? errs.length > 0 : errs && Object.keys(errs).length > 0;
    if (hasErrors) return { __error: `api:${JSON.stringify(errs).slice(0, 120)}` };
    return json;
  } catch (err) {
    return { __error: String(err) };
  }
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
  // finished_at se sella UNA sola vez y solo cuando la API confirma el final.
  await supabaseAdmin
    .from("football_fixtures")
    .update({ finished_at: new Date().toISOString() })
    .in("fixture_id", rows.map((r) => r.fixture_id))
    .in("status_short", FINISHED_STATUSES)
    .is("finished_at", null);
  return rows.length;
}

/** Excluye femenil, Expansión MX, juveniles y amistosos además del filtro por liga. */
const EXCLUDED_NAME = /(femen|women|expansi[oó]n|sub-?\s?\d{2}|u\s?1[5-9]|u\s?2[0-3]|youth|friendl|amistos|reserve)/i;

function allowed(item: any) {
  const l = item?.league ?? {};
  if (!ALLOWED_LEAGUE_IDS.includes(Number(l.id))) return false;
  const label = `${l.name ?? ""} ${l.round ?? ""} ${item?.teams?.home?.name ?? ""} ${item?.teams?.away?.name ?? ""}`;
  return !EXCLUDED_NAME.test(label);
}

type Relevance = { relevant: boolean; top: boolean };

/**
 * ¿Hay algo que actualizar? Se decide EXCLUSIVAMENTE con Supabase:
 * partidos en curso, a 10 min de empezar (hasta 30 min de tolerancia) o
 * activos pendientes de confirmarse como finalizados.
 */
async function relevance(): Promise<Relevance> {
  const now = Date.now();
  const { data } = await supabaseAdmin
    .from("football_fixtures")
    .select("league_id, kickoff_at, status_short")
    .gte("kickoff_at", new Date(now - 6 * 3600_000).toISOString())
    .lte("kickoff_at", new Date(now + 3600_000).toISOString());

  let relevant = false;
  let top = false;
  for (const row of data ?? []) {
    const short = row.status_short as string;
    if (FINISHED_STATUSES.includes(short)) continue;
    const ko = new Date(row.kickoff_at).getTime();
    const active =
      LIVE_STATUSES.includes(short) ||
      // NS: desde 10 min antes y hasta 3 h después, para confirmar el arranque
      // o el aplazamiento sin dejar el partido congelado.
      (short === "NS" && now >= ko - 10 * 60_000 && now <= ko + 180 * 60_000);
    if (!active) continue;
    relevant = true;
    if (TOP_LEAGUE_IDS.includes(Number(row.league_id))) top = true;
  }
  return { relevant, top };
}

function intervalMinutes(top: boolean, updatesLeft: number): number {
  if (updatesLeft < LOW_BUDGET) return 15;
  return top ? 5 : 10;
}

export const Route = createFileRoute("/api/public/hooks/sync-live-football")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        remainingHeader = null;
        const force = new URL(request.url).searchParams.get("force") === "1";

        const key = process.env["API_FOOTBALL_KEY"];
        if (!key) {
          return Response.json({ ok: false, skipped: "missing_api_key" });
        }

        const usage = await getUsage();
        const actions: string[] = [];
        const totalLeft = TOTAL_CAP - usage.requests;
        const updatesLeft = UPDATE_CAP - (usage.update_requests ?? 0);

        if (totalLeft <= 0) {
          await record({ result: "tope_diario_alcanzado" });
          return Response.json({ ok: true, skipped: "daily_cap_reached", requests: usage.requests });
        }

        // 1) Agenda: hoy y los dos días siguientes (hora de México), una vez por día local.
        const calendarDone =
          usage.last_calendar_sync &&
          new Intl.DateTimeFormat("en-CA", { timeZone: OPERATIONAL_TZ }).format(new Date(usage.last_calendar_sync)) ===
            operationalDay();
        if (!calendarDone || force) {
          let total = 0;
          let failed = false;
          for (const off of [0, 1, 2]) {
            if (!(await reserve("calendar"))) { failed = true; break; }
            const json = await apiGet(`/fixtures?date=${operationalDay(off)}&timezone=${encodeURIComponent(OPERATIONAL_TZ)}`, key);
            if (json?.__error) {
              await record({ result: `agenda_error:${json.__error}`, remaining: remainingHeader });
              failed = true;
              break;
            }
            const rows = (json.response ?? []).filter(allowed).map(mapFixture);
            await upsertFixtures(rows);
            total += rows.length;
          }
          if (!failed) {
            await record({ result: `agenda_ok:${total}`, remaining: remainingHeader, calendar: true });
            actions.push(`calendar:${total}`);
          }
        }

        // 1b) Tablas de posiciones: cada 6 horas, una consulta por liga.
        actions.push(...(await syncStandings(key)));

        // 2) Actualización de marcadores: solo si Supabase dice que hace falta.
        const { relevant, top } = await relevance();
        if (!relevant && !force) {
          await record({ result: "sin_partidos_relevantes" });
          return Response.json({ ok: true, actions, skipped: "no_relevant_fixtures" });
        }

        const wait = intervalMinutes(top, updatesLeft);
        const nextAllowed = usage.next_allowed_at ? new Date(usage.next_allowed_at).getTime() : 0;
        if (!force && Date.now() < nextAllowed) {
          return Response.json({ ok: true, actions, skipped: "waiting_next_cycle", nextAllowedAt: usage.next_allowed_at });
        }
        if (updatesLeft <= 0) {
          await record({ result: "tope_actualizaciones_alcanzado" });
          return Response.json({ ok: true, actions, skipped: "update_cap_reached" });
        }
        // Con poco presupuesto solo se actualizan ciclos con ligas prioritarias.
        if (updatesLeft < LOW_BUDGET && !top && !force) {
          await record({ result: "presupuesto_bajo_solo_ligas_prioritarias" });
          return Response.json({ ok: true, actions, skipped: "low_budget_secondary_leagues" });
        }

        if (!(await reserve("update"))) {
          await record({ result: "tope_diario_alcanzado" });
          return Response.json({ ok: true, actions, skipped: "daily_cap_reached" });
        }

        const nextAt = new Date(Date.now() + wait * 60_000).toISOString();
        // UNA sola consulta agrupada: cubre próximos, en vivo, descanso,
        // finalizados y suspendidos del día.
        const json = await apiGet(
          `/fixtures?date=${operationalDay()}&timezone=${encodeURIComponent(OPERATIONAL_TZ)}`,
          key,
        );
        if (json?.__error) {
          await record({ result: `error:${json.__error}`, nextAllowedAt: nextAt, remaining: remainingHeader });
          return Response.json({ ok: false, actions, error: json.__error, nextAllowedAt: nextAt });
        }

        const rows = (json.response ?? []).filter(allowed).map(mapFixture);
        await upsertFixtures(rows);
        await record({
          result: `ok:${rows.length}`,
          nextAllowedAt: nextAt,
          remaining: remainingHeader,
          live: true,
        });
        actions.push(`live:${rows.length}`);

        return Response.json({
          ok: true,
          actions,
          intervalMinutes: wait,
          nextAllowedAt: nextAt,
          remaining: remainingHeader,
        });
      },
    },
  },
});


const STANDINGS_LEAGUES = [262, 140, 39, 2]; // Liga MX, LaLiga, Premier League, Champions League

async function syncStandings(key: string): Promise<string[]> {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: existing } = await supabaseAdmin.from("football_standings").select("league_id, updated_at");
  const fresh = new Map((existing ?? []).map((r) => [r.league_id, Date.parse(r.updated_at)]));
  const now = new Date();
  const season = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  const out: string[] = [];
  for (const id of STANDINGS_LEAGUES) {
    if (Date.now() - (fresh.get(id) ?? 0) < 6 * 3600_000) continue;
    if (!(await reserve("calendar"))) break;
    const json = await apiGet(`/standings?league=${id}&season=${season}`, key);
    if (json?.__error) { out.push(`standings_error:${id}`); break; }
    const league = json.response?.[0]?.league;
    if (!league) continue;
    const rows = (league.standings ?? []).flat().map((r: any) => ({
      group: r.group ?? null,
      rank: r.rank,
      team: r.team?.name,
      logo: r.team?.logo,
      played: r.all?.played ?? 0,
      win: r.all?.win ?? 0,
      draw: r.all?.draw ?? 0,
      lose: r.all?.lose ?? 0,
      gf: r.all?.goals?.for ?? 0,
      ga: r.all?.goals?.against ?? 0,
      gd: r.goalsDiff ?? 0,
      points: r.points ?? 0,
    }));
    await supabaseAdmin.from("football_standings").upsert({
      league_id: id, league_name: league.name, league_logo: league.logo ?? null,
      season, rows, updated_at: new Date().toISOString(),
    });
    out.push(`standings:${id}:${rows.length}`);
  }
  return out;
}
