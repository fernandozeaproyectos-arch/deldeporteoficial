import { createFileRoute } from "@tanstack/react-router";
import process from "node:process";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { ALLOWED_LEAGUE_IDS, FINISHED_STATUSES, LIVE_STATUSES, TOP_LEAGUE_IDS } from "@/lib/football";
import { activeMinutesLeft, nextScheduledSyncAt, quotaInterval } from "@/lib/football-refresh-policy";
import { reconcileEspnFixtures, type FallbackFixture } from "@/lib/football-espn-fallback";
import { authorizedRssRequest } from "@/lib/rss-cycle-auth.server";

/**
 * sync-live-football
 *
 * Única puerta hacia API-Football v3. La ejecuta un cron cada 5 minutos y
 * decide SOLO con datos de Supabase si corresponde llamar al proveedor:
 *
 *   - Agenda: tres consultas diarias (hoy, mañana y ayer, hora de México). La de
 *     ayer recoge marcadores corregidos y partidos que acabaron tras la medianoche.
 *   - Actualización: solo si existe un partido a 10 min de empezar, en curso
 *     o pendiente de confirmarse como finalizado. Una única consulta agrupada
 *     para todos ellos (nunca una por partido o por liga).
 *   - Intervalos: 5 min con ligas prioritarias, 10 min con ligas secundarias,
 *     que se alargan hasta 15 min cuando la cuota diaria no alcanza.
 *   - Sin reintentos inmediatos: si falla, se espera al siguiente ciclo.
 *
 * El consumo se registra por día UTC sin limitar el número de consultas.
 * Los errores y cuotas del proveedor se respetan sin reintentos inmediatos.
 */

const API = "https://v3.football.api-sports.io";
const OPERATIONAL_TZ = "America/Mexico_City";

function operationalDay(offsetDays = 0, from = Date.now()): string {
  const d = new Date(from + offsetDays * 86_400_000);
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

/** Registra atómicamente una consulta antes de llamar al proveedor. */
async function reserve(kind: "update" | "calendar"): Promise<boolean> {
  const { data, error } = await (supabaseAdmin as any).rpc("sports_api_reserve", {
    _kind: kind,
    _total_cap: null,
    _update_cap: null,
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
    const res = await fetch(`${API}${path}`, {
      headers: { "x-apisports-key": key, "Cache-Control": "no-cache" },
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const retryAfter = res.headers.get("Retry-After");
    const rem = res.headers.get("x-ratelimit-requests-remaining");
    if (rem != null && rem !== "" && Number.isFinite(Number(rem))) remainingHeader = Number(rem);
    if (!res.ok) return { __error: `HTTP ${res.status}`, __retryAfter: retryAfter };
    const json = await res.json();
    // La API responde 200 con `errors` cuando hay problema de plan o cuota:
    // se trata como error para no registrar un "ok:0" engañoso.
    const errs = json?.errors;
    const hasErrors = Array.isArray(errs) ? errs.length > 0 : errs && Object.keys(errs).length > 0;
    if (hasErrors) return { __error: `api:${JSON.stringify(errs).slice(0, 120)}`, __retryAfter: retryAfter };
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

type Relevance = { relevant: boolean; top: boolean; day: string };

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
  // Un partido nocturno sigue en juego después de la medianoche: su fecha es la de ayer.
  let day = operationalDay();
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
    const matchDay = operationalDay(0, ko);
    if (matchDay < day) day = matchDay;
    if (TOP_LEAGUE_IDS.includes(Number(row.league_id))) top = true;
  }
  return { relevant, top, day };
}

/** Tiempo de juego que queda hoy, según la agenda guardada. */
async function activeMinutes(): Promise<number> {
  const now = Date.now();
  const { data } = await supabaseAdmin
    .from("football_fixtures")
    .select("kickoff_at")
    .in("status_short", ["NS", ...LIVE_STATUSES])
    .gte("kickoff_at", new Date(now - 3 * 3600_000).toISOString())
    .lte("kickoff_at", new Date(now + 86_400_000).toISOString());
  return activeMinutesLeft((data ?? []).map((r) => r.kickoff_at), now);
}

function intervalMinutes(top: boolean): number {
  return top ? 5 : 10;
}

export const Route = createFileRoute("/api/public/hooks/sync-live-football")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const startedAt = Date.now();
        remainingHeader = null;
        const force = new URL(request.url).searchParams.get("force") === "1";
        // The normal scheduler needs no change, but public callers cannot force additional provider requests.
        if (force && !(await authorizedRssRequest(request))) {
          return Response.json({ ok: false, error: "unauthorized" }, { status: 401 });
        }

        const key = process.env["API_FOOTBALL_KEY"];
        if (!key) {
          return Response.json({ ok: false, skipped: "missing_api_key" });
        }

        const usage = await getUsage();
        const actions: string[] = [];
        const nextAllowed = usage.next_allowed_at ? Date.parse(usage.next_allowed_at) : 0;
        // A manual refresh must respect the provider cooldown too.
        if (Date.now() < nextAllowed) {
          return Response.json({ ok: true, actions, skipped: "waiting_next_cycle", nextAllowedAt: usage.next_allowed_at });
        }
        const fallback = async (reason: string, retryAt: string) => {
          try {
            const count = await syncEspnFallback();
            actions.push(`fallback_espn:${count}`);
            await record({ result: `fallback_espn:${count};primary:${reason}`, nextAllowedAt: retryAt, remaining: remainingHeader, live: count > 0 });
            return count;
          } catch (err) {
            actions.push("fallback_espn_error");
            console.error("[sync-live-football] backup failed", err);
            return 0;
          }
        };
        const addStandings = async () => {
          try { actions.push(...(await syncStandings(key))); }
          catch { actions.push("standings_error"); }
        };
        // 1) Agenda: hoy y mañana (hora de México), una vez por día local.
        const calendarDone =
          usage.last_calendar_sync &&
          new Intl.DateTimeFormat("en-CA", { timeZone: OPERATIONAL_TZ }).format(new Date(usage.last_calendar_sync)) ===
            operationalDay();
        if (!calendarDone || force) {
          let total = 0;
          let failed = false;
          for (const off of [0, 1]) {
            if (!(await reserve("calendar"))) { failed = true; break; }
            const json = await apiGet(`/fixtures?date=${operationalDay(off)}&timezone=${encodeURIComponent(OPERATIONAL_TZ)}`, key);
            if (json?.__error) {
              const retryAt = new Date(nextScheduledSyncAt(startedAt, 5, Date.now(), json.__retryAfter ?? null)).toISOString();
              await record({ result: `agenda_error:${json.__error}`, remaining: remainingHeader, nextAllowedAt: retryAt });
              actions.push(`calendar_error:${json.__error}`);
              // No more API-Football requests in this cycle; use an independent source.
              const recovered = await fallback(json.__error, retryAt);
              await addStandings();
              return Response.json({ ok: recovered > 0, actions, primaryError: json.__error, recovered, nextAllowedAt: retryAt });
            }
            const rows = (json.response ?? []).filter(allowed).map(mapFixture);
            await upsertFixtures(rows);
            total += rows.length;
          }
          if (!failed && (await reserve("calendar"))) {
            // Un fallo aquí no detiene el ciclo: los marcadores de hoy tienen prioridad.
            const json = await apiGet(`/fixtures?date=${operationalDay(-1)}&timezone=${encodeURIComponent(OPERATIONAL_TZ)}`, key);
            if (json?.__error) actions.push(`yesterday_error:${json.__error}`);
            else actions.push(`yesterday:${await upsertFixtures((json.response ?? []).filter(allowed).map(mapFixture))}`);
          }
          if (!failed) {
            await record({ result: `agenda_ok:${total}`, remaining: remainingHeader, calendar: true });
            actions.push(`calendar:${total}`);
          }
        }

        // 2) Actualización de marcadores: solo si Supabase dice que hace falta.
        const { relevant, top, day } = await relevance();
        if (!relevant && !force) {
          await record({ result: "sin_partidos_relevantes" });
          await addStandings();
          return Response.json({ ok: true, actions, skipped: "no_relevant_fixtures" });
        }

        const wait = quotaInterval(intervalMinutes(top), remainingHeader ?? usage.remaining, await activeMinutes());
        if (!(await reserve("update"))) {
          await record({ result: "error_registro_consulta" });
          return Response.json({ ok: true, actions, skipped: "usage_record_failed" });
        }

        const nextAt = new Date(nextScheduledSyncAt(startedAt, wait, Date.now())).toISOString();
        // UNA sola consulta agrupada: cubre próximos, en vivo, descanso,
        // finalizados y suspendidos del día.
        const json = await apiGet(
          `/fixtures?date=${day}&timezone=${encodeURIComponent(OPERATIONAL_TZ)}`,
          key,
        );
        if (json?.__error) {
          const retryAt = new Date(nextScheduledSyncAt(startedAt, wait, Date.now(), json.__retryAfter ?? null)).toISOString();
          await record({ result: `error:${json.__error}`, nextAllowedAt: retryAt, remaining: remainingHeader });
          const recovered = await fallback(json.__error, retryAt);
          await addStandings();
          return Response.json({ ok: recovered > 0, actions, primaryError: json.__error, recovered, nextAllowedAt: retryAt });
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
        // Actualizar las posiciones solo después de guardar los marcadores.
        await addStandings();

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


const STANDINGS_LEAGUES = [262, 140, 39, 2, 3, 135, 78, 61, 253, 128, 71, 242];

// Tablas de posiciones: fuente pública de ESPN (sin clave ni cuota), así el
// plan gratuito de API-Football no limita las posiciones.
const ESPN_SLUG: Record<number, string> = {
  262: "mex.1",
  140: "esp.1",
  39: "eng.1",
  2: "uefa.champions",
  3: "uefa.europa",
  135: "ita.1",
  78: "ger.1",
  61: "fra.1",
  253: "usa.1",
  128: "arg.1",
  71: "bra.1",
  242: "col.1",
};
const ESPN_NAME: Record<number, string> = {
  262: "Liga MX",
  140: "LaLiga",
  39: "Premier League",
  2: "Champions League",
  3: "Europa League",
  135: "Serie A",
  78: "Bundesliga",
  61: "Ligue 1",
  253: "MLS",
  128: "Liga Profesional Argentina",
  71: "Brasileirão",
  242: "Primera A (Colombia)",
};

/**
 * One ESPN query per relevant supported league, only while the primary provider fails.
 * Do not create rows or change team IDs: both teams, league and kickoff must match.
 */
async function syncEspnFallback(): Promise<number> {
  const now = Date.now();
  const { data, error } = await supabaseAdmin
    .from("football_fixtures")
    .select("fixture_id, league_id, kickoff_at, home_team_name, away_team_name, status_short, elapsed, updated_at")
    .in("status_short", ["NS", ...LIVE_STATUSES])
    .gte("kickoff_at", new Date(now - 6 * 3600_000).toISOString())
    .lte("kickoff_at", new Date(now + 60_000).toISOString());
  if (error) throw new Error(error.message);
  const fixtures = (data ?? []) as FallbackFixture[];
  const leagues = [...new Set(fixtures.map(f => f.league_id))].filter(id => ALLOWED_LEAGUE_IDS.includes(id) && ESPN_SLUG[id]);
  const results = await Promise.all(leagues.map(async (id) => {
    try {
      const response = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${ESPN_SLUG[id]}/scoreboard`, {
        cache: "no-store",
        signal: AbortSignal.timeout(8_000),
      });
      if (!response.ok) return [];
      const json = await response.json();
      if (!Array.isArray(json?.events)) return [];
      return reconcileEspnFixtures(fixtures.filter(f => f.league_id === id), json.events, Date.now());
    } catch { return []; }
  }));
  const writes = await Promise.all(results.flat().map(async ({ fixture, patch }) => {
    // Compare-and-update to avoid overwriting a fresher primary provider result.
    const { data: updated, error: updateError } = await supabaseAdmin.from("football_fixtures")
      .update(patch)
      .eq("fixture_id", fixture.fixture_id)
      .eq("updated_at", fixture.updated_at)
      .eq("status_short", fixture.status_short)
      .select("fixture_id");
    if (updateError) {
      console.error("[sync-live-football] backup update", updateError.message);
      return 0;
    }
    return updated?.length ?? 0;
  }));
  return writes.reduce((total, count) => total + count, 0);
}

// Jornada activa: partido en juego o terminado hace menos de 3 h (ESPN, gratis).
async function leagueActive(slug: string): Promise<boolean> {
  try {
    const res = await fetch(`https://site.api.espn.com/apis/site/v2/sports/soccer/${slug}/scoreboard`);
    if (!res.ok) return false;
    const j: any = await res.json();
    const now = Date.now();
    return (j?.events ?? []).some((e: any) => {
      const st = e?.status?.type?.state;
      if (st === "in") return true;
      if (st !== "post") return false;
      const start = Date.parse(e?.date ?? "");
      return Number.isFinite(start) && now - start < 5 * 3600_000;
    });
  } catch {
    return false;
  }
}

function espnStat(entry: any, name: string): number {
  const s = (entry?.stats ?? []).find((x: any) => x.name === name);
  const v = Number(s?.value ?? s?.displayValue ?? 0);
  return Number.isFinite(v) ? v : 0;
}

async function syncStandings(_key: string): Promise<string[]> {
  const { data: existing } = await supabaseAdmin
    .from("football_standings")
    .select("league_id, updated_at, league_logo");
  const fresh = new Map((existing ?? []).map((r) => [r.league_id, Date.parse(r.updated_at)]));
  const logos = new Map((existing ?? []).map((r) => [r.league_id, r.league_logo]));
  const now = new Date();
  const season = now.getUTCMonth() >= 6 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  const out: string[] = [];
  for (const id of STANDINGS_LEAGUES) {
    const slug = ESPN_SLUG[id];
    const age = Date.now() - (fresh.get(id) ?? 0);
    // Sin jornada: cada 12 h. Con partidos en juego o recién terminados: cada 10 min,
    // así la tabla cambia en cuanto el resultado final altera las posiciones.
    if (age < 10 * 60_000) continue;
    if (age < 12 * 3600_000 && !(await leagueActive(slug))) continue;
    let json: any = null;
    try {
      const res = await fetch(`https://site.api.espn.com/apis/v2/sports/soccer/${slug}/standings`);
      if (res.ok) json = await res.json();
    } catch {
      json = null;
    }
    const children = json?.children ?? [];
    if (children.length === 0) { out.push(`standings_error:${id}:sin_datos`); continue; }
    // Una fila por grupo (Champions: fase de liga; ligas: grupo único).
    const rows = children.flatMap((child: any) => {
      const group = children.length > 1 ? String(child?.abbreviation ?? child?.name ?? "") : null;
      return (child?.standings?.entries ?? []).map((e: any) => ({
        group,
        rank: espnStat(e, "rank"),
        team: String(e?.team?.displayName ?? e?.team?.name ?? ""),
        logo: e?.team?.logos?.[0]?.href ?? null,
        played: espnStat(e, "gamesPlayed"),
        win: espnStat(e, "wins"),
        draw: espnStat(e, "ties"),
        lose: espnStat(e, "losses"),
        gf: espnStat(e, "pointsFor"),
        ga: espnStat(e, "pointsAgainst"),
        gd: espnStat(e, "pointDifferential"),
        points: espnStat(e, "points"),
      }));
    }).filter((r: any) => r.team && r.rank > 0);
    if (rows.length === 0) { out.push(`standings_error:${id}:vacio`); continue; }
    await supabaseAdmin.from("football_standings").upsert({
      league_id: id,
      league_name: ESPN_NAME[id] ?? String(json?.name ?? ""),
      league_logo: logos.get(id) ?? null,
      season,
      rows,
      updated_at: new Date().toISOString(),
    });
    out.push(`standings:${id}:${rows.length}`);
  }
  return out;
}
