import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { fetchRealNewsItems, sanitizeArticleImageUrl, type RealNewsItem } from "@/lib/news-images.server";

// Spanish-language news queries per category. Bing News will return real
// articles, and we'll use the original headline + description + og:image to
// build a coherent post (image always matches the underlying real story).
const CATEGORY_QUERIES: Record<string, string[]> = {
  "mundial-2026": [
    "Mexico vs Sudafrica Mundial 2026 partido inaugural",
    "partido inaugural Mundial 2026 Azteca",
    "Mexico Sudafrica alineacion Mundial 2026",
    "previa Mexico Sudafrica Copa del Mundo 2026",
    "ceremonia inauguracion Mundial 2026",
    "Mundial 2026 FIFA hoy",
    "Copa del Mundo 2026 selecciones",
    "sedes Mundial 2026 Estados Unidos Mexico Canada",
    "Mundial 2026 resultados en vivo",
    "Mundial 2026 grupos calendario",
    "Mundial 2026 figuras estrellas",
    "Mundial 2026 arbitros VAR",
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
  return arr[Math.floor(Math.random() * arr.length)]!;
}

// Acepta articulos relacionados con Mundial / Copa del Mundo / World Cup
// (no exige el año literal). Confiamos en que las queries ya son mundialistas.
const MUNDIAL_REGEX = /(mundial|copa\s*del\s*mundo|world\s*cup|fifa|seleccion|selecci[oó]n nacional)/i;
function isMundialRelated(item: RealNewsItem): boolean {
  const blob = `${item.title} ${item.description}`;
  return MUNDIAL_REGEX.test(blob);
}

interface RewrittenArticle {
  title: string;
  excerpt: string;
  content: string;
}

// =====================================================================
// Reescritor SIN IA — usa el título y descripción REALES de ESPN/Bing y
// los expande con párrafos derivados del propio material. No consume
// créditos de Lovable AI.
// =====================================================================

function trimTo(text: string, max: number): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const slice = clean.slice(0, max);
  const lastSpace = slice.lastIndexOf(" ");
  return (lastSpace > 40 ? slice.slice(0, lastSpace) : slice).replace(/[.,;:!?-]+$/, "") + "…";
}

function splitSentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .split(/(?<=[.!?])\s+(?=[A-ZÁÉÍÓÚÑ¡¿])/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

const OPENING_TEMPLATES = [
  "La actualidad del Mundial 2026 sigue dejando momentos para el recuerdo.",
  "Las miradas del fútbol mundial vuelven a posarse sobre la Copa del Mundo 2026.",
  "El torneo más esperado del año continúa generando titulares en cada jornada.",
  "El Mundial 2026 mantiene su intensidad partido tras partido.",
  "La Copa del Mundo 2026 sigue ofreciendo capítulos cargados de emoción.",
  "En una nueva jornada del Mundial 2026, la pelota volvió a ser protagonista.",
  "El pulso del Mundial 2026 no se detiene y deja material para analizar.",
  "Otra página se escribe en la historia del Mundial 2026.",
  "Lo que ocurre en el Mundial 2026 vuelve a copar la conversación futbolera.",
  "El Mundial 2026 entrega un nuevo capítulo digno de seguimiento.",
  "La fiesta del Mundial 2026 suma un episodio más para sus protagonistas.",
  "Cada fecha del Mundial 2026 confirma el peso de este torneo en el calendario global.",
  "El escenario del Mundial 2026 vuelve a encenderse con una noticia que sacude al ambiente.",
  "El Mundial 2026 no da respiro y entrega una jornada para revisar con detalle.",
  "Una vez más, el Mundial 2026 acapara los focos del planeta fútbol.",
];

const CLOSING_TEMPLATES = [
  "La cobertura completa del Mundial 2026 continúa en DelDeporte.com con resultados, análisis y todas las novedades de cada selección.",
  "Mantente al día de cada partido, gol y polémica del Mundial 2026 en DelDeporte.com.",
  "DelDeporte.com seguirá informando minuto a minuto de todo lo que ocurra en la Copa del Mundo 2026.",
  "Más resultados, alineaciones y análisis del Mundial 2026, en DelDeporte.com.",
  "Sigue en DelDeporte.com el detalle de cada selección y cada partido del Mundial 2026.",
  "DelDeporte.com te acompaña en cada jornada del Mundial 2026 con la información al instante.",
  "Toda la previa, el durante y el después del Mundial 2026, en DelDeporte.com.",
  "En DelDeporte.com encontrarás la cobertura más completa de la Copa del Mundo 2026.",
  "No te pierdas la actualización constante del Mundial 2026 en DelDeporte.com.",
  "DelDeporte.com seguirá de cerca cada movimiento del Mundial 2026.",
];

const CONTEXT_A_TEMPLATES = [
  "El desarrollo de este capítulo del Mundial 2026 confirma el alto nivel de competencia que se vive en la fase actual del torneo. Cada acción suma en la lucha por la clasificación y deja material para el análisis de hinchas y especialistas.",
  "Lo sucedido refleja la exigencia que impone una Copa del Mundo donde no hay margen para la relajación. Los equipos saben que cualquier detalle puede definir la suerte de su recorrido en la competencia.",
  "El episodio se inscribe en una fase del Mundial donde cada decisión técnica y cada acción individual pesan el doble. Las selecciones miden fuerzas en un contexto donde el error se paga caro.",
  "El nivel del torneo se sostiene en la intensidad que muestran las selecciones y en el compromiso de sus figuras. Lo visto en esta jornada vuelve a poner sobre la mesa el equilibrio competitivo del Mundial 2026.",
  "La escena resume el momento que atraviesa el certamen: poca diferencia entre rivales, alta exigencia física y una presión emocional que se siente desde el banco hasta la última butaca del estadio.",
  "Lo ocurrido aporta otra capa de lectura a un Mundial que viene rompiendo pronósticos. Cuerpos técnicos y futbolistas asumen que el camino se construye partido a partido, sin atajos.",
  "El partido vuelve a mostrar por qué el Mundial 2026 se sigue desde todos los rincones del planeta. Tácticas, individualidades y emoción conviven en una misma tarde de fútbol.",
];

const CONTEXT_B_TEMPLATES = [
  "Las próximas jornadas serán determinantes y los protagonistas de esta historia volverán a estar bajo los reflectores. El público sigue atento a cada movimiento de las selecciones, conscientes de que cualquier detalle puede inclinar la balanza.",
  "Lo que viene promete mantener la temperatura alta. Los cuerpos técnicos ya analizan el material y preparan ajustes con miras a los compromisos siguientes, donde el margen de error se reduce todavía más.",
  "La fecha que se avecina obliga a recalibrar planteos y a leer con cuidado a un rival que también ajusta detalles. La hinchada, mientras tanto, ya empieza a vivir el próximo capítulo con expectativa.",
  "Los días por venir traerán nuevos cruces decisivos y los protagonistas de hoy se preparan para volver al ruedo. La narrativa del Mundial 2026 sigue abierta y admite múltiples desenlaces.",
  "Habrá tiempo para revisar el video, corregir lo necesario y proyectar el próximo paso. En un Mundial tan parejo, cada entrenamiento de aquí en adelante vale como un partido más.",
  "El calendario no perdona: en pocos días llega otro examen y los planteles ya trabajan en la recuperación física y mental. La afición espera respuestas en la próxima cita.",
  "La continuidad del Mundial pondrá a prueba la profundidad de cada plantel. Los seleccionadores deberán decidir entre sostener la base o introducir cambios que refresquen ideas y energías.",
];

const CONTEXT_C_TEMPLATES = [
  "La Copa del Mundo 2026, organizada de forma conjunta por México, Estados Unidos y Canadá, marca un hito histórico al reunir a 48 selecciones por primera vez. Cada partido cobra una dimensión especial porque define no solo resultados, sino también la narrativa de un torneo que el mundo entero sigue con expectación.",
  "Este Mundial 2026, repartido entre tres países anfitriones y con 48 participantes, propone un mapa competitivo inédito. Cada resultado mueve tablas, cabezas de serie y proyecciones a futuro.",
  "Con sedes en Norteamérica y un formato ampliado, el Mundial 2026 obliga a todos los equipos a sostener su nivel en escenarios diversos. La logística también se transforma en parte del juego.",
  "El nuevo formato del Mundial, con 48 selecciones, abrió la puerta a historias que antes parecían lejanas. Selecciones menos habituales en esta instancia se animan a competir de igual a igual con las potencias tradicionales.",
  "El Mundial 2026 quedará en la memoria como el primero con 48 equipos y tres países organizadores. Ese contexto le agrega otra capa de significado a cada jugada y a cada resultado.",
];

function pickT<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)]!;
}

// Mezcla las frases reales con conectores neutros para que el cuerpo no
// quede idéntico a la descripción original cuando ESPN repite material.
function weaveSentences(sentences: string[]): string[] {
  if (sentences.length === 0) return [];
  const connectors = [
    "En ese contexto,",
    "Más allá de eso,",
    "Por otra parte,",
    "Al mismo tiempo,",
    "En paralelo,",
    "Sobre esa base,",
    "A partir de allí,",
  ];
  const out: string[] = [];
  let buf = "";
  sentences.forEach((s, idx) => {
    if (idx > 0 && idx % 2 === 0) {
      out.push(buf.trim());
      buf = `${pickT(connectors)} ${s}`;
    } else {
      buf = buf ? `${buf} ${s}` : s;
    }
  });
  if (buf) out.push(buf.trim());
  return out;
}

function buildArticleFromSource(source: RealNewsItem): RewrittenArticle | null {
  const rawTitle = (source.title || "").trim();
  const rawDesc = (source.description || "").trim();
  if (!rawTitle) return null;

  const title = trimTo(rawTitle, 140);
  const excerpt = rawDesc
    ? trimTo(rawDesc, 220)
    : trimTo(`${rawTitle}. Toda la información en DelDeporte.com.`, 220);

  const sentences = splitSentences(rawDesc);
  const bodyParas = weaveSentences(sentences);

  const paragraphs: string[] = [];
  const opener = pickT(OPENING_TEMPLATES);
  const first = bodyParas.shift() ?? rawTitle;
  paragraphs.push(`${opener} ${first}`.trim());
  for (const p of bodyParas) paragraphs.push(p);
  paragraphs.push(pickT(CONTEXT_A_TEMPLATES));
  paragraphs.push(pickT(CONTEXT_B_TEMPLATES));

  const totalWords = paragraphs.join(" ").split(/\s+/).length;
  if (totalWords < 280) paragraphs.push(pickT(CONTEXT_C_TEMPLATES));

  paragraphs.push(pickT(CLOSING_TEMPLATES));

  return { title, excerpt, content: paragraphs.join("\n\n") };
}

async function isUniqueSource(item: RealNewsItem): Promise<boolean> {
  if (!item?.image) return false;
  // De-dupe SOLO por titulo. No descartamos por imagen porque varias notas
  // en vivo comparten foto y eso bloqueaba la generacion durante horas.
  const { data: t } = await supabaseAdmin
    .from("articles")
    .select("id")
    .ilike("title", item.title.slice(0, 60))
    .limit(1);
  return !(t && t.length > 0);
}

// Fuente PRIMARIA: ESPN news API para Mundial 2026. Devuelve articulos reales
// con headline, descripcion, imagen 16:9 y URL canonica — sin scraping de RSS.
async function fetchEspnMundialNews(): Promise<RealNewsItem[]> {
  const endpoints = [
    "https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world/news?lang=es&region=mx&limit=25",
    "https://site.api.espn.com/apis/site/v2/sports/soccer/fifa.world.qualifying/news?lang=es&region=mx&limit=15",
  ];
  const out: RealNewsItem[] = [];
  for (const url of endpoints) {
    try {
      const res = await fetch(url, {
        headers: { "user-agent": "DelDeporte/1.0" },
        signal: AbortSignal.timeout(8000),
      });
      if (!res.ok) continue;
      const json = (await res.json()) as any;
      const arts: any[] = json?.articles ?? json?.headlines ?? [];
      for (const a of arts) {
        const title: string = String(a?.headline ?? "").trim();
        const description: string = String(a?.description ?? "").trim();
        const link: string = String(a?.links?.web?.href ?? a?.link ?? "");
        const imgs: any[] = Array.isArray(a?.images) ? a.images : [];
        const image = imgs
          .map((i) => String(i?.url ?? ""))
          .filter(
            (u) =>
              /^https?:\/\//.test(u) &&
              /^https:\/\/a\.espncdn\.com\/photo\//.test(u) &&
              !/\/media\/motion\//i.test(u) &&
              /\.(jpg|jpeg|png)$/i.test(u),
          )
          .sort((a, b) => Number(/_16-9\./i.test(b)) - Number(/_16-9\./i.test(a)))[0];
        if (!title || !link || /\/video\//i.test(link) || !image) continue;
        out.push({ title, description, link, image, source: "espn.com" });
      }
    } catch {
      /* swallow */
    }
  }
  return out;
}

async function fetchDynamicMundialQueries(): Promise<string[]> {
  const { data } = await supabaseAdmin
    .from("match_state")
    .select("home_name, away_name, state, home_score, away_score")
    .like("league", "fifa.world%")
    .order("updated_at", { ascending: false })
    .limit(8);

  const queries = new Set<string>();
  for (const row of data ?? []) {
    const home = String(row.home_name ?? "").trim();
    const away = String(row.away_name ?? "").trim();
    if (!home || !away) continue;
    queries.add(`${home} vs ${away} Mundial 2026`);
    queries.add(`${home} ${away} resultado Mundial 2026`);
    if (row.state === "in") queries.add(`${home} ${away} en vivo Mundial 2026`);
    if (row.state === "post") queries.add(`${home} ${away} goles Mundial 2026`);
  }
  return [...queries];
}

async function runGeneration(limit = 8) {
  const created: string[] = [];
  // Mundial 2026 ONLY. The plataforma es 100% Mundial 2026.
  const plan: string[] = Array.from({ length: limit }, () => "mundial-2026");

  // Pre-carga: bateria de articulos reales de ESPN (rapido y confiable).
  const espnPool = await fetchEspnMundialNews();
  const dynamicMundialQueries = await fetchDynamicMundialQueries();
  // Mezclar para variedad
  espnPool.sort(() => Math.random() - 0.5);

  for (const category of plan) {
    const queries = [...dynamicMundialQueries, ...(CATEGORY_QUERIES[category] ?? [])];
    if (!queries) continue;
    let source: RealNewsItem | null = null;

    // 1) ESPN pool (primario)
    while (espnPool.length > 0) {
      const candidate = espnPool.shift()!;
      const safe = sanitizeArticleImageUrl(candidate.image);
      if (!safe) continue;
      const withSafe = { ...candidate, image: safe };
      if (!(await isUniqueSource(withSafe))) continue;
      source = withSafe;
      break;
    }

    // 2) Fallback: scraping RSS (Bing → Google) por si ESPN se agota.
    if (!source) {
      const shuffled = [...queries].sort(() => Math.random() - 0.5).slice(0, 6);
      outer: for (const officialOnly of [true, false]) {
        for (const q of shuffled) {
          const items = await fetchRealNewsItems(q, 6, { officialOnly });
          for (const it of items) {
            const safe = sanitizeArticleImageUrl(it.image);
            if (!safe) continue;
            const candidate = { ...it, image: safe };
            if (!isMundialRelated(candidate)) continue;
            if (!(await isUniqueSource(candidate))) continue;
            source = candidate;
            break outer;
          }
        }
      }
    }

    if (!source) {
      console.warn(`[generate-news] no real source with image for ${category}`);
      continue;
    }


    const article = buildArticleFromSource(source);
    if (!article) continue;

    const baseSlug = slugify(article.title);
    const slug = `${baseSlug}-${Date.now().toString(36).slice(-5)}-${Math.random().toString(36).slice(2, 6)}`;

    const { error } = await supabaseAdmin.from("articles").insert({
      slug,
      title: article.title.slice(0, 180),
      excerpt: article.excerpt.slice(0, 280),
      content: article.content,
      category: category as never,
      image_url: source.image,
      source: source.source,
      source_url: source.link,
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

async function purgeBadImages() {
  const { data: rows, error } = await supabaseAdmin
    .from("articles")
    .select("id, image_url");
  if (error) return { ok: false, error: error.message };
  let deleted = 0;
  for (const r of rows ?? []) {
    if (!sanitizeArticleImageUrl(r.image_url)) {
      const { error: derr } = await supabaseAdmin.from("articles").delete().eq("id", r.id);
      if (!derr) deleted += 1;
    }
  }
  return { ok: true, deleted, total: rows?.length ?? 0 };
}

export const Route = createFileRoute("/api/public/hooks/generate-news")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url);
        if (url.searchParams.get("purge") === "1") {
          const result = await purgeBadImages();
          return Response.json(result);
        }
        const limit = Math.max(1, Math.min(20, Number(url.searchParams.get("limit") ?? "8")));
        const created = await runGeneration(limit);
        return Response.json({ ok: true, created });
      },
      POST: async ({ request }) => {
        let limit = 8;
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
