// Deterministic conversation helpers; no AI or invented sporting facts.
const TEAM_ALIASES: [RegExp, string[]][] = [
  [/^(fc\s+)?barcelona$/i, ["Barca", "Barcelona"]],
  [/^atl[eé]tico(?: de)? madrid$/i, ["Atleti"]],
  [/^los angeles(?:\s+fc)?$|^lafc$/i, ["LA"]],
  [/^(club\s+)?am[eé]rica$/i, ["América", "America"]],
  [/^(cd\s+)?guadalajara$|^chivas(?: de guadalajara)?$/i, ["Chivas"]],
  [/^real madrid(?:\s+cf)?$/i, ["Madrid", "Real Madrid"]],
  [/^manchester united$/i, ["United"]],
  [/^manchester city$/i, ["City"]],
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
  return null;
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