import catalogJson from "./catalog.json";
import photosJson from "./photos.json";
const PHOTOS = (photosJson as { photos: Record<string, string> }).photos;
const photoOf = (slug: string) => PHOTOS[slug] ?? null;
import { CLUBS, DUELS, fanName, rivalsOf, type ClubEntry, type Line } from "./clubs";
import { plain, score } from "./search";
import { LEAGUE_PHASE, PROVIDER_LEAGUES, SHORT_CUPS, ANALYTICS_LEAGUES, confirmedMatches, teamGames, type Match } from "@/lib/analytics/football";
import { archiveSnapshot, getFootballAnalytics } from "@/lib/analytics/football.server";
import { currentSeason, upcomingMatches } from "@/lib/analytics/provider.server";
import { plannedMatches } from "@/lib/analytics/planned.server";
import { LINKED_CLUBS, newsLink } from "@/lib/analytics/news-link";
import { LEAGUE_SLUGS } from "@/lib/analytics/leagues";
import { footballLabel } from "@/lib/football-region";
import type { RadarCard } from "@/lib/radar";

export type Spell = { team: string; from: number | null; to: number | null; national: boolean };
export type Player = {
  slug: string; name: string; full: string | null; born: string; birthplace: string | null; countries: string[]; height: number | null;
  line: Line; no: number | null; club: string; confirmed: boolean; career: Spell[];
};
type ClubFacts = { founded: number | null; venue: string | null; capacity: number | null; city: string | null; country: string | null; coach: string | null; squadDate: string | null; listed: number; roster: string[] };
const catalog = catalogJson as unknown as { retrieved: string; clubs: Record<string, ClubFacts>; players: Record<string, Player> };
const bySlug = new Map(Object.values(catalog.players).map((p) => [p.slug, p]));
const leagueOf = (id: number) => ANALYTICS_LEAGUES.find((l) => l.id === id)!;
export const RETRIEVED = catalog.retrieved;

const DAY = 86_400_000;
export const ageOn = (born: string, now = Date.now()) => {
  const b = new Date(born + "T12:00:00Z"), n = new Date(now);
  return n.getUTCFullYear() - b.getUTCFullYear() - (n.getUTCMonth() < b.getUTCMonth() || (n.getUTCMonth() === b.getUTCMonth() && n.getUTCDate() < b.getUTCDate()) ? 1 : 0);
};
const round = (n: number, d = 2) => Math.round(n * 10 ** d) / 10 ** d;

/** Shown when most of it could be identified; averages need nearly all of it, or they would describe only the best-known players. */
export function squadOf(slug: string) {
  const c = catalog.clubs[slug]!;
  if (c.listed < 18 || c.roster.length / c.listed < 0.6) return null;
  return c.roster.map((id) => catalog.players[id]!).filter(Boolean);
}
export const missingPlayers = (slug: string) => { const c = catalog.clubs[slug]!; return c.listed - c.roster.length; };
export const nearlyComplete = (slug: string) => { const c = catalog.clubs[slug]!; return c.roster.length / c.listed >= 0.85 && ["GK", "DF", "MF", "FW"].every((l) => c.roster.some((id) => catalog.players[id]?.line === l)); };
export function squadFigures(players: Player[], now = Date.now()) {
  const ages = players.map((p) => ageOn(p.born, now));
  const nations = new Map<string, number>();
  for (const p of players) if (p.countries[0]) nations.set(p.countries[0], (nations.get(p.countries[0]) ?? 0) + 1);
  return {
    size: players.length,
    age: round(ages.reduce((a, b) => a + b, 0) / ages.length, 1),
    young: ages.filter((a) => a <= 21).length,
    veterans: ages.filter((a) => a >= 30).length,
    bands: [["18 a 21", 18, 21], ["22 a 25", 22, 25], ["26 a 29", 26, 29], ["30 o más", 30, 99]].map(([name, a, b]) => ({ name: name as string, count: ages.filter((x) => x >= (a as number) && x <= (b as number)).length })),
    nations: [...nations].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es")).map(([name, count]) => ({ name, count })),
  };
}

type Row = { id: number; name: string; played: number; wins: number; draws: number; losses: number; gf: number; ga: number; points: number };
/** Points, goal difference, goals. The official table may break ties in another way. */
export function standings(rows: Match[]): Row[] {
  const table = new Map<number, Row>();
  const add = (id: number, name: string, gf: number, ga: number) => {
    const r = table.get(id) ?? { id, name, played: 0, wins: 0, draws: 0, losses: 0, gf: 0, ga: 0, points: 0 };
    r.played++; r.gf += gf; r.ga += ga;
    if (gf > ga) { r.wins++; r.points += 3; } else if (gf === ga) { r.draws++; r.points++; } else r.losses++;
    table.set(id, r);
  };
  for (const m of rows) {
    if (m.status_short !== "FT" || m.home_score === null || m.away_score === null || !m.home_team_id || !m.away_team_id) continue;
    add(m.home_team_id, m.home_team_name, m.home_score, m.away_score);
    add(m.away_team_id, m.away_team_name, m.away_score, m.home_score);
  }
  return [...table.values()].sort((a, b) => b.points - a.points || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf || a.name.localeCompare(b.name));
}
/** Points added match by match. */
export function pointsPath(rows: Match[], id: number): number[] {
  let sum = 0;
  return rows.filter((m) => m.status_short === "FT" && m.home_score !== null && m.away_score !== null && (m.home_team_id === id || m.away_team_id === id))
    .sort((a, b) => Date.parse(a.kickoff_at) - Date.parse(b.kickoff_at))
    .map((m) => {
      const own = m.home_team_id === id ? m.home_score! : m.away_score!, other = m.home_team_id === id ? m.away_score! : m.home_score!;
      return (sum += own > other ? 3 : own === other ? 1 : 0);
    });
}

const idIn = (rows: Match[], name: string) => {
  for (const m of rows) { if (m.home_team_name === name) return m.home_team_id; if (m.away_team_name === name) return m.away_team_id; }
  return null;
};

/** Leagues whose clubs play the Champions League; elsewhere a shared name is another club. */
const DOMESTIC_EUROPE = new Set([39, 61, 78, 135, 140]);
/** The Champions League archive names one club differently. */
const cupName = (c: ClubEntry) => (c.slug === "real-betis" ? "Real Betis" : c.name);

/** Every match counts here. Only figures and win, draw or loss letters may leave the server: no rival, date or score. */
const seasonGames = (rows: Match[], id: number, now: number) => teamGames(confirmedMatches(rows, now), id);
/** Confirmed matches of the next days, and the ones still in the season calendar. */
async function agenda(c: ClubEntry, now: number, thisSeason: Match[]) {
  const provider = PROVIDER_LEAGUES.has(c.league);
  const next = (provider ? thisSeason.filter((r) => r.status_short === "NS") : (await Promise.all([...new Set([c.league, ...LEAGUE_PHASE])].map(upcomingMatches))).flat())
    .filter((r) => Date.parse(r.kickoff_at) > now && Date.parse(r.kickoff_at) < now + 15 * DAY && (r.home_team_name === c.name || r.away_team_name === c.name))
    .sort((a, b) => Date.parse(a.kickoff_at) - Date.parse(b.kickoff_at)).slice(0, 5)
    .map((r) => ({ id: r.fixture_id, home: r.home_team_name, away: r.away_team_name, kickoff: r.kickoff_at, league: leagueOf(r.league_id).name }));
  const planned = (await Promise.all((provider ? [] : [...new Set([c.league, ...LEAGUE_PHASE])]).map(plannedMatches))).flat()
    .filter((m) => [m.home, m.away].some((n) => n === c.name || (m.league === 2 && n === cupName(c))))
    .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 5);
  return { next, planned };
}

/** Everything measured comes from the results the portal already has: a visit never calls a provider. */
async function performance(c: ClubEntry, now: number) {
  const provider = PROVIDER_LEAGUES.has(c.league);
  const current = provider ? await currentSeason(c.league) : null;
  if (provider && !current) return null;
  const rows = current?.rows ?? archiveSnapshot(c.league).rows;
  const season = Math.max(...rows.map((r) => r.season ?? 0));
  const thisSeason = rows.filter((r) => r.season === season);
  const id = idIn(thisSeason, c.name);
  if (id === null) return null;
  const analysis = await getFootballAnalytics({ league: c.league, window: 10, venue: "all", season, teamA: id });
  const s = analysis.a?.summary;
  if (!s || s.sample < 5) return null;
  // The stored season of the provider leagues starts late: no table, totals or path are drawn from it.
  // A cup with qualifying rounds, groups and knockouts has no single table either.
  let table = null;
  if (!provider && (LEAGUE_PHASE.has(c.league) || !SHORT_CUPS.has(c.league))) {
    const all = standings(thisSeason), at = all.findIndex((r) => r.id === id), row = all[at]!;
    const last = rows.filter((r) => r.season === season - 1), before = idIn(last, c.name);
    const path = pointsPath(thisSeason, id), old = before === null ? [] : pointsPath(last, before);
    const previous = old.length >= path.length ? standings(last).find((r) => r.id === before) : null;
    const side = (home: boolean) => {
      const own = thisSeason.filter((m) => m.status_short === "FT" && (home ? m.home_team_id : m.away_team_id) === id);
      const r = own.length ? standings(own).find((x) => x.id === id)! : null;
      return r && { played: r.played, wins: r.wins, draws: r.draws, losses: r.losses, gf: r.gf, ga: r.ga, ppg: round(r.points / r.played) };
    };
    table = {
      position: at + 1, teams: all.length, ...row, home: side(true), away: side(false), path,
      previous: previous && { path: old.slice(0, path.length), ppg: round(previous.points / previous.played), gf: round(previous.gf / previous.played), ga: round(previous.ga / previous.played) },
      average: round(all.reduce((a, r) => a + r.gf, 0) / all.reduce((a, r) => a + r.played, 0)),
      attackRank: 1 + all.filter((r) => r.gf / r.played > row.gf / row.played).length,
      defenceRank: 1 + all.filter((r) => r.ga / r.played < row.ga / row.played).length,
    };
  }
  const europe = !DOMESTIC_EUROPE.has(c.league) ? null : (() => {
    for (const cup of LEAGUE_PHASE) {
    const cl = archiveSnapshot(cup).rows, latest = Math.max(...cl.map((r) => r.season ?? 0)), own = cl.filter((r) => r.season === latest), cid = idIn(own, cup === 2 ? cupName(c) : c.name);
    if (latest !== season || cid === null) continue;
    const all = standings(own), at = all.findIndex((r) => r.id === cid);
    return { cup: leagueOf(cup).name, position: at + 1, teams: all.length, ...all[at]! };
    }
    return null;
  })();
  const { next, planned } = await agenda(c, now, thisSeason);
  const rivals = (await Promise.all(rivalsOf(c.slug).map(async (r) => {
    const teamId = idIn(thisSeason, r.name);
    if (teamId === null) return [];
    const x = (await getFootballAnalytics({ league: c.league, window: 10, venue: "all", season, teamA: teamId })).a?.summary;
    return x && x.sample >= 5 ? [{ slug: r.slug, name: r.name, teamId, sample: x.sample, points: x.pointsAvg, gf: x.gfAvg, ga: x.gaAvg }] : [];
  }))).flat();
  const power = analysis.power.findIndex((r) => r.id === id);
  return {
    teamId: id, season, table, europe, next, planned, rivals,
    recent: { sample: s.sample, wins: s.wins, draws: s.draws, losses: s.losses, gf: s.gfAvg, ga: s.gaAvg, points: s.pointsAvg, cleanSheets: s.cleanSheets, unbeaten: s.unbeatenStreak, winning: s.winStreak, scoring: s.scoringStreak, games: s.games.slice(0, 5), last: seasonGames(thisSeason, id, now).slice(0, 5).map((g) => g.result) },
    power: power < 0 ? null : { rank: power + 1, of: analysis.power.length, ...analysis.power[power]! },
    title: analysis.outlook?.rows.find((r) => r.name === c.name)?.title ?? null,
    from: analysis.coverage.first, last: SHORT_CUPS.has(c.league) ? s.games[0]!.date : analysis.coverage.last, source: analysis.source,
  };
}

type Card = { article_type?: string | null; id: string; slug: string; title: string; excerpt: string | null; image_url: string | null; category: string; published_at: string };
export type ProfileStory = Card;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const has = (text: string, name: string) => new RegExp(`(?:^| )${escape(plain(name))}(?: |$)`).test(plain(text));
/** The portal's own verified pattern of each club. */
const pattern = (c: ClubEntry) => LINKED_CLUBS[c.league]?.find(([, name]) => name === c.name)?.[2];
const flat = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const names = (c: ClubEntry, text: string) => {
  const p = pattern(c);
  return p ? new RegExp(`(?<![\\p{L}\\d])(?:${p})(?![\\p{L}\\d])`, "iu").test(flat(text)) : has(text, c.name);
};
const surnames = new Map<string, number>();
/** "Vinícius Júnior" is known as Vinícius. */
const surname = (p: Player) => plain(p.name).split(" ").filter((w, i) => !i || !/^(junior|jr|filho|neto|ii|iii)$/.test(w)).at(-1)!;
for (const p of bySlug.values()) surnames.set(surname(p), (surnames.get(surname(p)) ?? 0) + 1);
/** Full name, or an unusual surname next to the club: a wrong association is worse than none. */
export function isAbout(p: Player, text: string) {
  return isAboutPlain(p, ` ${plain(text)} `, text);
}
const within = (padded: string, name: string) => padded.includes(` ${plain(name)} `);
function isAboutPlain(p: Player, padded: string, text: string) {
  if (p.name.includes(" ") && within(padded, p.name)) return true;
  const c = CLUBS.find((x) => x.slug === p.club)!, last = surname(p);
  if (last.length < 5 || !within(padded, last) || !names(c, text)) return false;
  // Two brothers can both have a page: the text must name the club of only one of them.
  return surnames.get(last) === 1 || (surnames.get(last) === 2 && !byWord.get(last)!.some((x) => x !== p && names(CLUBS.find((k) => k.slug === x.club)!, text)));
}
const byWord = new Map<string, Player[]>();
for (const p of bySlug.values()) { const w = surname(p); byWord.set(w, [...(byWord.get(w) ?? []), p]); }
/** Players named in a text, looking only at those whose surname appears in it. */
export function playersIn(text: string): Player[] {
  const padded = ` ${plain(text)} `;
  return [...new Set(padded.split(" "))].flatMap((w) => byWord.get(w) ?? []).filter((p) => isAboutPlain(p, padded, text));
}
export function isClubStory(c: ClubEntry, story: { title: string; excerpt: string | null; source_url?: string | null }) {
  const link = newsLink(story, footballLabel(story as Parameters<typeof footballLabel>[0]));
  return !!link?.clubs.some((x) => x.name === c.name);
}

let recent: { at: number; rows: Promise<(Card & { source_url: string | null })[]> } | null = null;
/** One shared read of the latest football stories serves every profile for five minutes. */
export function footballStories() {
  if (recent && Date.now() - recent.at < 5 * 60_000) return recent.rows;
  const rows = (async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { ARTICLE_CARD_FIELDS, sanitizeArticleRow } = await import("@/lib/article-projection");
    const now = new Date().toISOString();
    const parts = await Promise.all([0, 1, 2].map((i) => supabaseAdmin.from("articles").select(ARTICLE_CARD_FIELDS + ", source_url")
      .eq("status", "published").eq("category", "futbol").lte("published_at", now).order("published_at", { ascending: false }).order("id", { ascending: false }).range(i * 1000, i * 1000 + 999)));
    return parts.flatMap(({ data, error }) => { if (error) throw Error(error.message); return (data ?? []).map((r) => sanitizeArticleRow(r as never) as unknown as Card & { source_url: string | null }); });
  })().catch((e) => { console.error("[perfiles] noticias", e); recent = null; return []; });
  recent = { at: Date.now(), rows };
  return rows;
}
const card = ({ source_url: _, ...s }: Card & { source_url?: string | null }): Card => s;
async function videos(about: (text: string, channel: string) => boolean): Promise<RadarCard[]> {
  const { feed } = await import("@/lib/radar.server");
  const found = await feed({ sport: "futbol", shorts: false, limit: 300 }).catch(() => null);
  return (found?.items ?? []).filter((v) => about(v.title, v.channel)).slice(0, 4);
}

const named = (p: Player) => ({ slug: p.slug, name: p.name, no: p.no, photo: photoOf(p.slug), line: p.line, club: CLUBS.find((c) => c.slug === p.club)!.name });
export type PlayerCard = ReturnType<typeof named>;
export const storyPlayersOf = (text: string) => playersIn(text).slice(0, 4).map(named);
let mentions: { rows: unknown; count: Map<Player, number> } | null = null;
/** Times each player appears in the stories already loaded; `limit` keeps only the newest ones. */
async function mentionCount() {
  const rows = await footballStories();
  if (mentions?.rows === rows) return mentions.count;
  const count = new Map<Player, number>();
  for (const s of rows) for (const p of playersIn(`${s.title}. ${s.excerpt ?? ""}`)) count.set(p, (count.get(p) ?? 0) + 1);
  mentions = { rows, count };
  return count;
}
let front: { rows: unknown; list: PlayerCard[] } | null = null;
/** Most mentioned in the latest stories, one per club so the row is varied. */
export async function playersInNews() {
  const rows = await footballStories();
  if (front?.rows === rows) return front.list;
  const count = new Map<Player, number>();
  for (const s of rows.slice(0, 500)) for (const p of playersIn(`${s.title}. ${s.excerpt ?? ""}`)) if (p.confirmed) count.set(p, (count.get(p) ?? 0) + 1);
  const seen = new Set<string>();
  const list = [...count].sort((a, b) => b[1] - a[1] || a[0].name.localeCompare(b[0].name)).filter(([p]) => !seen.has(p.club) && seen.add(p.club)).slice(0, 8).map(([p]) => named(p));
  front = { rows, list };
  return list;
}

const brief = (p: Player) => ({ slug: p.slug, name: p.name, photo: photoOf(p.slug), age: ageOn(p.born), countries: p.countries, height: p.height, line: p.line, no: p.no });
export type SquadRow = ReturnType<typeof brief>;
const label = (c: ClubEntry) => ({ slug: c.slug, name: c.name, league: { id: c.league, name: leagueOf(c.league).name, slug: LEAGUE_SLUGS[c.league]! } });
const MIN_STORIES = 3;

async function buildClub(slug: string) {
  const c = CLUBS.find((x) => x.slug === slug);
  if (!c) return null;
  const { roster: _, listed: __, ...facts } = catalog.clubs[slug]!;
  const squad = squadOf(slug);
  const [stats, stories, clips] = await Promise.all([
    performance(c, Date.now()).catch((e) => { console.error("[perfiles] rendimiento", slug, e); return null; }),
    footballStories().then((all) => all.filter((s) => isClubStory(c, s) && !(slug === "real-madrid" && s.article_type === "video")).slice(0, 6).map(card)),
    videos((text, channel) => names(c, text) || plain(channel) === plain(c.name)),
  ]);
  return { ...label(c), facts, retrieved: RETRIEVED, squad: squad?.map(brief) ?? null, missing: squad && !nearlyComplete(slug) ? missingPlayers(slug) : 0, figures: squad && nearlyComplete(slug) ? squadFigures(squad) : null, stats, stories, videos: clips, indexable: !!stats && !!squad };
}
export type ClubProfile = NonNullable<Awaited<ReturnType<typeof buildClub>>>;

const credits = new Map<string, { author: string; license: string } | null>();
/** Autor y licencia de la foto en Wikimedia Commons, para el crédito en la ficha. */
async function photoCredit(path: string) {
  if (credits.has(path)) return credits.get(path)!;
  const strip = (h?: string) => (h ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  try {
    const r = await fetch("https://commons.wikimedia.org/w/api.php?" + new URLSearchParams({ action: "query", format: "json", formatversion: "2", prop: "imageinfo", iiprop: "extmetadata", titles: "File:" + path.split("/").pop()!.replace(/_/g, " ") }), { headers: { "user-agent": "DelDeporte/1.0 (https://deldeporte.com)" }, signal: AbortSignal.timeout(4000) });
    const m = r.ok ? ((await r.json()) as { query?: { pages?: { imageinfo?: { extmetadata?: Record<string, { value?: string }> }[] }[] } }).query?.pages?.[0]?.imageinfo?.[0]?.extmetadata : null;
    const v = m ? { author: strip(m.Artist?.value).slice(0, 80) || "Wikimedia Commons", license: strip(m.LicenseShortName?.value) } : null;
    if (v) credits.set(path, v);
    return v;
  } catch {
    return null;
  }
}

async function buildPlayer(slug: string) {
  const p = bySlug.get(slug);
  if (!p) return null;
  const c = CLUBS.find((x) => x.slug === p.club)!;
  const [club, count, stories, clips] = await Promise.all([
    clubProfile(p.club),
    mentionCount(),
    footballStories().then((all) => all.filter((s) => isAbout(p, `${s.title}. ${s.excerpt ?? ""}`)).map(card)),
    videos((text) => isAbout(p, text) || (p.name.includes(" ") && surname(p).length >= 5 && surnames.get(surname(p)) === 1 && has(text, surname(p)))),
  ]);
  const squad = squadOf(p.club);
  const figures = squad && nearlyComplete(p.club) ? squadFigures(squad) : null;
  const photo = photoOf(p.slug);
  return {
    ...p, photo, photoCredit: photo ? await photoCredit(photo) : null, age: ageOn(p.born), clubInfo: label(c), retrieved: RETRIEVED, squadDate: catalog.clubs[p.club]!.squadDate,
    squadAge: figures?.age ?? null, others: [...count].filter(([x]) => x.line === p.line && x.club !== p.club && x.confirmed).sort((a, b) => b[1] - a[1] || a[0].name.localeCompare(b[0].name)).slice(0, 6).map(([x]) => named(x)), mates: (squad ?? []).filter((x) => x.line === p.line && x.slug !== p.slug).map(brief),
    clubStats: club?.stats ? { recent: club.stats.recent, next: club.stats.next, planned: club.stats.planned, power: club.stats.power, table: club.stats.table && { position: club.stats.table.position, teams: club.stats.table.teams, points: club.stats.table.points, played: club.stats.table.played }, last: club.stats.last } : null,
    stories: stories.slice(0, 6), storyCount: stories.length, videos: clips,
    indexable: worth(p, stories.length),
  };
}
/** Search engines only get complete pages that two sources confirm and our own coverage enriches. */
const worth = (p: Player, stories: number) => p.confirmed && p.countries.length > 0 && p.career.filter((x) => !x.national).length > 1 && stories >= MIN_STORIES;
export type PlayerProfile = NonNullable<Awaited<ReturnType<typeof buildPlayer>>>;

function cached<T>(build: (slug: string) => Promise<T>) {
  const store = new Map<string, { at: number; value: Promise<T> }>();
  return (slug: string) => {
    const hit = store.get(slug);
    if (hit && Date.now() - hit.at < 5 * 60_000) return hit.value;
    if (store.size > 300) store.clear();
    const value = build(slug).catch((e) => { store.delete(slug); throw e; });
    store.set(slug, { at: Date.now(), value });
    return value;
  };
}
export const clubProfile = cached(buildClub);
export const playerProfile = cached(buildPlayer);

export function directory() {
  // European cups only add clubs whose own league is not covered: they come after the leagues.
  return [...ANALYTICS_LEAGUES].sort((a, b) => Number(LEAGUE_PHASE.has(a.id)) - Number(LEAGUE_PHASE.has(b.id))).flatMap((l) => {
    const clubs = CLUBS.filter((c) => c.league === l.id);
    return clubs.length ? [{ league: { id: l.id, name: l.name, slug: LEAGUE_SLUGS[l.id]! }, clubs: clubs.map((c) => ({ slug: c.slug, name: c.name, city: catalog.clubs[c.slug]!.city, players: squadOf(c.slug)?.length ?? 0 })) }] : [];
  });
}
export type Directory = ReturnType<typeof directory>;

/** What a supporter wants to know at a glance, from the stored results only. */
async function pulse(c: ClubEntry, now: number) {
  const provider = PROVIDER_LEAGUES.has(c.league);
  const rows = (provider ? await currentSeason(c.league) : archiveSnapshot(c.league))?.rows;
  if (!rows?.length) return null;
  const season = Math.max(...rows.map((r) => r.season ?? 0)), current = rows.filter((r) => r.season === season), id = idIn(current, c.name);
  if (id === null) return null;
  const { next, planned } = await agenda(c, now, current);
  const options = [
    ...next.map((m) => ({ at: m.kickoff, home: m.home, away: m.away, sure: true })),
    ...planned.map((m) => ({ at: m.kickoff ?? m.date + "T18:00:00Z", home: m.home, away: m.away, sure: !!m.kickoff })),
  ].sort((x, y) => Date.parse(x.at) - Date.parse(y.at));
  const m = options[0], home = !!m && [c.name, cupName(c)].includes(m.home);
  const upcoming = m ? { rival: fanName(home ? m.away : m.home), home, at: m.at, sure: m.sure } : null;
  const games = seasonGames(current, id, now).slice(0, 10);
  if (games.length < 5) return { teamId: id, form: null, upcoming };
  const points = (n: number) => games.slice(0, n).reduce((sum, g) => sum + (g.gf > g.ga ? 3 : g.gf === g.ga ? 1 : 0), 0);
  const mean = (f: (g: (typeof games)[number]) => number) => round(games.reduce((sum, g) => sum + f(g), 0) / games.length);
  return {
    teamId: id, upcoming,
    form: {
      last: games.slice(0, 5).map((g) => g.result),
      points5: points(5), diff5: games.slice(0, 5).reduce((sum, g) => sum + g.gf - g.ga, 0), at: games[0]!.date,
      sample: games.length, points: round(points(10) / games.length), gf: mean((g) => g.gf), ga: mean((g) => g.ga),
    },
  };
}
async function buildBoard() {
  const now = Date.now();
  const pulses = new Map(await Promise.all(CLUBS.map(async (c) => [c.slug, await pulse(c, now).catch((e) => { console.error("[perfiles] tablero", c.slug, e); return null; })] as const)));
  const groups = directory().map((g) => ({ ...g, clubs: g.clubs.map((c) => ({ ...c, fan: fanName(c.name), upcoming: pulses.get(c.slug)?.upcoming ?? null, form: pulses.get(c.slug)?.form?.last ?? null })) }));
  const side = (slug: string) => {
    const c = CLUBS.find((x) => x.slug === slug)!, p = pulses.get(slug);
    return p?.form ? { slug, name: c.name, fan: fanName(c.name), teamId: p.teamId, sample: p.form.sample, points: p.form.points, gf: p.form.gf, ga: p.form.ga, last: p.form.at } : null;
  };
  const duels = DUELS.flatMap(([x, y]) => { const one = side(x), two = side(y); return one && two ? [{ league: label(CLUBS.find((c) => c.slug === x)!).league, a: one, b: two }] : []; });
  // A different first duel each day in central Mexico.
  const first = duels.length ? Math.floor((now - 6 * 3_600_000) / DAY) % duels.length : 0;
  // A team that has not played for weeks is not "arriving" in any way.
  // League form only: a cup is a handful of matches spread over months.
  const best = CLUBS.filter((c) => c.league !== 2 && !SHORT_CUPS.has(c.league)).flatMap((c) => { const f = pulses.get(c.slug)?.form; return f && now - Date.parse(f.at) < 35 * DAY ? [{ slug: c.slug, name: c.name, fan: fanName(c.name), league: leagueOf(c.league).name, last: f.last, points: f.points5, diff: f.diff5 }] : []; })
    .sort((x, y) => y.points - x.points || y.diff - x.diff || x.fan.localeCompare(y.fan, "es")).slice(0, 6);
  return { groups, duels: [...duels.slice(first), ...duels.slice(0, first)], best };
}
const board = cached(() => buildBoard());
export const clubBoard = () => board("todos");
export type Board = Awaited<ReturnType<typeof buildBoard>>;
export type DuelSide = Board["duels"][number]["a"];

export function searchProfiles(query: string) {
  const top = <T>(list: T[], names: (x: T) => string[], n: number) => list.map((x) => ({ x, s: score(query, names(x)) })).filter((r) => r.s > 0).sort((a, b) => b.s - a.s).slice(0, n).map((r) => r.x);
  return {
    clubs: top(CLUBS, (c) => [c.name, c.slug.replace(/-/g, " "), ...c.alias], 4).map((c) => ({ slug: c.slug, name: c.name, league: leagueOf(c.league).name })),
    players: top([...bySlug.values()], (p) => [p.name, ...(p.full ? [p.full] : [])], 5).map((p) => ({ slug: p.slug, name: p.name, photo: photoOf(p.slug), line: p.line, club: CLUBS.find((c) => c.slug === p.club)!.name })),
    leagues: top([...ANALYTICS_LEAGUES], (l) => [l.name, l.region], 2).map((l) => ({ slug: LEAGUE_SLUGS[l.id]!, name: l.name })),
  };
}

/** Same rules as the pages. */
export async function profileEntries() {
  const count = await mentionCount();
  const players = [...bySlug.values()].filter((p) => worth(p, count.get(p) ?? 0));
  const clubs = CLUBS.filter((c) => squadOf(c.slug));
  return [{ path: "/clubes" }, ...clubs.map((c) => ({ path: "/clubes/" + c.slug })), ...players.map((p) => ({ path: "/jugadores/" + p.slug }))];
}
