/**
 * Redacción original en LOTE — una sola llamada de IA por ciclo editorial.
 *
 * El motor determinista (`non-ai-news-writer.server.ts`) reutilizaba los
 * párrafos del medio y la comparación de originalidad bloqueaba todas las
 * notas. Aquí se reescriben hasta dos candidatos con UNA sola petición al
 * gateway de IA; el resultado se valida después localmente (originalidad,
 * residuos, categoría) sin consumir más créditos.
 */

export interface BatchCandidate {
  id: string;
  title: string;
  description: string;
  sourceName: string;
  /** Párrafos reales ya extraídos del medio (materia prima, nunca se publica). */
  paragraphs: string[];
}

export interface BatchResult {
  id: string;
  title: string;
  excerpt: string;
  content: string;
}

const ENDPOINT = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-2.5-flash";

const SYSTEM = [
  "Eres editor de una revista deportiva mexicana en español.",
  "Reescribes noticias con redacción propia a partir de los hechos entregados.",
  "Reglas estrictas:",
  "- Titular original de 45 a 110 caracteres, en español, completo y natural, con protagonista y hecho.",
  "- Entradilla original de 120 a 220 caracteres que aporte información distinta al titular.",
  "- Cuerpo de 4 a 7 párrafos (300 a 650 palabras) separados por una línea en blanco.",
  "- Prohibido copiar oraciones del material: reescribe con estructura y orden propios.",
  "- Nunca reutilices más de 6 palabras seguidas del material original, ni siquiera en frases descriptivas.",
  "- Cambia el orden de los hechos, fusiona o divide ideas y usa sinónimos: ningún párrafo debe parecerse al original.",
  "- La entradilla debe tener entre 120 y 220 caracteres contados: cuéntalos antes de responder.",
  "- No inventes datos, citas, cifras, fechas ni declaraciones: usa sólo los hechos entregados.",
  "- Sin menús, botones, créditos de agencia, firmas, enlaces ni texto de redes sociales.",
  "- Sin frases cortadas y sin repetir el titular dentro del cuerpo.",
].join("\n");

function buildUserPrompt(items: BatchCandidate[]): string {
  const blocks = items.map((it) =>
    [
      `### CANDIDATO ${it.id}`,
      `Titular del medio (${it.sourceName}): ${it.title}`,
      `Resumen: ${it.description}`,
      "Hechos disponibles:",
      ...it.paragraphs.slice(0, 10).map((p) => `- ${p}`),
    ].join("\n"),
  );
  return [
    "Reescribe cada candidato como una nota original.",
    'Responde SOLO un JSON con la forma {"articles":[{"id":"...","title":"...","excerpt":"...","content":"..."}]}.',
    'En "content" separa los párrafos con \\n\\n.',
    "",
    ...blocks,
  ].join("\n\n");
}

function parseJsonBlock(raw: string): any {
  const cleaned = raw.replace(/```json|```/gi, "").trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(cleaned.slice(start, end + 1));
  } catch {
    return null;
  }
}

/** UNA sola llamada de IA para todo el lote. Devuelve los textos reescritos. */
export async function rewriteBatch(items: BatchCandidate[]): Promise<BatchResult[]> {
  if (items.length === 0) return [];
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) {
    console.warn("[ai-news-writer] falta LOVABLE_API_KEY: no se reescribe el lote");
    return [];
  }

  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: buildUserPrompt(items) },
        ],
      }),
      signal: AbortSignal.timeout(90_000),
    });
  } catch (err) {
    console.error("[ai-news-writer] error de red", err);
    return [];
  }

  if (!res.ok) {
    console.error(`[ai-news-writer] gateway ${res.status}: ${(await res.text()).slice(0, 300)}`);
    return [];
  }

  const json = (await res.json()) as any;
  const text = String(json?.choices?.[0]?.message?.content ?? "");
  const parsed = parseJsonBlock(text);
  const list: any[] = Array.isArray(parsed?.articles) ? parsed.articles : [];

  const out: BatchResult[] = [];
  for (const a of list) {
    const id = String(a?.id ?? "").trim();
    const title = String(a?.title ?? "").trim();
    const excerpt = String(a?.excerpt ?? "").trim();
    const content = String(a?.content ?? "").trim();
    if (!id || !title || !excerpt || content.length < 400) continue;
    out.push({ id, title, excerpt, content });
  }
  return out;
}
