import type { CategorySlug } from "./categories";
import { classifyFootball, footballRegion } from "./football-region";

/** Radar Deportivo: pure rules. Nothing here calls YouTube or the database. */
export const RADAR_LEGEND =
  "Los videos de terceros son compartidos desde sus canales originales de YouTube. Los derechos de propiedad intelectual corresponden a sus respectivos titulares. DelDeporte.com realiza una selección editorial de contenido deportivo de interés informativo.";
export const RADAR_SPORTS = ["futbol", "formula-1", "nba", "nfl", "tenis", "motogp", "otros-deportes"] as const satisfies readonly CategorySlug[];
export type RadarSport = (typeof RADAR_SPORTS)[number];
export const RADAR_KINDS = { medio: "Medio", club: "Club", competicion: "Competición", creador: "Creador" } as const;
export type ChannelKind = keyof typeof RADAR_KINDS;
export const RADAR_TOPICS = {
  resumen: "Goles y resúmenes",
  entrevista: "Entrevistas y ruedas de prensa",
  analisis: "Análisis y debate",
  previa: "Previas",
  noticias: "Actualidad",
} as const;
export type RadarTopic = keyof typeof RADAR_TOPICS;
export type VideoKind = "video" | "short" | "live" | "upcoming";
export type RadarLine = "radar" | "creadores";
export const lineOf = (kind: ChannelKind): RadarLine => (kind === "creador" ? "creadores" : "radar");

export type RadarCard = {
  id: string;
  title: string;
  thumb: string;
  channel: string;
  line: RadarLine;
  source: ChannelKind;
  publishedAt: string;
  duration: number | null;
  kind: VideoKind;
  startsAt: string | null;
  sport: RadarSport;
  competition: string | null;
  topic: RadarTopic;
  lang: string | null;
  restricted: boolean;
  featured: boolean;
};

const plain = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** What an administrator can paste: channel URL, @handle, old user name or channel id. */
export function parseChannelInput(raw: string): { by: "id" | "forHandle" | "forUsername"; value: string } | null {
  const text = raw.trim();
  if (/^UC[\w-]{22}$/.test(text)) return { by: "id", value: text };
  if (/^@?[\w.\-·]{3,30}$/.test(text) && !/^www\.|youtube|\.com$/i.test(text)) return { by: "forHandle", value: "@" + text.replace(/^@/, "") };
  let url: URL;
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : "https://" + text);
  } catch {
    return null;
  }
  if (!/^(?:www\.|m\.)?youtube\.com$/i.test(url.hostname)) return null;
  const [first = "", second = ""] = url.pathname.split("/").filter(Boolean).map((part) => {
    try { return decodeURIComponent(part); } catch { return ""; }
  });
  if (first === "channel") return /^UC[\w-]{22}$/.test(second) ? { by: "id", value: second } : null;
  if (first === "user") return /^[\w-]{1,30}$/.test(second) ? { by: "forUsername", value: second } : null;
  const name = first === "c" ? second : first;
  if (/^(?:watch|shorts|playlist|results|feed|live|embed)$/.test(name)) return null;
  return /^@?[\w.\-·]{2,30}$/.test(name) ? { by: "forHandle", value: "@" + name.replace(/^@/, "") } : null;
}

export function isoSeconds(value?: string | null): number | null {
  const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(value ?? "");
  if (!m) return null;
  const total = Number(m[1] ?? 0) * 86400 + Number(m[2] ?? 0) * 3600 + Number(m[3] ?? 0) * 60 + Number(m[4] ?? 0);
  return total || null;
}
export function clock(seconds: number): string {
  const h = Math.floor(seconds / 3600), m = Math.floor((seconds % 3600) / 60), s = String(seconds % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${s}` : `${m}:${s}`;
}

/** The part of a YouTube Data API video resource that the radar reads. */
export type ApiVideo = {
  id: string;
  snippet?: {
    title?: string; channelId?: string; publishedAt?: string; liveBroadcastContent?: string;
    defaultAudioLanguage?: string; defaultLanguage?: string;
    thumbnails?: Record<string, { url?: string; width?: number; height?: number } | undefined>;
  };
  contentDetails?: {
    duration?: string;
    regionRestriction?: { allowed?: string[]; blocked?: string[] };
    contentRating?: { ytRating?: string };
  };
  status?: { privacyStatus?: string; uploadStatus?: string; madeForKids?: boolean };
  liveStreamingDetails?: { scheduledStartTime?: string; actualEndTime?: string };
  player?: { embedWidth?: string | number; embedHeight?: string | number };
};

export function videoKind(v: ApiVideo): VideoKind {
  if (v.snippet?.liveBroadcastContent === "live") return "live";
  if (v.snippet?.liveBroadcastContent === "upcoming") return "upcoming";
  const width = Number(v.player?.embedWidth), height = Number(v.player?.embedHeight);
  const seconds = isoSeconds(v.contentDetails?.duration);
  // YouTube does not label Shorts in its API: upright and up to three minutes.
  return height > width && seconds !== null && seconds <= 180 ? "short" : "video";
}

const AUDIENCE = ["MX", "US", "ES", "AR", "CO"];
export function regions(v: ApiVideo): { restricted: boolean; reachable: boolean } {
  const rule = v.contentDetails?.regionRestriction;
  if (!rule || (!rule.allowed && !rule.blocked?.length)) return { restricted: false, reachable: true };
  const open = AUDIENCE.filter((code) => (rule.allowed ? rule.allowed.includes(code) : !rule.blocked!.includes(code)));
  return { restricted: true, reachable: open.length > 0 };
}
/** Only public, finished uploads for a general audience. Children's videos are left out altogether. */
export function usable(v: ApiVideo): boolean {
  return v.status?.privacyStatus === "public" && (v.status.uploadStatus ?? "processed") === "processed"
    && v.status.madeForKids !== true && v.contentDetails?.contentRating?.ytRating !== "ytAgeRestricted"
    && !!v.snippet?.title && !!thumbnail(v) && regions(v).reachable;
}
/** YouTube's own 16:9 files, never edited or copied. `high` and `standard` carry black bars. */
export function thumbnail(v: ApiVideo): string | null {
  const t = v.snippet?.thumbnails ?? {};
  const url = t.maxres?.url ?? t.medium?.url ?? t.high?.url ?? t.default?.url ?? null;
  return url && /^https:\/\/i\d?\.ytimg\.com\//.test(url) ? url : null;
}

const SPORT_WORDS: [RadarSport, RegExp][] = [
  ["nfl", /\b(?:nfl|super bowl|quarterback|touchdowns?|mahomes|cowboys|chiefs|patriots|steelers|49ers|packers|eagles|ravens|dolphins|raiders|jerry jones|shanahan)\b/],
  ["nba", /\b(?:nba|lakers|celtics|warriors|knicks|timberwolves|thunder|nuggets|76ers|sixers|mavericks|spurs|bucks|clippers|raptors|cavaliers|pistons|pacers|rockets|grizzlies|pelicans|trail blazers|miami heat|chicago bulls|brooklyn nets|jokic|antetokounmpo|lebron|curry|wembanyama|doncic)\b/],
  ["formula-1", /\b(?:formula ?1|f1|verstappen|checo perez|colapinto|norris|piastri|leclerc)\b/],
  ["motogp", /\b(?:moto ?gp|marc marquez|bagnaia|moto2|moto3)\b/],
  ["tenis", /\b(?:tenis|tennis|atp|wta|wimbledon|roland garros|alcaraz|sinner|djokovic)\b/],
  ["otros-deportes", /\b(?:(?:\w+ )?bowl(?! lii?i?v?\b)|college football|ncaa|nhl|box|boxeo|boxing|canelo|ufc|mma|beisbol|baseball|mlb|ciclismo|atletismo|golf|padel|rugby|voleibol|baloncesto|basketball|euroliga|futsal|balonmano|lucha libre|wwe|olimpic\w*)\b/],
  ["futbol", /\b(?:futbol|football club|soccer|gol(?:es|azo)?|laliga|liga mx|premier league|champions(?: league)?|libertadores|sudamericana|mundial(?:es)?|fifa|uefa|bundesliga|serie a|ligue 1|mls|clasico|penalti|penal)\b/],
];
const COMPETITION_WORDS: [string, RegExp][] = [
  ["champions", /\bchampions(?: league)?\b|\bucl\b/],
  ["uefa", /\b(?:europa league|conference league|nations league|eurocopa)\b/],
  ["libertadores", /\blibertadores\b/],
  ["sudamericana", /\bsudamericana\b/],
  ["mundial", /\b(?:mundial(?:es)?|world cup|copa del mundo)\b/],
  ["mexico", /\b(?:liga (?:bbva )?mx|ligamx|liguilla|chivas|club america|cruz azul|pumas|tigres|rayados|monterrey|toluca|seleccion mexicana|el tri)\b/],
  ["espana", /\b(?:laliga|la liga(?! mx)|copa del rey|real madrid|barcelona|barca|atletico de madrid|supercopa de espana)\b/],
  ["inglaterra", /\b(?:premier league|fa cup|carabao|arsenal|liverpool|chelsea|manchester|tottenham)\b/],
  ["italia", /\b(?:serie a|calcio|juventus|napoli|inter de milan|ac milan)\b/],
  ["alemania", /\b(?:bundesliga|bayern|dortmund|leverkusen)\b/],
  ["francia", /\b(?:ligue 1|psg|paris saint[- ]germain|marsella)\b/],
  ["argentina", /\b(?:boca juniors|river plate|liga profesional argentina|seleccion argentina|superclasico)\b/],
  ["estados-unidos", /\b(?:mls|inter miami|lafc|la galaxy|leagues cup|usmnt)\b/],
  ["arabia-saudita", /\b(?:saudi pro league|al[- ]nassr|al[- ]hilal|al[- ]ittihad)\b/],
];
const TOPIC_WORDS: [RadarTopic, RegExp][] = [
  ["entrevista", /\b(?:entrevista|interview|rueda de prensa|conferencia de prensa|press conference|habla con|declaraciones)\b/],
  ["previa", /\b(?:previa|preview|antes del partido|calentamiento|como llegan)\b/],
  ["analisis", /\b(?:analisis|analysis|debate|opinion|tertulia|podcast|tactic\w*|explained|reaccion\w* al?)\b/],
  ["resumen", /\b(?:resumen|highlights?|goles|goals?|gol(?:azo)?|mejores jugadas|extended|recap|top \d+|anotaciones|atajadas|saves)\b/],
];
/** Labels come from the title; without a clear clue, the sport chosen for the channel stands. */
export function classify(title: string, fallback: RadarSport, channel?: { kind: ChannelKind; title: string }) {
  const text = plain(title);
  // The channel's own sport wins when the title mentions several.
  const hits = SPORT_WORDS.filter(([, words]) => words.test(text)).map(([sport]) => sport);
  const place = (value: string) => COMPETITION_WORDS.find(([, words]) => words.test(plain(value)))?.[0] ?? classifyFootball({ title: value });
  const own = channel?.kind === "club" || channel?.kind === "competicion";
  // Media and creators cover many sports: a title without any clue is not assumed to be football.
  const unsure = !!channel && !own && fallback === "futbol" && !place(title);
  const sport = hits.includes(fallback) ? fallback : (hits[0] ?? (unsure ? "otros-deportes" : fallback));
  // Clubs and leagues lend their own country to the videos that name none.
  const competition = sport === "futbol" ? (place(title) ?? (own ? place(channel!.title) : null)) : null;
  return { sport, competition, topic: (TOPIC_WORDS.find(([, words]) => words.test(text))?.[0] ?? "noticias") as RadarTopic };
}
export const competitionName = (slug: string | null) => footballRegion(slug)?.name ?? null;

/** Whole words or phrases, without accents or capitals. */
export function excluded(title: string, ...lists: string[][]): string | null {
  const text = " " + plain(title).replace(/[^\p{L}\p{N}]+/gu, " ") + " ";
  return lists.flat().find((word) => {
    const key = plain(word).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
    return !!key && text.includes(" " + key + " ");
  }) ?? null;
}

/** Quiet channels are asked less and less often. Never by the visitors, only by the scheduled job. */
export function nextCheck(lastVideo: string | null, now: number): number {
  const hours = lastVideo ? (now - Date.parse(lastVideo)) / 3_600_000 : 999;
  const wait = hours < 12 ? 0.5 : hours < 48 ? 1 : hours < 24 * 7 ? 3 : 12;
  return now + wait * 3_600_000 - 60_000;
}

const sameStory = (title: string) => plain(title).replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** Featured first, then recent with a push for priority; repeated titles go and no channel fills the page. */
export function arrange<T extends { id: string; title: string; channelId: string; priority: number; publishedAt: string; featured: boolean }>(rows: T[], now: number): T[] {
  const rank = (row: T) => (row.featured ? 1e15 : 0) + Math.min(Date.parse(row.publishedAt), now) + (row.priority - 3) * 3 * 3_600_000;
  const seen = new Set<string>();
  const queue = [...rows].sort((a, b) => rank(b) - rank(a)).filter((row) => {
    const key = sameStory(row.title);
    if (seen.has(row.id) || (key.length > 12 && seen.has(key))) return false;
    seen.add(row.id).add(key);
    return true;
  });
  const out: T[] = [];
  while (queue.length) {
    const recent = out.slice(-3).map((row) => row.channelId);
    const at = queue.findIndex((row) => !recent.includes(row.channelId));
    out.push(queue.splice(Math.max(at, 0), 1)[0]!);
  }
  return out;
}

export const watchUrl = (id: string) => "https://www.youtube.com/watch?v=" + id;
export const pacificDay = (now: number) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Los_Angeles" }).format(now);
export const device = (agent: string) =>
  /ipad|tablet|android(?!.*mobile)/i.test(agent) ? "tablet" : /mobi|iphone|android/i.test(agent) ? "movil" : "escritorio";
