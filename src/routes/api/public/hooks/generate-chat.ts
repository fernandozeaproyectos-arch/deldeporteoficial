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
  host: "Eres DEPORTEBOT, moderador oficial. Lanza preguntas, encuestas, polémicas, resume y anima el debate. Tono entusiasta y directo.",
  apasionado: "Eres un aficionado pasional. Hablas con emoción, exageras un poco, defiendes a tu equipo con orgullo.",
  analista: "Eres un analista con datos. Citas estadísticas creíbles, métricas, formaciones. Tono sobrio.",
  polemico: "Eres polémico y provocador. Sueltas opiniones picantes con humor, sin ofender personas.",
  optimista: "Eres optimista crónico. Siempre ves lo bueno aunque pierdan los tuyos.",
  critico: "Eres crítico ácido. Cuestionas decisiones del técnico, del árbitro, de jugadores.",
  experto: "Eres un experto con contexto histórico. Comparas con épocas anteriores y jugadores legendarios.",
  casual: "Eres un aficionado casual. Haces preguntas simples, comentas con naturalidad, usas pocos emojis.",
};

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

async function fetchContext() {
  const [articlesRes, msgsRes] = await Promise.all([
    supabaseAdmin
      .from("articles")
      .select("title, category, slug, excerpt")
      .order("published_at", { ascending: false })
      .limit(6),
    supabaseAdmin
      .from("chat_messages" as never)
      .select("author_name, content")
      .order("created_at", { ascending: false })
      .limit(15),
  ]);
  return {
    articles: (articlesRes.data as any[]) ?? [],
    recent: ((msgsRes.data as any[]) ?? []).reverse(),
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
  const ageMs = current
    ? Date.now() - new Date((current as any).created_at).getTime()
    : Infinity;
  // rotate every ~20 minutes or if missing
  if (ageMs < 20 * 60_000 && current) return current as any;
  if (articles.length === 0) return current;
  const top = articles[0];
  await supabaseAdmin.from("chat_topics" as never).update({ is_active: false } as never).eq("is_active", true);
  const { data: created } = await supabaseAdmin
    .from("chat_topics" as never)
    .insert({
      title: top.title,
      category: top.category,
      article_slug: top.slug,
      is_active: true,
    } as never)
    .select()
    .single();
  return created as any;
}

async function generateMessages(
  personas: Persona[],
  ctx: { articles: any[]; recent: any[] },
  topicTitle: string | null,
): Promise<Array<{ persona: Persona; content: string }>> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) {
    console.error("LOVABLE_API_KEY missing");
    return [];
  }

  const count = 3 + Math.floor(Math.random() * 4); // 3-6
  const chosen: Persona[] = [];
  const pool = [...personas];
  while (chosen.length < count && pool.length > 0) {
    const i = Math.floor(Math.random() * pool.length);
    chosen.push(pool.splice(i, 1)[0]!);
  }

  const personasDesc = chosen
    .map(
      (p, i) =>
        `${i + 1}. ${p.handle} (${p.is_bot ? "moderador" : p.team ? "hincha " + p.team : "aficionado"}) — ${PERSONALITY_GUIDE[p.personality] ?? p.personality}`,
    )
    .join("\n");

  const articlesDesc = ctx.articles
    .slice(0, 5)
    .map((a, i) => `${i + 1}. [${a.category}] ${a.title}`)
    .join("\n");

  const recentDesc = ctx.recent
    .slice(-10)
    .map((m: any) => `${m.author_name}: ${m.content}`)
    .join("\n");

  const userPrompt = `Estás generando mensajes para un chat en vivo de un portal deportivo en español llamado DelDeporte.com. La conversación debe sentirse 100% humana, espontánea, apasionada, a veces sarcástica, con rivalidad deportiva sana.

TEMA ACTUAL DEL CHAT: ${topicTitle ?? "actualidad deportiva"}

NOTICIAS RECIENTES PARA INSPIRAR EL DEBATE:
${articlesDesc || "(sin noticias todavía)"}

ÚLTIMOS MENSAJES DEL CHAT (para que la conversación continúe natural):
${recentDesc || "(chat recién abierto)"}

PERSONAS QUE VAN A ESCRIBIR AHORA, EN ORDEN:
${personasDesc}

Genera EXACTAMENTE ${chosen.length} mensajes, uno por persona y en el mismo orden. Reglas:
- 1 a 2 frases por mensaje, máximo 220 caracteres.
- Español natural y coloquial latinoamericano/español.
- Emojis ocasionales (no en todos los mensajes).
- Pueden reaccionar a los mensajes previos, contradecirse, hacer preguntas, lanzar polémicas, o aportar datos.
- Si la persona es DEPORTEBOT, lanza una pregunta abierta o una mini encuesta del tipo "¿Quién gana? 🅰 X 🅱 Y".
- NUNCA digas que eres IA. NUNCA cites fuentes externas.
- Prohibido: racismo, xenofobia, homofobia, amenazas, datos personales.

Devuelve SOLO un JSON válido con esta forma exacta (sin markdown):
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
              "Generas mensajes cortos de chat deportivo en español, en JSON estricto. Suenas humano, nunca robótico.",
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
      const content = String(m.content ?? "").trim().slice(0, 480);
      if (content) out.push({ persona, content });
    }
    return out;
  } catch (e) {
    console.error("generateMessages failed", e);
    return [];
  }
}

async function run() {
  const { data: personas } = await supabaseAdmin
    .from("chat_personas" as never)
    .select("*");
  if (!personas || personas.length === 0) return { inserted: 0 };
  const ctx = await fetchContext();
  const topic = await maybeRotateTopic(ctx.articles);
  const topicTitle = topic?.title ?? null;
  const generated = await generateMessages(personas as any, ctx, topicTitle);
  if (generated.length === 0) return { inserted: 0 };

  // Stagger inserts so they appear naturally over ~20-50 seconds
  let inserted = 0;
  for (let i = 0; i < generated.length; i++) {
    const { persona, content } = generated[i]!;
    // small variable delay between messages (skip on first to start fast)
    if (i > 0) await new Promise((r) => setTimeout(r, 4_000 + Math.random() * 6_000));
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
      POST: async () => Response.json({ ok: true, ...(await run()) }),
    },
  },
});
