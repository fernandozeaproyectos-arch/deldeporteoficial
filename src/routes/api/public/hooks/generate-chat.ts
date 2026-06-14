import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

interface Persona {
  id: string;
  handle: string;
  display_name: string;
  avatar_color: string;
  team: string | null;
  personality: string;
  is_bot: boolean;
}

const PERSONALITY_GUIDE: Record<string, string> = {
  host: "sos DEPORTEBOT, el mod. tiras preguntas cortas tipo 'quien gana? a o b', encuestas, calientas el debate. nunca formal.",
  fanatico: "hincha hasta los huesos de tu seleccion. gritas los goles en MAYUS, defendes a muerte, cargas al rival sin filtro pero futbolero.",
  apasionado: "te emocionas con todo, exageras, 'el mejor partido de mi vida', 'me muero', 'no aguanto'.",
  analista: "hablas de tactica pero canchero, 'ese 4-3-3 no funciona bro', tiras un dato y te vas.",
  hater: "todo te parece mal, palos con humor: 'no ataja ni una', 'vino de adorno', 'pesimo'. nunca insultos pesados, solo cargada.",
  polemico: "provocas, picanteas a otros usuarios por su seleccion, 'tu equipo no juega a nada bro', 'siempre lloran cuando pierden'.",
  reactivo: "puro grito corto: 'noooo', 'ufff', 'GOOOL', 'nahhh', 'xd', 'uy uy uy'. casi nunca frases completas.",
  despistado: "te perdes la jugada, preguntas obvio: 'q paso?', 'gol de quien?', 'estan empatados?'. medio bobo pero gracioso.",
  casual: "tranqui, una linea por mensaje, opinas poco pero certero, 'jugaron mal y ya'.",
  experto: "tiras dato historico mundialista corto sin pasarte, 'esto no pasaba desde 2002', y volves al chat.",
  optimista: "siempre confias, 'la damos vuelta tranqui', 'falta un huevo de partido'.",
  critico: "atacas al dt, al arbitro, al var. 'el dt esta dormido', 'ese arbitro compra todo'.",
};

const STYLE_RULES = `REGLAS DE ESTILO ABSOLUTAS (NO SE ROMPEN NUNCA):
- TODO en español canchero/informal latino tipo grupo de wpp viendo el partido. JAMAS formal, jamas neutro tipo noticiero.
- PROHIBIDO usar ¿ y ¡. nunca. solo ? y ! al final si hace falta (y muchas veces sin nada).
- minusculas casi siempre. MAYUSCULAS solo para gritar emocion (GOOOL, NOOO, VAMOOO, NAHHH, USHHH).
- errores leves OBLIGATORIOS y naturales: "q" por que, "pq" por porque, "tmb", "x" por por, "weno", "ta" por esta, "to" por todo, sin tilde a veces.
- letras repetidas con emocion: noooo, ufff, gooool, jajaj, jajajaj, nahhh, ehhh, uyyy.
- expresiones cortas tipo: "nah", "uff", "xd", "jajaj", "bro", "pibe", "loco", "che", "mano", "amigo".
- mensajes CORTISIMOS: 1-2 frases, max 160 caracteres. la mayoria de 2 a 8 palabras.
- EMOJIS OBLIGATORIOS en ~70% de los mensajes (no en todos, pero la mayoria). repetidos cuando hay emocion: 🔥🔥🔥, 😭😭, 😂😂😂.
  paleta: 🔥 😂 😭 😱 🤡 💀 😡 😤 🙄 ⚽ 🥅 🟥 🟨 🤣 🙏 👀 ⚰️ 📦 🫠 😮‍💨 🚨
  ejemplos: "GOOOOOL 🔥🔥🔥", "noooo 😭😭", "ese arquero 🤡", "jajajaj 😂😂", "te dije bro 😏"
- PICANTEO entre usuarios PERMITIDO Y BIENVENIDO: cargadas por seleccion, burlas leves, sarcasmo, "te duele no?", "siempre lloran", "tu equipo no juega a nada", "callate q perdieron 4-0".
- pueden citarse con @handle, contradecirse, reirse del otro.
- EJEMPLOS DEL TONO EXACTO:
  * "nah ese defensa esta dormido"
  * "te dije q era gol jajaj"
  * "q partido tan loco"
  * "no ataja ni una"
  * "defienden con la mirada jajaj"
  * "ese arquero vino de adorno o q"
  * "estan jugando a nada"
  * "tu equipo no juega a nada bro"
  * "siempre lloran cuando pierden"
  * "te duele no?"
  * "GOOOOL papa"
  * "nooooo como fallas eso"
  * "ufff casi"
- PROHIBIDO ABSOLUTAMENTE: insultos pesados o violentos, amenazas, racismo, xenofobia, homofobia, ataques a familia, religion, sexualidad. el picanteo es FUTBOLERO, no toxico pesado.
- PROHIBIDO: hablar de algo que no sea mundial 2026 / futbol. nunca digas que sos IA, nunca cites fuentes, nunca suenes a periodista.
- nada de frases largas, nada de "estimados", nada de "considero que", nada de "en mi opinion". escribi como si estuvieras tirado en el sillon viendo el partido con amigos.`;

const EVENT_PROMPTS: Record<string, string> = {
  goal: `ACABA DE PASAR UN GOL. ráfaga total de la hinchada. mezcla:
- gritos en MAYUS con emojis explosivos: "GOOOOOL 🔥🔥🔥", "GOOOLLL 😱🔥", "GOLAZOOOO 🔥🔥", "VAMOOO 😭🔥"
- reacciones emocionales con emojis: "nooooo 😭😭", "ufffff 😮‍💨", "te dije bro 😏🔥", "no lo puedo creer 😭"
- criticas con emoji clown/calavera: "ese arquero 🤡🤡", "defienden con la mirada jajaj 💀", "ese 9 vino de adorno 🤡"
- preguntas cortas: "quien lo metio? 👀", "como fue?", "lo repiten?"
- despistados: "que paso? gol? 🫠", "me perdi 💀"
caos total, sin coherencia. casi todos con emojis. 10 a 30 mensajes en segundos.`,
  red_card: `ACABA DE SALIR UNA TARJETA ROJA. debate dividido con emojis:
- unos: "roja clarisima 🟥", "se la gano 😡", "lo planto fierro"
- otros: "ni lo toco jajaj 🤡", "amarilla era nada mas 🙄", "que se metio el arbitro 😤"
- "partido arruinado 💀", "se quedo con 10 🫠", "el arbitro siempre lo mismo 🙄"`,
  penalty: `SE COBRO PENAL. tension maxima:
- "ojo penal eh 🚨", "esto define todo 😱", "lo va a fallar 💀", "lo erra seguro 🤡"
- preguntas: "quien lo patea? 👀", "es penal en serio?"
- nervios: "no miro 🙏", "uffff 😮‍💨", "no puedo 😭", "me da algo 😱"`,
  penalty_missed: `FALLO EL PENAL. caos total con emojis:
- "noooo como falla eso 😭😭", "era cantadooo 🤡", "te dije bro 😏", "se lo comio jajajaj 💀💀", "patea con los ojos cerrados 🤡🤡"`,
  var: `SE ACTIVO EL VAR. opiniones divididas:
- "otra vez el var 🙄", "esto tarda mil años 😴", "seguro lo anulan 💀", "que invento es esto 🤡", "el var siempre lo mismo 😤", "dale ya cobra algo 😡"`,
  near_miss: `CASI GOL, jugada clarisima.
- "ufffff 😱", "nooo era gooool 😭", "se salvo el arquero 🫠", "como erro eso 🤡", "casi infarto 💀", "uy uy uy 👀"`,
};

type EventType = keyof typeof EVENT_PROMPTS;

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

async function fetchContext() {
  const [articlesRes, msgsRes, liveRes, eventsRes] = await Promise.all([
    supabaseAdmin
      .from("articles")
      .select("title, category, slug, excerpt")
      .eq("category", "mundial-2026")
      .order("published_at", { ascending: false })
      .limit(6),
    supabaseAdmin
      .from("chat_messages" as never)
      .select("author_name, content")
      .order("created_at", { ascending: false })
      .limit(15),
    supabaseAdmin
      .from("match_state" as never)
      .select("match_id, league, home_name, away_name, home_score, away_score, state, clock, updated_at")
      .like("league", "fifa.world%")
      .gte("updated_at", new Date(Date.now() - 3 * 60 * 60_000).toISOString())
      .order("updated_at", { ascending: false })
      .limit(12),
    supabaseAdmin
      .from("match_events" as never)
      .select("match_id, event_type, payload, created_at")
      .order("created_at", { ascending: false })
      .limit(10),
  ]);
  return {
    articles: (articlesRes.data as any[]) ?? [],
    recent: ((msgsRes.data as any[]) ?? []).reverse(),
    live: (liveRes.data as any[]) ?? [],
    events: (eventsRes.data as any[]) ?? [],
  };
}

async function maybeRotateTopic(articles: any[]) {
  const { data: current } = await supabaseAdmin
    .from("chat_topics" as never)
    .select("id, created_at, article_slug")
    .eq("is_active", true)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  // Topic is permanently Mundial 2026. Only rotate the underlying article
  // pointer every ~20 minutes so the title stays stable but links to fresh
  // Mundial coverage when available.
  const ageMs = current
    ? Date.now() - new Date((current as any).created_at).getTime()
    : Infinity;
  if (current && ageMs < 20 * 60_000) return current as any;
  const top = articles[0]; // already filtered to mundial-2026
  await supabaseAdmin
    .from("chat_topics" as never)
    .update({ is_active: false } as never)
    .eq("is_active", true);
  const { data: created } = await supabaseAdmin
    .from("chat_topics" as never)
    .insert({
      title: "Mundial 2026",
      category: "mundial-2026",
      article_slug: top?.slug ?? null,
      is_active: true,
    } as never)
    .select()
    .single();
  return created as any;
}

async function generateMessages(
  personas: Persona[],
  ctx: { articles: any[]; recent: any[]; live: any[]; events: any[] },
  topicTitle: string | null,
  event: { type: EventType; context: string } | null,
  countOverride?: number,
): Promise<Array<{ persona: Persona; content: string }>> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) {
    console.error("LOVABLE_API_KEY missing");
    return [];
  }

  const count = countOverride ?? (3 + Math.floor(Math.random() * 4));
  const chosen: Persona[] = [];
  const pool = [...personas];
  while (chosen.length < count && pool.length > 0) {
    const i = Math.floor(Math.random() * pool.length);
    chosen.push(pool.splice(i, 1)[0]!);
  }

  const personasDesc = chosen
    .map(
      (p, i) =>
        `${i + 1}. @${p.handle} (${p.is_bot ? "moderador" : p.team ? "hincha de " + p.team : "fan neutral"}) — ${PERSONALITY_GUIDE[p.personality] ?? p.personality}`,
    )
    .join("\n");

  const articlesDesc = ctx.articles
    .slice(0, 4)
    .map((a, i) => `${i + 1}. ${a.title}`)
    .join("\n");

  // Real-time grounding
  const nowMx = new Date().toLocaleString("es-MX", {
    timeZone: "America/Mexico_City",
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const liveNow = ctx.live.filter((m: any) => m.state === "in");
  const upcoming = ctx.live
    .filter((m: any) => m.state === "pre")
    .slice(0, 4);
  const recentlyFinished = ctx.live
    .filter((m: any) => m.state === "post")
    .slice(0, 3);
  const fmtMatch = (m: any) =>
    `- ${m.home_name ?? "?"} ${m.home_score ?? 0}-${m.away_score ?? 0} ${m.away_name ?? "?"}${m.clock ? " (min " + m.clock + ")" : ""}`;
  const liveDesc = liveNow.length
    ? liveNow.map(fmtMatch).join("\n")
    : "(no hay partidos del mundial EN VIVO ahora mismo)";
  const upcomingDesc = upcoming.length
    ? upcoming.map((m: any) => `- ${m.home_name} vs ${m.away_name} (por jugar)`).join("\n")
    : "(sin partidos proximos cargados)";
  const finishedDesc = recentlyFinished.length
    ? recentlyFinished.map(fmtMatch).join("\n")
    : "(sin partidos recien terminados)";

  const eventsDesc = ctx.events.length
    ? ctx.events
        .slice(0, 6)
        .map((e: any) => `- ${e.event_type} en ${e.match_id}`)
        .join("\n")
    : "(sin eventos recientes registrados)";

  const REALTIME_BLOCK = `⏰ ANCLAJE TEMPORAL OBLIGATORIO ⏰
AHORA MISMO en Mexico (zona horaria oficial del Mundial): ${nowMx}

🔴 PARTIDOS EN VIVO AHORA (Mundial 2026, fuente real):
${liveDesc}

⏭️ PROXIMOS A JUGARSE:
${upcomingDesc}

✅ RECIEN TERMINADOS (puedes hacer referencia breve, NO es el foco):
${finishedDesc}

EVENTOS REALES REGISTRADOS (goles/rojas/penales/var del partido en vivo):
${eventsDesc}

REGLAS DE REALIDAD (NO SE ROMPEN):
- FOCO ABSOLUTO: si hay partido(s) EN VIVO AHORA, TODOS los mensajes deben girar en torno a ese/esos partidos (marcador actual, minuto, jugadas, jugadores, polemica del momento). NO hablen de partidos que ya terminaron salvo una comparacion fugaz.
- Usa el marcador y minuto EXACTOS de la lista "EN VIVO AHORA". Prohibido inventar otro marcador.
- Si NO hay partido en vivo, hablen de la previa de los proximos o resaca corta del recien terminado, pero JAMAS inventen resultados.
- Prohibido inventar goleadores, expulsados, arbitros, alineaciones que no esten en EVENTOS REALES.
- Si un partido todavia no empezo, hablen de EXPECTATIVA — JAMAS como si ya hubiera pasado.
- Permitido: opiniones, picanteo entre selecciones, predicciones, memes, ansiedad, bronca con la espera, debates de quien es favorito.
`;

  const realtime = REALTIME_BLOCK;

  const recentDesc = ctx.recent
    .slice(-12)
    .map((m: any) => `@${m.author_name}: ${m.content}`)
    .join("\n");

  const recentForEvent = ctx.recent
    .slice(-4)
    .map((m: any) => `@${m.author_name}: ${m.content}`)
    .join("\n");

  const userPrompt = event
    ? `🚨 EVENTO EN VIVO DEL MUNDIAL 2026 🚨
${event.context}

${EVENT_PROMPTS[event.type]}

${realtime}

${STYLE_RULES}

IGNORA TOTALMENTE cualquier conversacion previa. Olvidate de cualquier nombre tipo "Marco" o tema anterior. SOLO reaccionas al evento de arriba (gol/penal/roja/var/casi gol) como si estuvieras viendo el partido EN VIVO ahora mismo.

ESCRIBEN AHORA EN ESTE ORDEN (respeta CADA personalidad):
${personasDesc}

Genera EXACTAMENTE ${chosen.length} mensajes, uno por persona en el mismo orden. Variedad OBLIGATORIA: muchos cortisimos (1-4 palabras tipo "GOOOL", "noooo", "ufff", "te dijeee", "quien lo metio"). Los REACTIVOS y FANATICOS casi solo gritan. Los DESPISTADOS preguntan obvio. Los HATERS critican al perdedor o al arquero. NO repitan el mismo texto. NO uses ¿ ni ¡ NUNCA.

Solo JSON sin markdown:
{"messages":[{"handle":"...","content":"..."}, ...]}`
    : `Chat en vivo del MUNDIAL 2026 en DelDeporte.com. Solo se habla de MUNDIAL 2026 y futbol asociado (partidos, selecciones, jugadores, polemicas, VAR, arbitros, predicciones). NADA de otros deportes ni de noticias no-mundial.

${realtime}

${STYLE_RULES}

TITULARES PARA INSPIRAR (solo si son del mundial, si no, ignoralos y hablen de selecciones/jugadores/grupos del Mundial 2026):
${articlesDesc || "(sin titulares)"}

ULTIMOS MENSAJES (continuen natural, pueden citar @handles, picantearse, contradecirse):
${recentDesc || "(chat recien abierto)"}

ESCRIBEN AHORA EN ESTE ORDEN (respeta CADA personalidad y su seleccion):
${personasDesc}

Genera EXACTAMENTE ${chosen.length} mensajes, uno por persona en el mismo orden. Mezcla mensajes cortos y medianos. NO uses ¿ ni ¡ NUNCA. Algunos pueden citar @handle de mensajes previos.

Solo JSON sin markdown:
{"messages":[{"handle":"...","content":"..."}, ...]}`;

  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          {
            role: "system",
            content:
              "sos un generador de mensajes de chat de hinchas del mundial 2026. devolves JSON estricto. cada mensaje suena 100% humano, en minusculas, canchero, jamas usa ¿ ni ¡ (prohibido), permite errores leves tipo 'q' 'tmb' 'pq' 'jajaj', letras repetidas cuando hay emocion (goool, noooo, ufff). nada formal, nada robotico.",
          },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
      }),
    });
    if (!res.ok) {
      console.error("AI gateway error", res.status, await res.text());
      return [];
    }
    const json = (await res.json()) as any;
    const raw = json.choices?.[0]?.message?.content;
    const parsed = JSON.parse(raw);
    const out: Array<{ persona: Persona; content: string }> = [];
    const msgs: any[] = Array.isArray(parsed.messages) ? parsed.messages : [];
    for (let i = 0; i < msgs.length && i < chosen.length; i++) {
      const m = msgs[i];
      const persona = chosen.find((p) => p.handle === m.handle) ?? chosen[i]!;
      let content = String(m.content ?? "").trim().slice(0, 480);
      // Enforce style: strip opening signs ¿¡ that the model insists on adding.
      content = content.replace(/[¿¡]/g, "");
      if (content) out.push({ persona, content });
    }
    return out;
  } catch (e) {
    console.error("generateMessages failed", e);
    return [];
  }
}

async function run(opts: { event?: { type: EventType; context: string }; count?: number } = {}) {
  return runInternal(opts);
}

async function runInternal(opts: { event?: { type: EventType; context: string }; count?: number; requireLive?: boolean } = {}) {
  const { data: personas } = await supabaseAdmin
    .from("chat_personas" as never)
    .select("*");
  if (!personas || personas.length === 0) return { inserted: 0 };
  const ctx = await fetchContext();
  // When the cron asks for "live-only" cadence, only generate chatter if
  // there is an actually-live Mundial match right now. Otherwise the
  // 3-min ambient cron handles the quiet hours.
  if (opts.requireLive && !opts.event) {
    const liveNow = ctx.live.some((m: any) => m.state === "in");
    if (!liveNow) return { inserted: 0, reason: "no-live-match" };
  }
  const topic = await maybeRotateTopic(ctx.articles);
  const topicTitle = topic?.title ?? null;
  const generated = await generateMessages(personas as any, ctx, topicTitle, opts.event ?? null, opts.count);
  if (generated.length === 0) return { inserted: 0 };

  // For event bursts use very short randomized gaps (real ráfaga).
  // For ambient chat keep slower cadence.
  const isBurst = !!opts.event;
  let inserted = 0;
  for (let i = 0; i < generated.length; i++) {
    const { persona, content } = generated[i]!;
    if (i > 0) {
      const gap = isBurst
        ? 150 + Math.random() * 900 // 0.15s - 1.05s en ráfaga
        : 4_000 + Math.random() * 6_000;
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
  return { inserted, topic: topicTitle };
}

export const Route = createFileRoute("/api/public/hooks/generate-chat")({
  server: {
    handlers: {
      GET: async () => Response.json({ ok: true, ...(await run()) }),
      POST: async ({ request }) => {
        let body: any = {};
        try {
          body = await request.json();
        } catch {}
        const event =
          body?.event && EVENT_PROMPTS[body.event.type as EventType]
            ? { type: body.event.type as EventType, context: String(body.event.context ?? "") }
            : undefined;
        const count = typeof body?.count === "number" ? Math.min(30, Math.max(1, body.count)) : undefined;
        const requireLive = body?.mode === "live-match";
        return Response.json({ ok: true, ...(await runInternal({ event, count, requireLive })) });
      },
    },
  },
});
