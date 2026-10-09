/**
 * Redacción original en LOTE — una sola llamada de IA por ciclo editorial.
 *
 * Se reescriben hasta dos candidatos con UNA sola petición al gateway de IA.
 * La IA recibe el contexto temporal ya calculado localmente (fecha actual,
 * tipo de contenido y estado del evento) y devuelve, junto al texto, una
 * autoevaluación estructurada. El resultado se valida después localmente
 * (originalidad, residuos, categoría, temporalidad) sin gastar más créditos.
 */

export interface BatchCandidate {
  id: string;
  title: string;
  description: string;
  sourceName: string;
  /** Párrafos reales ya extraídos del medio (materia prima, nunca se publica). */
  paragraphs: string[];
  /** Contexto temporal determinado localmente antes de llamar a la IA. */
  kind?: string;
  eventState?: string;
  eventAt?: string | null;
  /** Segunda fuente verificada (titulares) para sintetizar, máximo una. */
  secondSource?: { name: string; headline: string } | null;
  /** Formato editorial: nota completa (300-500 palabras) o breve (180-300). */
  format?: "full" | "brief";
}

export interface SelfAssessment {
  temporally_valid: boolean;
  facts_verified: boolean;
  chronology_consistent: boolean;
  different_structure: boolean;
  adds_verified_value: boolean;
  source_supports_every_claim: boolean;
  publishable: boolean;
}

export interface BatchResult {
  id: string;
  title: string;
  excerpt: string;
  content: string;
  assessment: SelfAssessment;
}

const ENDPOINT = "https://ai.gateway.lovable.dev/v1/chat/completions";
const MODEL = "google/gemini-2.5-flash";

const SYSTEM = [
  "Eres editor de una revista deportiva mexicana en español.",
  "Escribes notas propias a partir de hechos verificados, nunca paráfrasis del medio original.",
  "Actúas como redactor profesional y minucioso: DelDeporte es una fuente propia, con voz editorial seria, imparcial y completa.",
  "Cada nota responde qué, quién, cuándo, dónde, por qué y qué sigue, con nombres, cifras y fechas exactas del material.",
  "Imparcialidad: sin adjetivos de aficionado, sin tomar partido por ningún club; atribuye opiniones a quien las dijo.",
  "Reglas estrictas de forma:",
  "- Titular original de 45 a 110 caracteres, en español, completo y natural, con protagonista y hecho.",
  "- Entradilla original de 90 a 260 caracteres contados (ideal 120 a 200); cuéntalos antes de responder.",
  "- La entradilla debe ser UNA o DOS oraciones completas, con verbo conjugado y punto final; jamás la cortes ni la termines en puntos suspensivos, coma, preposición o conjunción.",
  "- Si la entradilla se acerca a 260 caracteres, escribe una oración más corta en lugar de recortarla.",
  "- Cuerpo de 4 a 7 párrafos (300 a 650 palabras) separados por una línea en blanco.",
  "Reglas estrictas de originalidad:",
  "- Nunca reutilices más de 6 palabras seguidas del material original.",
  "- Prohibido conservar el mismo orden de párrafos, la misma secuencia de hechos, la misma introducción y el mismo cierre del material.",
  "- Elige un ángulo editorial propio y reordena los hechos por importancia periodística: el hecho más relevante abre la nota aunque en el material aparezca al final.",
  "- Ningún párrafo puede parecerse al material original: cambia el orden de los hechos, la sintaxis y el vocabulario. Si un párrafo reproduce la misma información en el mismo orden, reescríbelo desde cero.",
  "- Descarta la información secundaria que no aporte al ángulo; no alargues el texto artificialmente.",
  "- Añade contexto comprobable presente en el material (clasificación, antecedente, consecuencia o próximo compromiso). Si no hay contexto en el material, no lo inventes.",
  "- Prohibidas las frases genéricas: 'al filo de sus asientos', 'duelo electrizante', 'emociones', 'choque vibrante', 'gran espectáculo'.",
  "- Tono informativo, concreto y profesional.",
  "Reglas temporales y factuales:",
  "- Respeta el CONTEXTO TEMPORAL entregado: si el evento ya terminó, jamás escribas en futuro sobre él.",
  "- No mezcles hechos de temporadas distintas ni atribuyas a un equipo logros conseguidos con otro club o escudería: identifica el año y el equipo de cada hecho.",
  "- No inventes datos, citas, cifras, fechas ni declaraciones: usa sólo los hechos entregados.",
  "- Sin menús, botones, créditos de agencia, firmas, enlaces ni texto de redes sociales.",
  "Autoevaluación: además del texto devuelves un objeto booleano honesto.",
  "Si cualquier criterio no se cumple con el material disponible, marca ese criterio y 'publishable' como false.",
].join("\n");

function buildUserPrompt(items: BatchCandidate[], nowLabel: string): string {
  const blocks = items.map((it) =>
    [
      `### CANDIDATO ${it.id}`,
      `Titular del medio (${it.sourceName}): ${it.title}`,
      `Resumen: ${it.description}`,
      `CONTEXTO TEMPORAL: tipo=${it.kind ?? "desconocido"}; estado del evento=${it.eventState ?? "desconocido"}; fecha del evento=${it.eventAt ?? "no determinada"}.`,
      it.format === "brief"
        ? "FORMATO: NOTA BREVE de 180 a 300 palabras, con contexto y atribución a la fuente. No la alargues ni completes huecos con suposiciones."
        : "FORMATO: NOTA COMPLETA de 300 a 500 palabras.",
      it.secondSource
        ? `Segunda fuente (${it.secondSource.name}): ${it.secondSource.headline}`
        : "Segunda fuente: no disponible.",
      "Hechos disponibles:",
      ...it.paragraphs.slice(0, 10).map((p) => `- ${p}`),
    ].join("\n"),
  );
  return [
    `Fecha y hora actuales en Ciudad de México: ${nowLabel}.`,
    "Reescribe cada candidato como una nota original con ángulo propio.",
    'Responde SOLO un JSON con la forma {"articles":[{"id":"...","title":"...","excerpt":"...","content":"...","assessment":{"temporally_valid":true,"facts_verified":true,"chronology_consistent":true,"different_structure":true,"adds_verified_value":true,"source_supports_every_claim":true,"publishable":true}}]}.',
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
  const body = cleaned.slice(start, end + 1);
  try {
    return JSON.parse(body);
  } catch {
    /* respuesta truncada: se rescatan las notas completas */
  }
  // Rescate: cada objeto de artículo completo dentro del arreglo.
  const articles: any[] = [];
  let depth = 0;
  let objStart = -1;
  const arrStart = body.indexOf("[");
  for (let i = arrStart + 1; i < body.length; i += 1) {
    const ch = body[i];
    if (ch === "{") {
      if (depth === 0) objStart = i;
      depth += 1;
    } else if (ch === "}") {
      depth -= 1;
      if (depth === 0 && objStart >= 0) {
        try {
          articles.push(JSON.parse(body.slice(objStart, i + 1)));
        } catch {
          /* objeto incompleto: se ignora */
        }
        objStart = -1;
      }
    }
  }
  return articles.length > 0 ? { articles } : null;
}

const FLAGS: Array<keyof SelfAssessment> = [
  "temporally_valid",
  "facts_verified",
  "chronology_consistent",
  "different_structure",
  "adds_verified_value",
  "source_supports_every_claim",
  "publishable",
];

function parseAssessment(raw: any): SelfAssessment {
  const out = {} as SelfAssessment;
  for (const f of FLAGS) out[f] = raw?.[f] === true;
  return out;
}

/** Devuelve las banderas en false (motivos exactos para la revisión). */
export function failedFlags(a: SelfAssessment): string[] {
  return FLAGS.filter((f) => !a[f]);
}

/** UNA sola llamada de IA para todo el lote. Devuelve los textos reescritos. */
export async function rewriteBatch(items: BatchCandidate[]): Promise<BatchResult[]> {
  if (items.length === 0) return [];
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) {
    console.warn("[ai-news-writer] falta LOVABLE_API_KEY: no se reescribe el lote");
    return [];
  }

  const nowLabel = new Date().toLocaleString("es-MX", { timeZone: "America/Mexico_City" });

  let res: Response;
  try {
    res = await fetch(ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: MODEL,
        // Margen suficiente para hasta tres notas completas en una sola llamada.
        max_tokens: 12000,
        messages: [
          { role: "system", content: SYSTEM },
          { role: "user", content: buildUserPrompt(items, nowLabel) },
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
  if (list.length === 0) {
    console.error(
      `[ai-news-writer] respuesta sin notas utilizables (finish=${json?.choices?.[0]?.finish_reason}, len=${text.length})`,
    );
  }



  const out: BatchResult[] = [];
  for (const a of list) {
    const id = String(a?.id ?? "").trim();
    const title = String(a?.title ?? "").trim();
    const excerpt = String(a?.excerpt ?? "").trim();
    const content = String(a?.content ?? "").trim();
    if (!id || !title || !excerpt || content.length < 400) continue;
    out.push({ id, title, excerpt, content, assessment: parseAssessment(a?.assessment) });
  }
  return out;
}
