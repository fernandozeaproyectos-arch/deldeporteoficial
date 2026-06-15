import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// =====================================================================
// Chat generator SIN IA — usa plantillas + estado real de partidos.
// No consume créditos de Lovable AI. Funciona 24/7 mientras haya cron.
// =====================================================================

interface Persona {
  id: string;
  handle: string;
  display_name: string;
  avatar_color: string;
  team: string | null;
  personality: string;
  is_bot: boolean;
}

type EventType =
  | "goal"
  | "red_card"
  | "penalty"
  | "penalty_missed"
  | "var"
  | "near_miss"
  | "kickoff"
  | "fulltime";

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}
function pickN<T>(arr: T[], n: number): T[] {
  const pool = [...arr];
  const out: T[] = [];
  while (out.length < n && pool.length > 0) {
    out.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]!);
  }
  return out;
}
function chance(p: number) {
  return Math.random() < p;
}

// ---- Banco de frases por personalidad (ambient / partido en vivo) ----

const AMBIENT_BY_PERSONALITY: Record<string, string[]> = {
  host: [
    "quien gana hoy {home} o {away}? 👀",
    "a ver, opinen: {home} vs {away} como termina?",
    "pronostico rapido del {home}-{away}? 🔥",
    "quien es favorito hoy? 🤔",
    "marcador final del {home} vs {away}?",
    "encuesta: ¿pasa de fase {home}? 👀",
  ],
  fanatico: [
    "VAMOOO {team} 🔥🔥🔥",
    "hoy ganamos seguro 💪",
    "{team} hasta la muerte 🇲🇽",
    "nadie nos para hoy 😤",
    "se viene goleada de {team} 🔥",
    "mi {team} es otra cosa 😎",
  ],
  apasionado: [
    "no aguanto la espera 😭",
    "esto es lo mas lindo del año 🔥",
    "me muero si pierde {team} 😭😭",
    "el mundial me tiene mal jajaj",
    "ufff que ansiedad bro 😮‍💨",
    "no puedo con tanta emocion 😭",
  ],
  analista: [
    "ojo con la presion alta de {home}",
    "ese 4-3-3 no le esta funcionando a {away}",
    "falta un volante de contencion en {team}",
    "el lateral derecho de {away} es debil",
    "{team} juega mejor con la pelota",
    "partido de transiciones eh",
  ],
  hater: [
    "{team} no le gana a nadie 🤡",
    "ese 9 no la toca jajaj 💀",
    "el dt de {team} esta perdido",
    "defienden con la mirada 💀",
    "ese arquero vino de adorno 🤡",
    "nivel pobre el de hoy 🙄",
  ],
  polemico: [
    "el que diga que {team} juega bien miente 🤡",
    "siempre lloran cuando pierden 😏",
    "tu seleccion no juega a nada bro",
    "te duele admitirlo no? 😏",
    "callate q el año pasado perdieron feo",
    "siempre la misma excusa con el arbitro 🙄",
  ],
  reactivo: [
    "ufff",
    "nahhh",
    "uy uy uy 👀",
    "ehhh",
    "xd",
    "jajaj",
    "no manches",
    "ushhh 🔥",
  ],
  despistado: [
    "que paso? 🫠",
    "estan jugando ya?",
    "quien va ganando?",
    "que minuto va?",
    "me perdi un gol? 💀",
    "ya empezo?",
  ],
  casual: [
    "buen partido se viene",
    "veremos como sale",
    "{team} esta complicado",
    "esta parejo eh",
    "puede pasar de todo hoy",
  ],
  experto: [
    "esto no pasaba desde 2002",
    "{team} no le gana a {away} de visita hace 12 años",
    "ojo q en mundiales {team} arranca lento siempre",
    "el ultimo {home}-{away} fue 2014 y termino 1-1",
    "dato: {team} no pierde el primer partido desde 1998",
  ],
  optimista: [
    "la damos vuelta tranqui 💪",
    "falta un huevo de partido bro",
    "yo confio en {team} 🙏",
    "no se acaba nada todavia",
    "{team} va a ganar lo tengo 🔥",
  ],
  critico: [
    "el dt esta dormido 😴",
    "ese arbitro compra todo 🤡",
    "el var es un invento 🙄",
    "cambio mal el dt de {team}",
    "no se entiende el planteo de {team}",
  ],
};

const LIVE_BY_PERSONALITY: Record<string, string[]> = {
  host: [
    "minuto {clock} y va {home} {hs}-{as} {away} 🔥",
    "como termina esto? {home} {hs}-{as} {away}",
    "queda partido eh, {hs}-{as} todavia",
    "quien empata? quien define? 👀",
  ],
  fanatico: [
    "VAMOOO {team} 🔥🔥🔥",
    "no aflojen carajo 💪",
    "se gana hoy 😤",
    "{team} hasta el final 🔥",
    "DALEEEE {team} 🔥",
  ],
  apasionado: [
    "no puedo mirar 😭",
    "me da algo este partido 😱",
    "ufff que tension 😮‍💨",
    "me muero si nos empatan 😭",
    "que partidazo bro 🔥",
  ],
  analista: [
    "se le acabo la gasolina a {home}",
    "{away} esta sufriendo por las bandas",
    "ese cambio le dio aire a {team}",
    "ahora juegan por afuera, bien",
    "{team} bajo la intensidad ojo",
  ],
  hater: [
    "ese 9 no la toca ni de casualidad 🤡",
    "defienden con la mirada jajaj 💀",
    "el arquero de {away} es un colador",
    "que asco de partido 🙄",
    "ese mediocampo es de relleno 🤡",
  ],
  polemico: [
    "te dije que {team} no jugaba a nada",
    "siempre la misma historia con {team} 😏",
    "donde estan los hinchas de {away}? 👀",
    "lloran lloran y siguen perdiendo jajaj",
  ],
  reactivo: [
    "ufff",
    "nahhh",
    "uy uy uy 👀",
    "ehhh",
    "casi 😱",
    "GOLAZO casi 🔥",
    "no puede ser 💀",
  ],
  despistado: [
    "quien metio?",
    "como va? {hs}-{as}?",
    "que minuto es?",
    "me perdi algo? 🫠",
    "estan empatados todavia?",
  ],
  casual: [
    "esta interesante el partido",
    "{team} esta mejor",
    "esta parejo eh",
    "puede pasar cualquier cosa",
    "buen ritmo",
  ],
  experto: [
    "este resultado no pasaba hace años",
    "{team} no marca tanto desde el 2018",
    "ojo q los segundos tiempos de {team} son letales",
    "historicamente {home} sufre estos partidos",
  ],
  optimista: [
    "la damos vuelta seguro 💪",
    "falta mucho aun 🙏",
    "{team} la va a dar vuelta lo tengo 🔥",
    "no se acabo nada",
  ],
  critico: [
    "ese cambio fue malisimo 🙄",
    "el dt no entiende nada",
    "el arbitro esta cobrando todo para {team} 😡",
    "el var de nuevo 🤡",
  ],
};

// ---- Banco por evento ----

const GOAL_PHRASES = [
  "GOOOOOL 🔥🔥🔥",
  "GOLAZOOOO 😱🔥",
  "VAMOOOO 🔥🔥",
  "GOOOL de {team} 🔥",
  "noooo como mete eso 😭",
  "ufffff golazo 😮‍💨",
  "TREMENDO gol 🔥🔥🔥",
  "no lo puedo creer 😭",
  "te dije bro 😏🔥",
  "{team} GOOOL 🚨🚨",
  "GOOOOL papa 🔥",
  "se rompio el partido 😱",
  "quien lo metio? 👀",
  "como fue? lo repiten? 👀",
  "ese arquero 🤡🤡",
  "defienden con la mirada jajaj 💀",
  "me perdi! gol de quien? 🫠",
  "GOOOOOL {team} 🔥🔥🔥",
];

const RED_PHRASES = [
  "roja clarisima 🟥",
  "ni lo toco jajaj 🤡",
  "se la gano fuerte 😡",
  "amarilla era nada mas 🙄",
  "partido arruinado 💀",
  "se quedo con 10 🫠",
  "el arbitro siempre lo mismo 🙄",
  "lo plancho fierro 😱",
  "afuera se va 🟥",
  "que invento del arbitro 🤡",
];

const PEN_PHRASES = [
  "PENAL 🚨",
  "ojo penal eh 🚨",
  "lo va a fallar 💀",
  "lo erra seguro 🤡",
  "quien lo patea? 👀",
  "no miro 🙏",
  "uffff 😮‍💨",
  "me da algo 😱",
  "nervios totales 😭",
];

const PEN_MISS = [
  "noooo como falla eso 😭😭",
  "era cantadoooo 🤡",
  "te dije bro 😏",
  "se lo comio jajaj 💀",
  "patea con los ojos cerrados 🤡🤡",
  "increible erro 😱",
];

const VAR_PHRASES = [
  "otra vez el var 🙄",
  "esto tarda mil años 😴",
  "seguro lo anulan 💀",
  "que invento 🤡",
  "el var es un asco 😤",
  "dale ya cobra algo 😡",
];

const NEAR_PHRASES = [
  "ufffff 😱",
  "nooo era gooool 😭",
  "se salvo el arquero 🫠",
  "como erro eso 🤡",
  "casi infarto 💀",
  "uy uy uy 👀",
  "lo tuvo en la cabeza 😱",
];

const KICKOFF_PHRASES = [
  "ARRANCA {home} vs {away} 🔥",
  "vamos vamos vamos 🔥🔥",
  "que arranque esto 😤",
  "pongan el partido ya 📺",
  "ufff a sufrir otra vez 😮‍💨",
  "vamoooo {team} 🇲🇽🔥",
];

const FULLTIME_PHRASES = [
  "se acabooo {home} {hs}-{as} {away}",
  "FINAL 🔥",
  "que partidazo 😱",
  "que asco de partido 🙄",
  "{team} a casa 💀",
  "vamoooo {team} 🔥🔥",
  "lo dije 😏",
  "merecido el resultado",
];

const EVENT_PHRASES: Record<EventType, string[]> = {
  goal: GOAL_PHRASES,
  red_card: RED_PHRASES,
  penalty: PEN_PHRASES,
  penalty_missed: PEN_MISS,
  var: VAR_PHRASES,
  near_miss: NEAR_PHRASES,
  kickoff: KICKOFF_PHRASES,
  fulltime: FULLTIME_PHRASES,
};

// ---- Sustitucion de variables ----

function applyVars(
  template: string,
  ctx: {
    home?: string;
    away?: string;
    hs?: number | string;
    as?: number | string;
    clock?: string;
    team?: string;
  },
): string {
  return template
    .replace(/\{home\}/g, ctx.home ?? "el local")
    .replace(/\{away\}/g, ctx.away ?? "el visitante")
    .replace(/\{hs\}/g, String(ctx.hs ?? 0))
    .replace(/\{as\}/g, String(ctx.as ?? 0))
    .replace(/\{clock\}/g, ctx.clock ?? "?")
    .replace(/\{team\}/g, ctx.team ?? ctx.home ?? "su seleccion");
}

// ---- Contexto desde DB ----

async function fetchContext() {
  const [liveRes, recentMsgsRes] = await Promise.all([
    supabaseAdmin
      .from("match_state" as never)
      .select("match_id, league, home_name, away_name, home_score, away_score, state, clock, updated_at")
      .like("league", "fifa.world%")
      .gte("updated_at", new Date(Date.now() - 4 * 60 * 60_000).toISOString())
      .order("updated_at", { ascending: false })
      .limit(12),
    supabaseAdmin
      .from("chat_messages" as never)
      .select("content")
      .order("created_at", { ascending: false })
      .limit(20),
  ]);
  const live = (liveRes.data as any[]) ?? [];
  return {
    live,
    liveNow: live.filter((m) => m.state === "in"),
    upcoming: live.filter((m) => m.state === "pre"),
    recent: ((recentMsgsRes.data as any[]) ?? []).map((m) => m.content as string),
  };
}

async function maybeRotateTopic() {
  const { data: current } = await supabaseAdmin
    .from("chat_topics" as never)
    .select("id, created_at")
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (current) return current as any;
  const { data: created } = await supabaseAdmin
    .from("chat_topics" as never)
    .insert({
      title: "Mundial 2026",
      category: "mundial-2026",
      is_active: true,
    } as never)
    .select()
    .single();
  return created as any;
}

// ---- Generador principal SIN IA ----

function buildMessages(
  personas: Persona[],
  ctx: { liveNow: any[]; upcoming: any[]; recent: string[] },
  event: { type: EventType; matchId?: string; team?: string } | null,
  count: number,
): Array<{ persona: Persona; content: string }> {
  const chosen = pickN(personas, Math.min(count, personas.length));
  const out: Array<{ persona: Persona; content: string }> = [];
  const recentSet = new Set(ctx.recent.map((s) => s.toLowerCase().trim()));

  // Determinar match de evento (si aplica)
  let eventMatch: any | null = null;
  if (event?.matchId) {
    eventMatch = ctx.liveNow.find((m) => m.match_id === event.matchId) ?? null;
  }
  const fallbackMatch = eventMatch ?? ctx.liveNow[0] ?? ctx.upcoming[0] ?? null;

  for (const persona of chosen) {
    const personality = persona.personality;

    // Cada mensaje habla del partido en vivo (rotando si hay varios).
    // Si hay evento, todos hablan del partido del evento.
    const refMatch =
      eventMatch ??
      (ctx.liveNow.length > 0
        ? pick(ctx.liveNow)
        : fallbackMatch);

    const baseVars = refMatch
      ? {
          home: refMatch.home_name as string,
          away: refMatch.away_name as string,
          hs: refMatch.home_score ?? 0,
          as: refMatch.away_score ?? 0,
          clock: refMatch.clock ?? "",
        }
      : {};

    // Forzar que {team} sea uno de los dos equipos del partido en vivo,
    // ignorando la afiliación fija del persona si no coincide.
    const teamForPersona = refMatch
      ? pick([refMatch.home_name, refMatch.away_name])
      : persona.team ?? undefined;

    let pool: string[];
    if (event) {
      pool = EVENT_PHRASES[event.type] ?? GOAL_PHRASES;
    } else if (ctx.liveNow.length > 0) {
      pool = LIVE_BY_PERSONALITY[personality] ?? LIVE_BY_PERSONALITY.casual!;
    } else {
      pool = AMBIENT_BY_PERSONALITY[personality] ?? AMBIENT_BY_PERSONALITY.casual!;
    }

    // intentar hasta 6 veces no repetir
    let content = "";
    for (let tries = 0; tries < 6; tries++) {
      const tmpl = pick(pool);
      const candidate = applyVars(tmpl, {
        ...baseVars,
        team: event?.team ?? teamForPersona,
      });
      if (!recentSet.has(candidate.toLowerCase().trim())) {
        content = candidate;
        recentSet.add(candidate.toLowerCase().trim());
        break;
      }
    }
    if (!content) content = applyVars(pick(pool), { ...baseVars, team: teamForPersona });
    out.push({ persona, content });
  }
  return out;
}

async function runInternal(opts: {
  event?: { type: EventType; matchId?: string; team?: string };
  count?: number;
  requireLive?: boolean;
} = {}) {
  const { data: personas } = await supabaseAdmin.from("chat_personas" as never).select("*");
  if (!personas || (personas as any[]).length === 0) return { inserted: 0 };

  const ctx = await fetchContext();

  if (opts.requireLive && !opts.event && ctx.liveNow.length === 0) {
    return { inserted: 0, reason: "no-live-match" };
  }

  const topic = await maybeRotateTopic();
  const count = opts.count ?? (opts.event ? 4 + Math.floor(Math.random() * 6) : 3 + Math.floor(Math.random() * 4));
  const generated = buildMessages(personas as any, ctx, opts.event ?? null, count);
  if (generated.length === 0) return { inserted: 0 };

  const isBurst = !!opts.event;
  let inserted = 0;
  for (let i = 0; i < generated.length; i++) {
    const { persona, content } = generated[i]!;
    if (i > 0) {
      const gap = isBurst ? 150 + Math.random() * 900 : 2_500 + Math.random() * 5_000;
      await new Promise((r) => setTimeout(r, gap));
    }
    const { error } = await supabaseAdmin.from("chat_messages" as never).insert({
      persona_id: persona.id,
      author_type: persona.is_bot ? "bot" : "ai",
      author_name: persona.display_name,
      author_color: persona.avatar_color,
      team: persona.team,
      content,
      topic_id: topic?.id ?? null,
    } as never);
    if (!error) inserted++;
    else console.error("chat insert error", error);
  }
  return { inserted, mode: opts.event ? "event" : ctx.liveNow.length > 0 ? "live" : "ambient" };
}

export const Route = createFileRoute("/api/public/hooks/generate-chat")({
  server: {
    handlers: {
      GET: async () => Response.json({ ok: true, ...(await runInternal()) }),
      POST: async ({ request }) => {
        let body: any = {};
        try {
          body = await request.json();
        } catch {}
        const allowed: EventType[] = [
          "goal",
          "red_card",
          "penalty",
          "penalty_missed",
          "var",
          "near_miss",
          "kickoff",
          "fulltime",
        ];
        const event =
          body?.event && allowed.includes(body.event.type as EventType)
            ? {
                type: body.event.type as EventType,
                matchId: body.event.matchId ?? body.event.match_id,
                team: body.event.team,
              }
            : undefined;
        const count = typeof body?.count === "number" ? Math.min(30, Math.max(1, body.count)) : undefined;
        const requireLive = body?.mode === "live-match";
        return Response.json({ ok: true, ...(await runInternal({ event, count, requireLive })) });
      },
    },
  },
});
