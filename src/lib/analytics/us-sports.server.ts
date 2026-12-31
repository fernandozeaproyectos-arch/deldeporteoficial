// Lectura de ESPN (clasificación, estadísticas, líderes y juegos) y fotos libres de Wikimedia Commons.
import { createHash } from "node:crypto";
import {
  LEADER_CATEGORIES,
  METRICS,
  SPORT_INFO,
  type Leader,
  type LeaderBoard,
  type Metric,
  type Odds,
  type Photo,
  type UsAnalytics,
  type UsGame,
  type UsSport,
  type UsTeam,
} from "./us-sports";

const ESPN = "https://site.api.espn.com/apis";
/** ESPN rechaza las peticiones sin un agente de navegador. */
const HEADERS = { "user-agent": "Mozilla/5.0 DelDeporte" };
const WIKI_HEADERS = { "user-agent": "DelDeporte/1.0 (https://deldeporte.com)" };
const TTL = 30 * 60_000;
const PHOTO_TTL = 24 * 3600_000;

async function json(url: string, ms = 8000): Promise<any> {
  const r = await fetch(url, { headers: HEADERS, signal: AbortSignal.timeout(ms) });
  if (!r.ok) throw new Error(`ESPN ${r.status}`);
  return r.json();
}

const num = (v: unknown) => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v.replace(/,/g, "")) : NaN;
  return Number.isFinite(n) ? n : null;
};

/** Nombres de conferencias y ligas en español. */
const GROUP: Record<string, string> = {
  "American Football Conference": "AFC",
  "National Football Conference": "NFC",
  "Eastern Conference": "Conferencia Este",
  "Western Conference": "Conferencia Oeste",
  "American League": "Liga Americana",
  "National League": "Liga Nacional",
};

type StatMap = Record<string, Record<string, number | null>>;
const statMap = (categories: any[] | undefined): StatMap => {
  const out: StatMap = {};
  for (const c of categories ?? []) {
    const m: Record<string, number | null> = (out[c.name] ??= {});
    for (const s of c.stats ?? []) if (!(s.name in m)) m[s.name] = num(s.value);
  }
  return out;
};

function read(source: Metric["source"], standing: Record<string, number | null>, own: StatMap, opp: StatMap, games: number): number | null {
  if ("perGame" in source) {
    const v = read(source.perGame, standing, own, opp, games);
    return v === null || !games ? null : v / games;
  }
  if ("standing" in source) return standing[source.standing] ?? null;
  if ("team" in source) return own[source.team[0]]?.[source.team[1]] ?? null;
  return opp[source.opp[0]]?.[source.opp[1]] ?? null;
}

async function teamsOf(sport: UsSport) {
  const info = SPORT_INFO[sport];
  const standings = await json(`${ESPN}/v2/sports/${info.path}/standings`);
  const groups: any[] = standings.children ?? [];
  const first = groups[0]?.standings ?? {};
  const season = { year: Number(first.season) || new Date().getFullYear(), type: Number(first.seasonType) || 2, label: String(first.seasonDisplayName ?? first.season ?? "") };
  const entries = groups.flatMap((g) => (g.standings?.entries ?? []).map((e: any) => ({ e, group: GROUP[g.name] ?? g.abbreviation ?? g.name })));
  const stats = await Promise.all(
    entries.map(({ e }) =>
      json(`${ESPN}/site/v2/sports/${info.path}/teams/${e.team.id}/statistics?season=${season.year}&seasontype=2`, 10_000).catch(() => null),
    ),
  );
  const teams: UsTeam[] = entries.map(({ e, group }, i) => {
    const st: Record<string, number | null> = {};
    const text: Record<string, string> = {};
    for (const s of e.stats ?? []) {
      st[s.name] = num(s.value);
      if (s.displayValue !== undefined) text[s.name] = String(s.displayValue);
      if (s.type && s.summary) text[s.type] = String(s.summary);
      if (s.name && s.summary) text[s.name] = String(s.summary);
    }
    // Los splits (Casa, Visita, Últimos 10) llegan como "displayName" con su resumen.
    for (const s of e.stats ?? []) if (s.displayName && s.summary) text[s.displayName] = String(s.summary);
    const wins = st.wins ?? 0, losses = st.losses ?? 0, ties = st.ties ?? 0;
    const games = wins + losses + ties;
    const r = stats[i]?.results ?? {};
    const own = statMap(r.stats?.categories);
    const oppRaw = Array.isArray(r.opponent) ? r.opponent : r.opponent?.categories;
    const opp = statMap(oppRaw);
    const values: Record<string, number | null> = {};
    for (const m of METRICS[sport]) values[m.id] = read(m.source, st, own, opp, games);
    const tm = stats[i]?.team ?? {};
    return {
      id: String(e.team.id),
      abbr: String(e.team.abbreviation),
      name: String(e.team.displayName),
      short: String(e.team.shortDisplayName ?? e.team.name ?? e.team.displayName),
      color: /^[0-9a-f]{6}$/i.test(tm.color ?? "") ? `#${tm.color}` : "#0E1217",
      logo: e.team.logos?.[0]?.href ?? `https://a.espncdn.com/i/teamlogos/${sport}/500/${String(e.team.abbreviation).toLowerCase()}.png`,
      group,
      wins,
      losses,
      ties,
      games,
      pct: st.winPercent ?? (games ? (wins + ties / 2) / games : 0),
      record: text.overall ?? `${wins}-${losses}${ties ? `-${ties}` : ""}`,
      seed: st.playoffSeed ?? null,
      behind: text.gamesBehind && text.gamesBehind !== "-" ? text.gamesBehind : null,
      streak: text.streak ?? null,
      home: text.Home ?? null,
      road: text.Road ?? null,
      lastTen: text["Last Ten Games"] ?? null,
      clincher: text.clincher && text.clincher !== "-" ? text.clincher : null,
      stats: values,
    } satisfies UsTeam;
  });
  return { season, teams };
}

async function leadersOf(sport: UsSport): Promise<LeaderBoard[]> {
  const d = await json(`${ESPN}/site/v3/sports/${SPORT_INFO[sport].path}/leaders`, 10_000);
  const cats: any[] = d?.leaders?.categories ?? [];
  return LEADER_CATEGORIES[sport].flatMap((def) => {
    const c = cats.find((x) => x.name === def.id);
    if (!c) return [];
    const leaders: Leader[] = (c.leaders ?? []).slice(0, 5).flatMap((l: any) => {
      const value = num(l.value);
      const a = l.athlete ?? {};
      if (value === null || !a.displayName) return [];
      return [{
        athlete: { id: String(a.id ?? ""), name: String(a.displayName), position: a.position?.abbreviation ?? null },
        team: String(l.team?.abbreviation ?? l.teams?.[0]?.abbreviation ?? ""),
        value,
        photo: null,
      }];
    });
    return leaders.length ? [{ ...def, leaders }] : [];
  });
}

const etDay = (offset: number) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" })
    .format(new Date(Date.now() + offset * 86_400_000))
    .replace(/-/g, "");

function oddsOf(c: any): Odds | null {
  const o = c?.odds?.[0];
  if (!o) return null;
  return {
    provider: o.provider?.name ?? null,
    details: o.details ?? null,
    overUnder: num(o.overUnder),
    spread: num(o.spread),
    homeMoneyline: o.moneyline?.home?.close?.odds ?? o.homeTeamOdds?.moneyLine?.toString?.() ?? null,
    awayMoneyline: o.moneyline?.away?.close?.odds ?? o.awayTeamOdds?.moneyLine?.toString?.() ?? null,
  };
}

async function gamesOf(sport: UsSport): Promise<UsGame[]> {
  const base = `${ESPN}/site/v2/sports/${SPORT_INFO[sport].path}/scoreboard`;
  // NFL: la jornada en curso. NBA y MLB: hoy y los dos días siguientes (hora del Este).
  const urls = sport === "nfl" ? [base] : [0, 1, 2].map((i) => `${base}?dates=${etDay(i)}`);
  const pages = await Promise.all(urls.map((u) => json(u).catch(() => null)));
  const seen = new Set<string>();
  const games: UsGame[] = [];
  for (const p of pages)
    for (const e of p?.events ?? []) {
      if (seen.has(e.id)) continue;
      seen.add(e.id);
      const c = e.competitions?.[0];
      const side = (h: "home" | "away") => c?.competitors?.find((x: any) => x.homeAway === h);
      const home = side("home"), away = side("away");
      if (!home || !away) continue;
      const state = c?.status?.type?.state;
      games.push({
        id: String(e.id),
        date: e.date,
        state: state === "in" || state === "post" ? state : "pre",
        detail: c?.status?.type?.shortDetail ?? null,
        venue: c?.venue?.fullName ?? null,
        broadcast: c?.broadcasts?.flatMap((b: any) => b.names ?? [])?.join(", ") || null,
        home: { abbr: String(home.team.abbreviation), score: state === "pre" ? null : num(home.score) },
        away: { abbr: String(away.team.abbreviation), score: state === "pre" ? null : num(away.score) },
        odds: state === "pre" ? oddsOf(c) : null,
      });
    }
  return games.sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
}

/** Profesión en Wikidata, para no confundir a un jugador con otra persona del mismo nombre. */
const OCCUPATION: Record<UsSport, string> = { nfl: "Q19204627", nba: "Q3665646", mlb: "Q10871364" };

/** Miniatura de Commons: la ruta sale del MD5 del nombre del archivo. */
export function commonsThumbUrl(file: string, width: number) {
  const name = file.replace(/ /g, "_");
  const h = createHash("md5").update(name).digest("hex");
  const enc = encodeURIComponent(name);
  return `https://upload.wikimedia.org/wikipedia/commons/thumb/${h[0]}/${h.slice(0, 2)}/${enc}/${width}px-${enc}${/\.svg$/i.test(name) ? ".png" : ""}`;
}

const photoCache = new Map<string, { at: number; photo: Photo | null }>();
const strip = (h?: string) => (h ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

/** Fotos libres de los jugadores (Wikidata → Wikimedia Commons), con autor y licencia. */
export async function playerPhotos(sport: UsSport, names: string[]): Promise<Map<string, Photo>> {
  const out = new Map<string, Photo>();
  const missing = [...new Set(names)].filter((n) => {
    const hit = photoCache.get(`${sport}:${n}`);
    if (hit && Date.now() - hit.at < PHOTO_TTL) {
      if (hit.photo) out.set(n, hit.photo);
      return false;
    }
    return true;
  });
  if (!missing.length) return out;
  // ESPN escribe "T.J. Watt"; Wikidata, "T. J. Watt". Se buscan ambas formas.
  const variant = new Map<string, string>();
  for (const n of missing) {
    variant.set(n, n);
    const spaced = n.replace(/\.(?=[A-Z])/g, ". ");
    if (spaced !== n) variant.set(spaced, n);
  }
  const values = [...variant.keys()].map((v) => `"${v.replace(/["\\]/g, "")}"@en`).join(" ");
  const q = `SELECT ?name ?img WHERE { VALUES ?name { ${values} } ?item rdfs:label|skos:altLabel ?name; wdt:P106 wd:${OCCUPATION[sport]}; wdt:P18 ?img. }`;
  try {
    const r = await fetch(`https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`, { headers: WIKI_HEADERS, signal: AbortSignal.timeout(10_000) });
    if (!r.ok) throw new Error(`Wikidata ${r.status}`);
    const rows: any[] = ((await r.json()) as any).results?.bindings ?? [];
    const files = new Map<string, string>();
    for (const b of rows) {
      const original = variant.get(b.name.value);
      const file = decodeURIComponent(String(b.img.value).split("Special:FilePath/")[1] ?? "");
      if (original && file && !files.has(original)) files.set(original, file);
    }
    // Autor y licencia de cada archivo, en lotes de 50.
    const meta = new Map<string, { author: string; license: string }>();
    const list = [...new Set(files.values())];
    for (let i = 0; i < list.length; i += 50) {
      const titles = list.slice(i, i + 50).map((f) => "File:" + f.replace(/_/g, " "));
      const c = await fetch(
        "https://commons.wikimedia.org/w/api.php?" +
          new URLSearchParams({ action: "query", format: "json", formatversion: "2", prop: "imageinfo", iiprop: "extmetadata", titles: titles.join("|") }),
        { headers: WIKI_HEADERS, signal: AbortSignal.timeout(10_000) },
      );
      if (!c.ok) continue;
      for (const p of ((await c.json()) as any).query?.pages ?? []) {
        const m = p.imageinfo?.[0]?.extmetadata;
        if (m) meta.set(String(p.title).slice(5), { author: strip(m.Artist?.value).slice(0, 60) || "Wikimedia Commons", license: strip(m.LicenseShortName?.value) });
      }
    }
    for (const n of missing) {
      const file = files.get(n);
      const m = file ? meta.get(file.replace(/_/g, " ")) : undefined;
      // Sin autor y licencia confirmados no se publica la foto.
      const photo = file && m && !/fair use|non-free/i.test(m.license)
        ? { url: commonsThumbUrl(file, 330), page: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, "_"))}`, credit: `${m.author}${m.license ? ` · ${m.license}` : ""} / Wikimedia Commons` }
        : null;
      photoCache.set(`${sport}:${n}`, { at: Date.now(), photo });
      if (photo) out.set(n, photo);
    }
  } catch {
    // Sin fotos se muestran las iniciales; se reintenta en la próxima consulta.
  }
  return out;
}

const cache = new Map<UsSport, { at: number; value: Promise<UsAnalytics> }>();

/** Todo lo que muestra Analytics de un deporte, con caché de 30 minutos. */
export function usAnalytics(sport: UsSport): Promise<UsAnalytics> {
  const hit = cache.get(sport);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const value = (async () => {
    const [{ season, teams }, leaders, games] = await Promise.all([
      teamsOf(sport),
      leadersOf(sport).catch(() => [] as LeaderBoard[]),
      gamesOf(sport).catch(() => [] as UsGame[]),
    ]);
    // NFL: cada equipo tiene una estrella elegida (src/lib/nfl.ts) aunque no lidere una estadística.
    const chosen = sport === "nfl" ? (await import("../nfl")).NFL_TEAMS.map((t) => [t.abbr, t.star] as const) : [];
    const photos = await playerPhotos(sport, [...leaders.flatMap((b) => b.leaders.map((l) => l.athlete.name)), ...chosen.map(([, n]) => n)]);
    for (const b of leaders) for (const l of b.leaders) l.photo = photos.get(l.athlete.name) ?? null;
    const stars = Object.fromEntries(chosen.map(([abbr, name]) => [abbr, { name, photo: photos.get(name) ?? null }]));
    return { sport, season, updated: new Date().toISOString(), teams, leaders, games, stars } satisfies UsAnalytics;
  })();
  cache.set(sport, { at: Date.now(), value });
  value.catch(() => cache.delete(sport));
  return value;
}
