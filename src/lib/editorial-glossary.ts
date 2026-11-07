/** Glosario contextual: sólo expresiones equivalentes, nunca datos o nombres propios. */
export interface GlossaryEntry {
  phrase: string;
  alternatives: readonly string[];
  area: string;
}
const groups: Record<string, Record<string, string[]>> = {
  general: {
    "en el encuentro": ["en el partido", "durante el encuentro"],
    "durante el partido": ["en el partido", "a lo largo del encuentro"],
    "en este encuentro": ["en este partido", "durante este encuentro"],
    "el encuentro terminó": ["el partido concluyó", "el encuentro finalizó"],
    "el partido terminó": ["el encuentro concluyó", "el partido finalizó"],
    "al finalizar el partido": ["al término del encuentro", "al concluir el partido"],
    "al término del encuentro": ["al concluir el partido", "al finalizar el encuentro"],
    "en la primera mitad": ["durante el primer tiempo", "en el primer periodo"],
    "en la segunda mitad": ["durante el segundo tiempo", "en el segundo periodo"],
    "en el primer tiempo": ["durante la primera mitad", "en el primer periodo"],
    "en el segundo tiempo": ["durante la segunda mitad", "en el segundo periodo"],
    "abrió el marcador": ["inauguró el marcador", "anotó el primer gol del partido"],
    "igualó el marcador": ["empató el marcador", "restableció la igualdad en el marcador"],
    "anotó el gol": ["marcó el gol", "firmó el tanto"],
    "marcó dos goles": ["anotó dos tantos", "consiguió dos goles"],
    "anotó tres goles": ["marcó tres tantos", "consiguió tres goles"],
    "sumó tres puntos": ["añadió tres puntos", "obtuvo tres puntos"],
    "sumó un punto": ["añadió un punto", "obtuvo un punto"],
    "logró la victoria": ["consiguió el triunfo", "obtuvo la victoria"],
    "consiguió la victoria": ["logró el triunfo", "obtuvo la victoria"],
    "obtuvo el triunfo": ["consiguió la victoria", "logró el triunfo"],
    "se impuso por": ["venció por", "ganó por"],
    "amplió la ventaja": ["aumentó la diferencia", "extendió la ventaja"],
    "redujo la diferencia": ["recortó la distancia", "disminuyó la desventaja"],
    "mantuvo la ventaja": ["conservó la diferencia", "sostuvo la ventaja"],
    "conservó el liderato": ["mantuvo el primer puesto", "retuvo el liderato"],
    "en la clasificación": ["en la tabla de posiciones", "en la clasificación general"],
    "en la tabla de posiciones": ["en la clasificación", "en la tabla general"],
    "en la próxima jornada": ["en la siguiente jornada", "durante la próxima fecha"],
    "la próxima jornada": ["la siguiente jornada", "la próxima fecha"],
    "el próximo partido": ["el siguiente encuentro", "el próximo compromiso"],
    "en condición de local": ["como local"],
    "en condición de visitante": ["como visitante", "fuera de casa"],
    "ante su afición": ["frente a sus seguidores", "ante su público"],
    "el cuerpo técnico": ["el equipo técnico", "el cuerpo de entrenadores"],
    "el director técnico": ["el entrenador", "el técnico"],
    "el equipo titular": ["la formación titular", "la alineación de inicio"],
    "la alineación inicial": ["la formación de inicio", "la formación inicial"],
    "ingresó en la segunda parte": [
      "entró durante el segundo tiempo",
      "se incorporó en la segunda mitad",
    ],
    "salió del terreno de juego": ["abandonó el campo", "dejó el terreno de juego"],
    "generó ocasiones": ["creó oportunidades", "produjo ocasiones de gol"],
    "creó ocasiones de gol": ["generó oportunidades de gol", "produjo ocasiones de gol"],
    "recuperó el balón": ["recobró la posesión", "recuperó la pelota"],
    "mantuvo la posesión": ["conservó el balón", "sostuvo la posesión"],
    "en el área rival": ["dentro del área contraria", "en el área del oponente"],
    "un disparo a portería": ["un remate al arco", "un tiro a puerta"],
    "un tiro de esquina": ["un saque de esquina", "un córner"],
    "un tiro libre": ["un lanzamiento de falta", "un saque de falta"],
    "desde el punto penal": ["desde los once metros", "desde el punto de penalti"],
    "detuvo el penal": ["atajó el penalti", "paró el lanzamiento de penal"],
    "recibió tarjeta amarilla": ["fue amonestado", "vio la tarjeta amarilla"],
    "recibió tarjeta roja": ["fue expulsado", "vio la tarjeta roja"],
    "el tiempo añadido": ["el tiempo de compensación", "el descuento"],
    "en los minutos finales": ["durante el tramo final", "en el cierre del encuentro"],
    "en el inicio del partido": ["en el arranque del encuentro", "al comienzo del partido"],
    "en la fase de grupos": ["durante la ronda de grupos", "en la etapa de grupos"],
    "en el partido de ida": ["en el encuentro de ida", "durante la ida"],
    "en el partido de vuelta": ["en el encuentro de vuelta", "durante la vuelta"],
    "avanzó a semifinales": ["se clasificó para semifinales", "obtuvo el pase a semifinales"],
    "avanzó a cuartos de final": ["se clasificó para cuartos de final", "obtuvo el pase a cuartos"],
    "aseguró su clasificación": ["confirmó su pase", "garantizó su clasificación"],
    "quedó eliminado": ["terminó su participación", "concluyó su recorrido en el torneo"],
    "firmó un contrato": ["suscribió un acuerdo", "formalizó su contrato"],
    "renovó su contrato": ["extendió su vínculo contractual", "prolongó su contrato"],
    "se incorporó al equipo": ["se unió al plantel", "pasó a formar parte del equipo"],
    "regresó a los entrenamientos": ["volvió a las prácticas", "retomó los entrenamientos"],
    "inició su recuperación": ["comenzó su rehabilitación", "empezó el proceso de recuperación"],
    "estará fuera de actividad": ["permanecerá de baja", "no estará disponible"],
    "fue operado": ["fue intervenido quirúrgicamente", "se sometió a una operación"],
    "el parte médico": ["el informe médico", "el comunicado médico"],
    "confirmó la convocatoria": ["anunció la lista de convocados", "dio a conocer la convocatoria"],
    "en un comunicado": ["mediante un comunicado", "a través de una comunicación oficial"],
    "informó el club": ["comunicó el equipo", "señaló la entidad"],
    "de acuerdo con": ["según", "conforme a lo informado por"],
    "con vistas a": ["de cara a", "en preparación para"],
    "en la temporada actual": ["en la presente campaña", "durante esta temporada"],
    "en la temporada anterior": ["en la campaña pasada", "durante la temporada previa"],
    "a lo largo de la temporada": ["durante la campaña", "en el transcurso de la temporada"],
    "en su trayectoria": ["a lo largo de su carrera", "en su recorrido profesional"],
    "estableció un récord": ["fijó una nueva marca", "registró un récord"],
    "superó su marca": ["mejoró su registro", "elevó su marca personal"],
  },
  motor: {
    "en la parrilla de salida": ["en la formación de salida", "en la parrilla inicial"],
    "logró la pole position": ["obtuvo la primera posición de salida", "consiguió la pole"],
    "marcó la vuelta rápida": ["registró el mejor giro", "firmó la vuelta más rápida"],
    "entró a boxes": ["ingresó a los pits", "realizó su entrada a boxes"],
    "cambió los neumáticos": ["sustituyó las gomas", "realizó el cambio de neumáticos"],
    "cruzó la meta": ["completó la llegada", "alcanzó la línea de meta"],
    "subió al podio": ["terminó entre los tres primeros", "consiguió un lugar en el podio"],
    "en los entrenamientos libres": ["durante las prácticas libres", "en las sesiones de práctica"],
    "en la sesión de clasificación": ["durante la clasificación", "en la tanda clasificatoria"],
    "en el campeonato de pilotos": [
      "en la clasificación de pilotos",
      "en la tabla del campeonato de pilotos",
    ],
    "el campeonato de constructores": [
      "la clasificación de escuderías",
      "el certamen de constructores",
    ],
  },
  basket: {
    "anotó un triple": [
      "encestó desde la línea de tres",
      "convirtió un lanzamiento de tres puntos",
    ],
    "en el último cuarto": ["durante el periodo final", "en el cuarto decisivo"],
    "en el primer cuarto": ["durante el periodo inicial", "en el cuarto de apertura"],
    "capturó un rebote": ["recogió un rebote", "aseguró un rebote"],
    "repartió asistencias": ["distribuyó pases de canasta", "sumó asistencias"],
    "en la prórroga": ["durante el tiempo extra", "en el periodo adicional"],
    "en la temporada regular": ["durante la fase regular", "en la campaña regular"],
    "en los playoffs": ["durante las eliminatorias", "en la postemporada"],
  },
  disciplinas: {
    "ganó el primer set": ["se adjudicó el primer parcial", "obtuvo la primera manga"],
    "ganó el segundo set": ["se adjudicó el segundo parcial", "obtuvo la segunda manga"],
    "salvó un punto de partido": ["evitó una bola de partido", "neutralizó un punto de partido"],
    "quebró el servicio": ["rompió el saque", "consiguió un quiebre"],
    "mantuvo su servicio": ["conservó su saque", "sostuvo su turno de servicio"],
    "conectó un jonrón": ["bateó un cuadrangular", "pegó un vuelacercas"],
    "lanzó siete entradas": ["completó siete episodios", "trabajó durante siete entradas"],
    "en la novena entrada": ["durante el noveno episodio", "en el noveno inning"],
    "ganó por nocaut": ["se impuso por KO", "obtuvo la victoria por nocaut"],
    "por decisión unánime": ["con fallo unánime de los jueces", "por veredicto unánime"],
    "en el primer asalto": ["durante el round inicial", "en la primera ronda"],
    "retuvo su título": ["conservó su campeonato", "mantuvo su título"],
    "ganó la medalla de oro": ["obtuvo la presea dorada", "se adjudicó el oro"],
    "ganó la medalla de plata": ["obtuvo la presea de plata", "se adjudicó la plata"],
    "ganó la medalla de bronce": ["obtuvo la presea de bronce", "se adjudicó el bronce"],
    "mejoró su marca personal": ["superó su mejor registro", "estableció una nueva marca personal"],
    "en la etapa final": ["durante la última etapa", "en el tramo final de la prueba"],
    "completó el recorrido": ["concluyó el trayecto", "finalizó el recorrido"],
  },
};
export const EDITORIAL_GLOSSARY: GlossaryEntry[] = Object.entries(groups).flatMap(
  ([area, entries]) =>
    Object.entries(entries).map(([phrase, alternatives]) => ({ phrase, alternatives, area })),
);
function hash(text: string): number {
  let value = 2166136261;
  for (const c of text) value = Math.imul(value ^ c.charCodeAt(0), 16777619);
  return value >>> 0;
}
/** Estable por noticia; una sustitución por oración evita acumulación y cambios de sentido. */
export function varyEditorialLanguage(text: string, seed: string): string {
  // Las declaraciones literales, nombres, cifras y negaciones no se parafrasean.
  if (/["“”«»]/.test(text) || /\b(no|nunca|sin|ni)\b/i.test(text)) return text;
  const candidates = EDITORIAL_GLOSSARY.filter((e) => text.toLowerCase().includes(e.phrase));
  if (!candidates.length) return text;
  const entry = candidates[hash(seed + text) % candidates.length]!;
  const replacement = entry.alternatives[hash(text + seed) % entry.alternatives.length]!;
  const escaped = entry.phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text.replace(
    new RegExp(`(?<![\\p{L}\\p{N}])${escaped}(?![\\p{L}\\p{N}])`, "iu"),
    (match) =>
      /^[A-ZÁÉÍÓÚÑ]/.test(match)
        ? replacement.charAt(0).toUpperCase() + replacement.slice(1)
        : replacement,
  );
}
/** Reemplaza descalificaciones por lenguaje informativo; mantiene el resultado. */
export function constructiveEditorialTone(text: string): string {
  return text
    .split(/(["“«][^"”»]*["”»])/g)
    .map((part, i) =>
      i % 2
        ? part
        : part
            .replace(/(?<!\p{L})humilló(?!\p{L})/giu, "venció")
            .replace(/(?<!\p{L})aplastó(?!\p{L})/giu, "derrotó")
            .replace(/(?<!\p{L})fracasó(?!\p{L})/giu, "no alcanzó su objetivo")
            .replace(/\bvergonzosa derrota\b/gi, "derrota")
            .replace(/\bdesastrosa actuación\b/gi, "actuación con aspectos por mejorar")
            .replace(/\bhumillante derrota\b/gi, "derrota"),
    )
    .join("");
}
