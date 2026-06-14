import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { fetchRealNewsItems, sanitizeArticleImageUrl } from "@/lib/news-images.server";

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
}

interface Snapshot {
  matchId: string;
  homeName: string;
  awayName: string;
  homeScore: number;
  awayScore: number;
  clock: string;
}

interface PublishInput {
  matchId: string;
  eventType: "goal" | "red_card" | "penalty" | "var" | "kickoff" | "fulltime";
  snapshot: Snapshot;
  scorer?: string;
  extra?: string;
}

const TYPE_LABELS: Record<string, string> = {
  goal: "GOL",
  red_card: "Tarjeta roja",
  penalty: "Penal",
  var: "Revisión VAR",
  kickoff: "Arranca el partido",
  fulltime: "Final del partido",
};

async function rewriteEvent(input: PublishInput) {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return null;
  const s = input.snapshot;
  const headline = `${TYPE_LABELS[input.eventType]} en ${s.homeName} vs ${s.awayName}`;
  const factBlock = `Partido: ${s.homeName} ${s.homeScore} - ${s.awayScore} ${s.awayName}
Minuto: ${s.clock || "—"}
Evento: ${input.eventType}${input.scorer ? ` (autor: ${input.scorer})` : ""}
${input.extra ? `Detalle: ${input.extra}` : ""}
Torneo: Copa del Mundo FIFA 2026`;

  const systemPrompt = `Eres redactor en vivo de DelDeporte.com cubriendo la Copa del Mundo FIFA 2026. Escribes flashes urgentes de 1-2 párrafos basados ESTRICTAMENTE en los hechos dados. Nunca inventas datos. Español neutro, tono periodístico de última hora.`;

  const userPrompt = `Redacta un flash de última hora basado SOLO en estos hechos reales del Mundial 2026:

${factBlock}

Devuelve EXCLUSIVAMENTE JSON válido (sin markdown):
{
  "title": "Titular corto, máx 110 caracteres, fiel al hecho",
  "excerpt": "Bajada de 1 frase, máx 200 caracteres",
  "content": "Cuerpo de 120-200 palabras, 2-3 párrafos separados por \\n\\n. Solo usa los hechos arriba."
}`;

  try {
    const res = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: "google/gemini-2.5-flash",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
      }),
    });
    if (!res.ok) return null;
    const json = (await res.json()) as any;
    const raw = json.choices?.[0]?.message?.content;
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed.title || !parsed.content) return null;
    return parsed as { title: string; excerpt: string; content: string };
  } catch {
    return null;
  }
}

async function fetchEspnMatchImages(matchId: string, league: string): Promise<string[]> {
  try {
    const res = await fetch(
      `https://site.api.espn.com/apis/site/v2/sports/soccer/${league}/summary?event=${matchId}&lang=es&region=es`,
      { headers: { "user-agent": "DelDeporte/1.0" }, signal: AbortSignal.timeout(7000) },
    );
    if (!res.ok) return [];
    const json = (await res.json()) as any;
    const urls: string[] = [];
    const articles: any[] = json?.news?.articles ?? [];
    for (const a of articles) {
      for (const im of a?.images ?? []) {
        const u = String(im?.url ?? "");
        // Prefer real photos (not motion stills, not group/bracket graphics, not logos)
        if (!u.startsWith("https://a.espncdn.com/photo/")) continue;
        if (/(GRUPOS|BRACKET|FIXTURE|LOGO)/i.test(u)) continue;
        if (!/_16-9\.(jpg|jpeg|png)$/i.test(u)) continue;
        urls.push(u);
      }
    }
    for (const im of json?.article?.images ?? []) {
      const u = String(im?.url ?? "");
      if (u.startsWith("https://a.espncdn.com/photo/") && /_16-9\.(jpg|jpeg|png)$/i.test(u)) urls.push(u);
    }
    return [...new Set(urls)];
  } catch {
    return [];
  }
}

async function findEventImage(input: PublishInput, league: string): Promise<string | null> {
  const s = input.snapshot;
  // 1) Official ESPN match summary photos (real, contextual to this fixture)
  const espn = await fetchEspnMatchImages(input.matchId, league);
  for (const url of espn) {
    const { data: dup } = await supabaseAdmin
      .from("articles")
      .select("id")
      .eq("image_url", url)
      .limit(1);
    if (dup && dup.length > 0) continue;
    return url;
  }
  // 2) Real news fallback (Bing news + og:image extraction)
  const queries = [
    `${s.homeName} ${s.awayName} Mundial 2026`,
    `${s.homeName} vs ${s.awayName} Copa del Mundo 2026`,
    `${input.scorer ?? s.homeName} gol Mundial 2026`,
  ];
  for (const q of queries) {
    const items = await fetchRealNewsItems(q, 5);
    for (const it of items) {
      const safe = sanitizeArticleImageUrl(it.image);
      if (!safe) continue;
      const { data: dup } = await supabaseAdmin
        .from("articles")
        .select("id")
        .eq("image_url", safe)
        .limit(1);
      if (dup && dup.length > 0) continue;
      return safe;
    }
  }
  return null;
}

export async function publishLiveNews(input: PublishInput): Promise<string | null> {
  // 1. Validate match_id is active in Mundial 2026
  const { data: state } = await supabaseAdmin
    .from("match_state")
    .select("match_id, league, state")
    .eq("match_id", input.matchId)
    .maybeSingle();
  if (!state) {
    console.warn("[publishLiveNews] no match_state for", input.matchId);
    return null;
  }
  if (!String(state.league ?? "").startsWith("fifa.world")) {
    console.warn("[publishLiveNews] match not Mundial 2026", state.league);
    return null;
  }

  // 2. Buffer / dedup window — coalesce multiple events of the same type
  //    for the same match within a short window (e.g. several VAR pings
  //    or chained goal-confirmation events in the same minute). We dedupe
  //    by (match_id, event_type-base, clock-minute) AND by a 120s time
  //    window since the last published flash of the same type.
  const baseKey = `${input.eventType}-${input.snapshot.homeScore}-${input.snapshot.awayScore}-${input.snapshot.clock}`;
  const { data: sameKey } = await supabaseAdmin
    .from("articles")
    .select("id")
    .eq("match_id", input.matchId)
    .eq("event_type", baseKey)
    .limit(1);
  if (sameKey && sameKey.length > 0) return null;

  const windowSince = new Date(Date.now() - 120_000).toISOString();
  const { data: recentSameType } = await supabaseAdmin
    .from("articles")
    .select("id, event_type, published_at")
    .eq("match_id", input.matchId)
    .gte("published_at", windowSince)
    .ilike("event_type", `${input.eventType}-%`)
    .limit(5);
  if (recentSameType && recentSameType.length > 0) {
    // Already published a flash of this type in the last 2 minutes — skip
    // duplicates (multiple VAR pings, goal-revisions, etc.).
    console.log("[publishLiveNews] buffered: recent flash of same type", input.eventType);
    return null;
  }

  // 3. Generate news + image
  const article = await rewriteEvent(input);
  if (!article) return null;
  const image = await findEventImage(input, String(state.league));
  if (!image) {
    console.warn("[publishLiveNews] no real image found, skipping");
    return null;
  }

  const baseSlug = slugify(article.title);
  const slug = `${baseSlug}-${Date.now().toString(36).slice(-5)}-${Math.random().toString(36).slice(2, 6)}`;

  const { error } = await supabaseAdmin.from("articles").insert({
    slug,
    title: article.title.slice(0, 180),
    excerpt: article.excerpt.slice(0, 280),
    content: article.content,
    category: "mundial-2026" as never,
    image_url: image,
    featured: true,
    match_id: input.matchId,
    event_type: `${input.eventType}-${input.snapshot.homeScore}-${input.snapshot.awayScore}-${input.snapshot.clock}`,
  } as never);
  if (error) {
    console.error("[publishLiveNews] insert failed", error);
    return null;
  }
  return slug;
}
