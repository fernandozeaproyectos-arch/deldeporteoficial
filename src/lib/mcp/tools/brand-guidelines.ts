import { defineTool } from "@lovable.dev/mcp-js";
import isotipo from "@/assets/deldeporte-isotipo-oficial.jpeg.asset.json";

const GUIDELINES = {
  marca: "DelDeporte.com",
  idioma: "Español neutro de México",
  tono_editorial: [
    "Directo y con energía: frases cortas, verbos activos, cero relleno.",
    "Datos duros primero: marcador, minuto, cifras, récords, montos de fichajes.",
    "Nada de sensacionalismo con información no confirmada: si el dato no está confirmado por más de una fuente, no se publica.",
    "Rumores de fichajes sin confirmación oficial: se omiten hasta que haya confirmación.",
    "Sin adjetivos épicos vacíos ('increíble', 'histórico') salvo que el dato lo respalde.",
    "Atribución clara cuando la información proviene de una declaración o comunicado.",
  ],
  prioridad_de_contenido: [
    "1. Resultados de partidos y marcadores finales",
    "2. Fichajes confirmados oficialmente",
    "3. Noticias con cifras o datos concretos (estadísticas, récords, montos)",
    "4. Lesiones, sanciones y convocatorias confirmadas",
    "5. Opinión y análisis (última prioridad, nunca en horario pico)",
  ],
  verificacion_cruzada: [
    "Contrasta el suceso en 2-3 medios distintos antes de escribir.",
    "Si los datos clave (marcador, cifra, fichaje) coinciden, procede; si se contradicen, marca la nota como 'pendiente de verificación' (status review) y pasa a la siguiente.",
    "Nunca rellenes huecos con suposiciones: lo no confirmado se dice explícitamente como 'no confirmado'.",
    "Etiqueta el resultado como 'medio tiempo', 'preliminar' o 'final' y actualiza la nota cuando cambie.",
  ],
  redaccion_original: [
    "Prohibido copiar o parafrasear de cerca oraciones, estructura de párrafos u orden de información de otro medio.",
    "La nota se construye desde cero a partir de los hechos verificados, con voz editorial propia.",
    "Máximo una cita textual por nota, entrecomillada y atribuida a quien la recogió primero (ej. 'declaró a ESPN'); el resto en paráfrasis propia.",
    "Estructura: P1 dato duro (qué pasó, quién, resultado/cifra); P2-P3 contexto y reacciones; cierre con qué sigue.",
  ],

  caption_instagram: {
    longitud: "60-80 palabras",
    estructura: "Gancho con el dato más impactante en la primera línea + 2-3 líneas de contexto + cierre remitiendo a DelDeporte.com",
    emojis: "Prohibidos",
    hashtags: "8-10, mezclando masivos de deportes (#Deportes #Futbol #NBA) con nicho específico del equipo, liga o jugador",
    prohibido: "Clickbait, signos de exclamación múltiples, MAYÚSCULAS sostenidas, datos sin confirmar",
  },
  diseno_de_portada: {
    estilo: "Deportivo, limpio, minimalista. Sin stickers, sin marcos, sin elementos decorativos.",
    foto: "La foto del deportista, equipo o jugada es la protagonista. NUNCA debe quedar tapada por texto, overlays ni el logo.",
    zonas_de_texto:
      "El titular va en zonas de respiro: franja superior o inferior, o una esquina libre. Jamás sobre el rostro ni sobre la acción principal.",
    titular: "Tipografía deportiva/bold, máximo 8-10 palabras, ocupando como máximo el 20% del área de la imagen.",
    logo: "El logo de DelDeporte.com aparece SIEMPRE, en la esquina inferior derecha, tamaño discreto (aprox. 8-10% del ancho), sin dominar el diseño.",
    logo_url: new URL(isotipo.url, "https://deldeporte.com").href,
    logo_reducido: "Usar el isotipo oficial adjunto sin redibujar, deformar, recolorear ni sustituir; conservar proporciones y fondo claro original para contraste. Conservar el logotipo completo donde se lea bien.",
    formato_feed: "1080x1080 (1:1)",
    formato_historia: "1080x1920 (9:16), misma imagen, logo igualmente en esquina inferior derecha sobre zona libre.",
    paleta: "Blanco, negro/navy y acento verde de la marca. Overlays sólo como franja plana, nunca degradados sobre el rostro.",
  },
  cadencia: "4 publicaciones al día: mañana, medio día, tarde-noche post-partidos y noche (hora de México).",
  categorias_validas: ["futbol", "formula-1", "historias", "nba", "tenis", "nfl", "motogp"],
  tipos_de_articulo: [
    "noticia","breaking","live","cronica","entrevista","reportaje","opinion","resultado","galeria","video","podcast","columna",
  ],
};

export default defineTool({
  name: "get_brand_guidelines",
  title: "Guía editorial y de diseño",
  description:
    "Devuelve el tono editorial, reglas de redacción, reglas estrictas de diseño de portadas y formato de captions de DelDeporte.com.",
  inputSchema: {},
  annotations: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  handler: () => ({
    content: [{ type: "text", text: JSON.stringify(GUIDELINES, null, 2) }],
    structuredContent: GUIDELINES,
  }),
});
