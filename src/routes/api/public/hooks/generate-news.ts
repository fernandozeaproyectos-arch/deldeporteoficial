import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { findRealNewsImage, titleToImageQuery } from "@/lib/news-images.server";

const TOPICS: Record<string, string[]> = {
  "mundial-2026": [
    "Últimas novedades del proceso clasificatorio rumbo al Mundial 2026",
    "Las sedes confirmadas para la Copa del Mundo 2026 en USA, México y Canadá",
    "Selecciones favoritas y candidatas sorpresa para el Mundial 2026",
    "Formato del Mundial 2026 con 48 selecciones: lo que debes saber",
    "Calendario y partidos clave previos al Mundial 2026",
    "Estrellas que llegan en su mejor momento al Mundial 2026",
    "Lo que está en juego en los amistosos FIFA previos al Mundial 2026",
  ],
  "futbol": [
    "Movimientos en el mercado de fichajes del fútbol europeo",
    "Resultados destacados de las principales ligas europeas",
    "Análisis del rendimiento de los clubes españoles esta jornada",
    "Premier League: lo último de la pelea por el título",
    "Serie A: protagonistas de la jornada",
  ],
  "formula-1": [
    "Resumen del último Gran Premio de la Fórmula 1 2026",
    "Análisis del campeonato de pilotos de F1 2026",
    "Novedades técnicas en las escuderías de Fórmula 1",
    "Lo que dejó la clasificación del próximo Gran Premio",
  ],
  "nba": [
    "Resultados destacados de la jornada en la NBA",
    "Análisis de las franquicias favoritas al título de la NBA",
    "Rendimiento de las estrellas latinas y europeas en la NBA",
    "Traspasos y rumores recientes en la NBA",
  ],
  "tenis": [
    "Lo último de los Grand Slam y el circuito ATP",
    "WTA: protagonistas de la semana en el circuito femenino",
    "Análisis del ranking ATP y WTA tras los últimos torneos",
    "El estado de forma de las grandes figuras del tenis mundial",
  ],
  "nfl": [
    "Resumen de la jornada en la NFL",
    "Carrera por los playoffs en la NFL: candidatos y sorpresas",
    "Quarterbacks que están marcando la diferencia en la NFL",
    "Análisis del Super Bowl y las mejores apuestas de la temporada",
  ],
  "motogp": [
    "Resumen del último Gran Premio de MotoGP",
    "Análisis del Mundial de pilotos de MotoGP",
    "Pilotos revelación y duelos protagonistas de MotoGP",
    "Novedades técnicas en los equipos de MotoGP",
  ],
  "historias": [
    "Una historia humana detrás de un deportista destacado en esta temporada",
    "Crónica épica de una remontada inolvidable en el deporte reciente",
    "Perfil de una figura emergente del deporte mundial",
  ],
};

function slugify(s: string) {
  return s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 80);
}

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

interface GeneratedArticle {
  title: string;
  excerpt: string;
  content: string;
  image_query: string;
}

async function generateOne(category: string, topic: string): Promise<GeneratedArticle | null> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) {
    console.error("LOVABLE_API_KEY missing");
    return null;
  }

  const today = new Date().toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });

  const systemPrompt = `Eres redactor jefe de un portal profesional de noticias deportivas en español llamado DelDeporte.com. Escribes noticias originales, frescas y cercanas, con tono periodístico profesional. Hoy es ${today}. NUNCA menciones de dónde sacaste la información ni cites fuentes externas (no menciones "según ESPN", "según Marca", "fuentes informan", etc.). Escribe como redacción propia.`;

  const userPrompt = `Genera una noticia deportiva original sobre: "${topic}".

Devuelve EXCLUSIVAMENTE un JSON válido con este formato exacto (sin markdown, sin \`\`\`):
{
  "title": "Titular impactante de máximo 90 caracteres",
  "excerpt": "Bajada o resumen de 1-2 frases, máximo 200 caracteres",
  "content": "Cuerpo del artículo en español, entre 350 y 600 palabras, con 4-6 párrafos separados por dos saltos de línea (\\n\\n). Lenguaje periodístico profesional, datos concretos cuando sean conocidos públicamente, análisis y contexto. NO incluyas titulares dentro del cuerpo.",
  "image_query": "2 a 5 palabras EN INGLÉS para buscar una foto real de prensa que ilustre la noticia (nombres propios de equipos, jugadores, competición). Ejemplos: 'PSG Champions League trophy', 'Lionel Messi Argentina', 'Max Verstappen Red Bull'."
}`;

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
          { role: "system", content: systemPrompt },
          { role: "user", content: userPrompt },
        ],
        response_format: { type: "json_object" },
      }),
    });
    if (!res.ok) {
      console.error("AI gateway error", res.status, await res.text());
      return null;
    }
    const json = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const raw = json.choices?.[0]?.message?.content;
    if (!raw) return null;
    const parsed = JSON.parse(raw) as GeneratedArticle;
    if (!parsed.title || !parsed.content) return null;
    return parsed;
  } catch (e) {
    console.error("generateOne failed", e);
    return null;
  }
}

async function runGeneration(limit = 8) {
  const created: string[] = [];
  const categories = Object.keys(TOPICS);
  const plan: Array<{ category: string; topic: string }> = [];
  // Ensure every category gets at least one fresh article per run
  for (const cat of categories) {
    plan.push({ category: cat, topic: pick(TOPICS[cat]!) });
  }
  // Then bias remaining slots toward Mundial 2026
  const weighted = [
    "mundial-2026", "mundial-2026",
    "futbol", "futbol",
    "formula-1",
    "nba",
    "tenis",
    "nfl",
    "motogp",
    "historias",
  ];
  const remaining = Math.max(0, limit - categories.length);
  for (let i = 0; i < remaining; i++) {
    const cat = weighted[Math.floor(Math.random() * weighted.length)] ?? pick(categories);
    plan.push({ category: cat, topic: pick(TOPICS[cat]!) });
  }

  for (const { category, topic } of plan) {
    const article = await generateOne(category, topic);
    if (!article) continue;
    const baseSlug = slugify(article.title);
    const slug = `${baseSlug}-${Date.now().toString(36).slice(-5)}-${Math.random().toString(36).slice(2, 6)}`;
    const image = await findRealNewsImage(titleToImageQuery(article.image_query || article.title, category));
    if (!image) {
      console.warn(`[generate-news] skipped article without safe real image: ${article.title}`);
      continue;
    }
    const { error } = await supabaseAdmin.from("articles").insert({
      slug,
      title: article.title.slice(0, 180),
      excerpt: article.excerpt.slice(0, 280),
      content: article.content,
      category: category as never,
      image_url: image,
      featured: Math.random() < 0.2,
    });
    if (error) {
      console.error("insert failed", error);
      continue;
    }
    created.push(slug);
  }
  return created;
}

export const Route = createFileRoute("/api/public/hooks/generate-news")({
  server: {
    handlers: {
      GET: async () => {
        const created = await runGeneration(6);
        return Response.json({ ok: true, created });
      },
      POST: async ({ request }) => {
        let limit = 6;
        try {
          const body = (await request.json()) as { limit?: number };
          if (typeof body.limit === "number" && body.limit > 0 && body.limit <= 20) limit = body.limit;
        } catch {
          /* empty body ok */
        }
        const created = await runGeneration(limit);
        return Response.json({ ok: true, created });
      },
    },
  },
});
