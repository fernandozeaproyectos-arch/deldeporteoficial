import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const TOPICS: Record<string, string[]> = {
  "champions": [
    "Reacciones tras la final de la UEFA Champions League 2025/26 ganada por el PSG",
    "Análisis táctico del título de PSG en la Champions League 2026",
    "Los héroes del PSG en la conquista de la primera Champions de su historia",
    "Próximos pasos de los finalistas tras la Champions League 2025/26",
    "El impacto del título de Champions para el proyecto deportivo del PSG",
  ],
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
  "historias": [
    "Una historia humana detrás de un deportista destacado en esta temporada",
    "Crónica épica de una remontada inolvidable en el deporte reciente",
    "Perfil de una figura emergente del deporte mundial",
  ],
};

const CATEGORY_IMAGES: Record<string, string[]> = {
  "champions": [
    "https://images.unsplash.com/photo-1522778119026-d647f0596c20?w=1280&q=80",
    "https://images.unsplash.com/photo-1518604666860-9ed391f76460?w=1280&q=80",
    "https://images.unsplash.com/photo-1486286701208-1d58e9338013?w=1280&q=80",
  ],
  "mundial-2026": [
    "https://images.unsplash.com/photo-1517466787929-bc90951d0974?w=1280&q=80",
    "https://images.unsplash.com/photo-1551958219-acbc608c6377?w=1280&q=80",
    "https://images.unsplash.com/photo-1574629810360-7efbbe195018?w=1280&q=80",
    "https://images.unsplash.com/photo-1579952363873-27f3bade9f55?w=1280&q=80",
  ],
  "futbol": [
    "https://images.unsplash.com/photo-1551958219-acbc608c6377?w=1280&q=80",
    "https://images.unsplash.com/photo-1508098682722-e99c43a406b2?w=1280&q=80",
    "https://images.unsplash.com/photo-1459865264687-595d652de67e?w=1280&q=80",
  ],
  "formula-1": [
    "https://images.unsplash.com/photo-1568605117036-5fe5e7bab0b7?w=1280&q=80",
    "https://images.unsplash.com/photo-1503376780353-7e6692767b70?w=1280&q=80",
    "https://images.unsplash.com/photo-1583900985737-6d0495555783?w=1280&q=80",
  ],
  "historias": [
    "https://images.unsplash.com/photo-1517649763962-0c623066013b?w=1280&q=80",
    "https://images.unsplash.com/photo-1530549387789-4c1017266635?w=1280&q=80",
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

// Busca una foto real (prensa / Wikimedia / Openverse / GDELT) basada en la consulta.
async function fetchJson<T>(url: string, init?: RequestInit): Promise<T | null> {
  try {
    const res = await fetch(url, init);
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

async function searchWikimedia(query: string): Promise<string | null> {
  // Wikimedia Commons: muy buena cobertura de jugadores, clubes y estadios.
  const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=10&gsrsearch=${encodeURIComponent(
    query,
  )}&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=1280`;
  const data = await fetchJson<{
    query?: { pages?: Record<string, { imageinfo?: Array<{ thumburl?: string; url?: string; mime?: string; width?: number }> }> };
  }>(url, { headers: { "User-Agent": "DelDeporteBot/1.0 (contact@deldeporte.com)" } });
  const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
  const urls = pages
    .map((p) => p.imageinfo?.[0])
    .filter((i): i is NonNullable<typeof i> => !!i)
    .filter((i) => (i.mime ? /image\/(jpeg|png|webp)/.test(i.mime) : true))
    .filter((i) => (i.width ? i.width >= 600 : true))
    .map((i) => i.thumburl || i.url)
    .filter((u): u is string => !!u);
  if (!urls.length) return null;
  return urls[Math.floor(Math.random() * Math.min(urls.length, 5))]!;
}

async function searchOpenverse(query: string): Promise<string | null> {
  const url = `https://api.openverse.org/v1/images/?q=${encodeURIComponent(
    query,
  )}&page_size=20&mature=false`;
  const data = await fetchJson<{ results?: Array<{ url?: string; thumbnail?: string }> }>(url, {
    headers: { "User-Agent": "DelDeporteBot/1.0" },
  });
  const urls = (data?.results ?? [])
    .map((r) => r.url || r.thumbnail)
    .filter((u): u is string => typeof u === "string" && /\.(jpg|jpeg|png|webp)(\?|$)/i.test(u));
  if (!urls.length) return null;
  return urls[Math.floor(Math.random() * Math.min(urls.length, 8))]!;
}

// Bing Image Search HTML scrape — devuelve URLs de fotos REALES y RECIENTES.
// age-lt10080 = últimos 7 días | age-lt43200 = últimos 30 días.
async function searchBing(query: string, age: "week" | "month"): Promise<string[]> {
  const ageFilter = age === "week" ? "age-lt10080" : "age-lt43200";
  const url = `https://www.bing.com/images/search?q=${encodeURIComponent(
    query,
  )}&form=HDRSC2&first=1&qft=+filterui:${ageFilter}+filterui:photo-photo+filterui:imagesize-large`;
  try {
    const res = await fetch(url, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/123.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
      },
    });
    if (!res.ok) return [];
    const html = await res.text();
    // Decodifica `mediaurl=...` (URL real de la imagen original).
    const raw = [...html.matchAll(/mediaurl=([^&"]+)/g)].map((m) => {
      try {
        return decodeURIComponent(m[1]!);
      } catch {
        return m[1]!;
      }
    });
    const seen = new Set<string>();
    const urls: string[] = [];
    for (const u of raw) {
      if (!/^https?:\/\//.test(u)) continue;
      if (!/\.(jpe?g|png|webp)(\?|$)/i.test(u)) continue;
      if (seen.has(u)) continue;
      seen.add(u);
      urls.push(u);
      if (urls.length >= 15) break;
    }
    return urls;
  } catch {
    return [];
  }
}

export async function findRealNewsImage(query: string): Promise<string | null> {
  // Prioridad: fotos reales recientes (semana → mes). Wikimedia solo como último recurso.
  const week = await searchBing(query, "week");
  if (week.length) return week[Math.floor(Math.random() * Math.min(week.length, 6))]!;

  const month = await searchBing(query, "month");
  if (month.length) return month[Math.floor(Math.random() * Math.min(month.length, 6))]!;

  const wiki = await searchWikimedia(query);
  if (wiki) return wiki;

  const ov = await searchOpenverse(query);
  if (ov) return ov;

  return null;
}

async function runGeneration(limit = 8) {
  const created: string[] = [];
  const categories = Object.keys(TOPICS);
  const plan: Array<{ category: string; topic: string }> = [];
  // Ensure every category gets at least one fresh article per run
  for (const cat of categories) {
    plan.push({ category: cat, topic: pick(TOPICS[cat]!) });
  }
  // Then bias remaining slots toward Mundial 2026 and Champions
  const weighted = [
    "mundial-2026", "mundial-2026", "mundial-2026",
    "champions", "champions",
    "futbol", "futbol",
    "formula-1",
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
    const realImage = await findRealNewsImage(article.image_query || article.title);
    const image = realImage ?? pick(CATEGORY_IMAGES[category] ?? CATEGORY_IMAGES["futbol"]!);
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
