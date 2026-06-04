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

// =====================================================================
// IMÁGENES REALES Y RELEVANTES POR NOTICIA
// Estrategia: buscamos en Bing News RSS artículos REALES sobre el tema,
// abrimos cada artículo y extraemos su `og:image` (la foto de portada
// que el medio eligió para esa misma noticia). Eso garantiza que la foto
// coincida con el contenido. Wikimedia queda como último fallback.
// =====================================================================

function decodeEntities(s: string): string {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

// Dominios/URLs claramente NO útiles como portada.
const BAD_HOST = /(myprivacy|consent|cookie|doubleclick|googletagmanager|youtube\.com\/img\/desktop|sb\.scorecardresearch|gstatic|google\.com\/logos|chartbeat|krxd|adsystem|amazon-adsystem|facebook\.com\/tr|paypal|gravatar|wp-content\/themes\/.+\/logo|favicon|sprite|placeholder|default[-_]?image)/i;
const BROWSER_UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

async function bingNewsLinks(query: string): Promise<string[]> {
  const url = `https://www.bing.com/news/search?q=${encodeURIComponent(query)}&format=rss`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": BROWSER_UA, "Accept-Language": "es-ES,es;q=0.9,en;q=0.8" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)];
    return items
      .map((m) => decodeEntities(m[1]!.match(/<link>([^<]+)<\/link>/)?.[1] ?? ""))
      .filter((u) => /^https?:\/\//.test(u));
  } catch {
    return [];
  }
}

async function extractOgImage(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, {
      redirect: "follow",
      headers: {
        "User-Agent": BROWSER_UA,
        Accept: "text/html,application/xhtml+xml",
        "Accept-Language": "es-ES,es;q=0.9,en;q=0.8",
      },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const finalHost = new URL(res.url).hostname;
    if (/consent|privacy|cookie/i.test(finalHost)) return null;
    const html = (await res.text()).slice(0, 200_000); // suficiente para <head>
    const candidates: string[] = [];
    const patterns = [
      /<meta[^>]+property=["']og:image:secure_url["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i,
      /<meta[^>]+name=["']twitter:image:src["'][^>]+content=["']([^"']+)["']/i,
      /<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i,
    ];
    for (const re of patterns) {
      const m = html.match(re);
      if (m?.[1]) candidates.push(decodeEntities(m[1]));
    }
    for (let c of candidates) {
      if (c.startsWith("//")) c = "https:" + c;
      if (c.startsWith("/")) c = new URL(c, res.url).toString();
      if (!/^https?:\/\//.test(c)) continue;
      if (BAD_HOST.test(c)) continue;
      // Excluir SVG/GIF (suelen ser logos) y data URIs.
      if (/\.(svg|gif)(\?|$)/i.test(c)) continue;
      if (c.startsWith("data:")) continue;
      return c;
    }
    return null;
  } catch {
    return null;
  }
}

async function searchWikimedia(query: string): Promise<string | null> {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=10&gsrsearch=${encodeURIComponent(
    query,
  )}&prop=imageinfo&iiprop=url|mime|size&iiurlwidth=1280`;
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "DelDeporteBot/1.0 (contact@deldeporte.com)" },
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      query?: {
        pages?: Record<
          string,
          { imageinfo?: Array<{ thumburl?: string; url?: string; mime?: string; width?: number }> }
        >;
      };
    };
    const pages = data?.query?.pages ? Object.values(data.query.pages) : [];
    const urls = pages
      .map((p) => p.imageinfo?.[0])
      .filter((i): i is NonNullable<typeof i> => !!i)
      .filter((i) => (i.mime ? /image\/(jpeg|png|webp)/.test(i.mime) : true))
      .filter((i) => (i.width ? i.width >= 600 : true))
      .map((i) => i.thumburl || i.url)
      .filter((u): u is string => !!u);
    if (!urls.length) return null;
    return urls[0]!;
  } catch {
    return null;
  }
}

// Encuentra una imagen real y relevante para `query`.
// Prueba varias queries (la principal y variantes), abre los primeros
// artículos de Bing News y devuelve el primer og:image válido.
export async function findRealNewsImage(query: string): Promise<string | null> {
  const queries = [query, `${query} 2026`, `${query} foto`];
  for (const q of queries) {
    const links = await bingNewsLinks(q);
    for (const link of links.slice(0, 6)) {
      const img = await extractOgImage(link);
      if (img) return img;
    }
  }
  const wiki = await searchWikimedia(query);
  if (wiki) return wiki;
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
