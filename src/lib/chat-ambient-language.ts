// Deterministic conversation helpers; no AI or invented sporting facts.
const TEAM_ALIASES: [RegExp, string[]][] = [
  [/^(fc\s+)?barcelona$/i, ["Barca", "Barcelona"]],
  [/^atl[eé]tico(?: de)? madrid$/i, ["Atleti"]],
  [/^los angeles(?:\s+fc)?$|^lafc$/i, ["LA"]],
  [/^(club\s+)?am[eé]rica$/i, ["América", "America"]],
  [/^(cd\s+)?guadalajara$|^chivas(?: de guadalajara)?$/i, ["Chivas"]],
  [/^real madrid(?:\s+cf)?$/i, ["Madrid", "el Real"]],
  [/^manchester united(?: fc)?$/i, ["United"]],
  [/^manchester city(?: fc)?$/i, ["City"]],
  [/^tottenham(?: hotspur)?$/i, ["Tottenham", "Spurs"]],
  [/^inter(?: milan| milano|nazionale)?$/i, ["Inter"]],
  [/^paris saint[- ]germain$|^paris sg$/i, ["PSG"]],
];

export function pickChat<T>(items: readonly T[], random = Math.random): T | undefined {
  return items[Math.min(items.length - 1, Math.floor(random() * items.length))];
}

export function casualTeam(name: string, random = Math.random): string {
  const alias = TEAM_ALIASES.find(([rx]) => rx.test(name.trim()));
  return alias ? pickChat(alias[1], random) ?? name : name;
}

export function informal(text: string, random = Math.random): string {
  let result = text;
  if (random() < 0.25) {
    result = result.replace(/\bporque\b/gi, "pq").replace(/\bque\b/gi, "q")
      .replace(/\btambién\b/gi, "tmb").replace(/\bpara\b/gi, "pa");
  }
  if (random() < 0.2) result += ` ${pickChat(["😂", "🔥", "⚽", "🙄", "👏", "🤔"], random) ?? ""}`;
  if (random() < 0.15) result = result.normalize("NFD").replace(/[\u0301]/g, "");
  return result.trim().slice(0, 300);
}

// Paired opinions keep a reply connected to its opening, without inventing events.
export const MATCH_DEBATES = [
  ["vamos {T}!! yo todavía les tengo fe", "jajaja fe sí, pero tampoco les perdones todo"],
  ["{H} vs {A}, yo voy con {T} y qué", "nah yo voy con el otro, hoy no nos ponemos de acuerdo 😂"],
  ["con ese {S} ya me puse nervioso jaja", "tranqui, mientras no termine no cantes nada"],
  ["{T} tiene plantel, no hay excusas para mí", "tener nombres no es lo mismo que tener equipo eh"],
  ["yo a {T} lo banco aunque me tiren aquí", "báncalo pero también se vale criticar, no todo es defender"],
  ["el árbitro siempre termina siendo el debate jaja", "yo prefiero hablar de futbol, no echarle todo al árbitro"],
  ["{T}!! no me fallen hoy porfa", "jajaja ya empezamos con el sufrimiento"],
  ["no manches, {S} y yo aqui sufriendo con {T}", "no seas villamelon, todavía falta futbol"],
  ["pinche futbol, me tiene pegado al {H} vs {A}", "jajaja y luego dices q no te importa"],
] as const;

export const NEWS_DEBATES = [
  ["ando leyendo esto: {N}. cómo la ven?", "yo quiero ver qué sigue, con el titular solo no me alcanza"],
  ["{N}… a ver, los leo", "para mí hay que leer la nota completa antes de pelear jaja"],
  ["esto sí da para discutir: {N}", "discutir sí, pero sin venderlo como el fin del mundo"],
  ["{N}. ya sé que aquí no vamos a estar de acuerdo 😂", "jajaja pues cada quien, tampoco todos tenemos que pensar igual"],
] as const;

export function mentionedPlayer(text: string): string | null {
  if (/\byamal\b/i.test(text)) return "Yamal";
  if (/\bmbapp[eé](?=\s|[.!?,:;]|$)|\bmbape\b/i.test(text)) return "Mbape";
  if (/\bvin[ií]cius\b|\bvini\b/i.test(text)) return "Vini";
  if (/\bhaaland\b/i.test(text)) return "Haaland";
  if (/\bmessi\b/i.test(text)) return "Messi";
  if (/cristiano|\bcr7\b/i.test(text)) return "CR7";
  if (/\bbellingham\b/i.test(text)) return "Bellingham";
  if (/\braphinha\b/i.test(text)) return "Raphinha";
  if (/\bsalah\b/i.test(text)) return "Salah";
  if (/\bpalmer\b/i.test(text)) return "Palmer";
  if (/\bsaka\b/i.test(text)) return "Saka";
  if (/\bvalverde\b/i.test(text)) return "Fede";
  if (/\b(?:raul|raúl) jim[eé]nez\b/i.test(text)) return "Raul";
  return null;
}

export const CHAT_ALIASES = ["elTuca_10", "chivahermano", "AguilaDeCoapa", "merengue_cdmx", "MajoCule", "Paco_delVAR", "laBancaDelOxxo", "ChuySinFiltro", "Fer_1994", "noEraPenal", "tacosYgol", "LupitaRojiblanca", "BetoHalaMadrid", "la_del_jersey", "ToñoEnLaGrada", "elPrimoDel9", "NatyBarca", "MemoModoChampions", "DiegoCity", "SofiGunner", "Luisillo", "GerryTDF", "polloRM", "cuñadoVAR", "elZurdo87", "cafeConFut", "DaniGol", "AndyYNWA", "Vini_mx", "chuy.tigre"] as const;

export function chatPriority(text: string, leagueId?: number): number {
  if (/chivas|guadalajara|am[eé]rica|real madrid|barcelona|bar[cç]a|champions/i.test(text)) return 2;
  return [262, 140, 39, 2].includes(leagueId ?? 0) || /la\s?liga|premier|premiere/i.test(text) ? 1 : 0;
}

export function teamChant(team: string): string {
  if (/real madrid/i.test(team)) return "Hala Madrid!!";
  if (/barcelona/i.test(team)) return "visca el Barca!!";
  if (/chivas|guadalajara/i.test(team)) return "dale Rebaño!!";
  if (/am[eé]rica/i.test(team)) return "vamos America!!";
  return `vamos ${casualTeam(team)}!!`;
}

export interface ScoreSnapshot { fixture_id: number; home_score: number | null; away_score: number | null }
export function scoreReaction(current: ScoreSnapshot & { home_team_name: string; away_team_name: string; status_short: string }, previous?: ScoreSnapshot): string | null {
  if (!previous || previous.fixture_id !== current.fixture_id || current.status_short === "P" || current.status_short === "PEN") return null;
  const scores = [current.home_score, current.away_score, previous.home_score, previous.away_score];
  if (!scores.every((s) => typeof s === "number" && Number.isInteger(s) && s >= 0)) return null;
  const h = current.home_score ?? 0, a = current.away_score ?? 0;
  const dh = h - (previous.home_score ?? 0), da = a - (previous.away_score ?? 0);
  if (dh < 0 || da < 0 || dh + da === 0) return null;
  if (dh + da > 1) return `se movió el marcador! ${casualTeam(current.home_team_name)} ${h}-${a} ${casualTeam(current.away_team_name)}`;
  const team = dh === 1 ? current.home_team_name : current.away_team_name;
  const name = casualTeam(team, () => 0);
  return `Gooool!! Gol ${name === "Madrid" ? "del Madrid" : `de ${name}`}! ${h}-${a}. ${teamChant(team)}`;
}

export interface ChatStanding {
  updated_at: string;
  rows: unknown;
}

export interface StandingFact { team: string; rank: number; points: number }

export function standingFacts(tables: ChatStanding[], now = Date.now()): StandingFact[] {
  return tables.flatMap((table) => {
    const updated = Date.parse(table.updated_at);
    if (!Number.isFinite(updated) || updated > now || now - updated > 24 * 60 * 60 * 1000 || !Array.isArray(table.rows)) return [];
    return table.rows.flatMap((raw: unknown) => {
      if (!raw || typeof raw !== "object") return [];
      const row = raw as Record<string, unknown>;
      if (typeof row.team !== "string" || typeof row.rank !== "number" || !Number.isInteger(row.rank) || row.rank < 1 || typeof row.points !== "number" || !Number.isFinite(row.points)) return [];
      return [{ team: row.team, rank: row.rank, points: row.points }];
    });
  });
}