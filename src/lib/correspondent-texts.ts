import { tr } from "./i18n/core";

const same = (text: string) => text.replace(/\s+/g, " ").trim();

/**
 * Traducción de los textos que un corresponsal escribe en su perfil.
 * Si edita el original deja de coincidir y se muestra su texto en español, nunca una traducción vieja.
 */
export function profileText(text: string): string {
  const known = [
    [tr("Creador de contenido y comunicador deportivo con más de 10 años de trayectoria en plataformas digitales, especializado en información futbolística y centrado en el Real Madrid C.F. Cuenta con formación en Community Management avalada por la Comunidad de Madrid. Durante los últimos tres años ha realizado cobertura presencial continua de la actualidad madridista, documentando la llegada y salida de jugadores en los entrenamientos de la Ciudad Real Madrid (Valdebebas), así como el ambiente, noticias de última hora y reacciones de la afición en las inmediaciones del Estadio Santiago Bernabéu. Compagina su labor en Deldeporte.com con la gestión de sus propios canales de difusión"), "Creador de contenido y comunicador deportivo con más de 10 años de trayectoria en plataformas digitales, especializado en información futbolística y centrado en el Real Madrid C.F. Cuenta con formación en Community Management avalada por la Comunidad de Madrid. Durante los últimos tres años ha realizado cobertura presencial continua de la actualidad madridista, documentando la llegada y salida de jugadores en los entrenamientos de la Ciudad Real Madrid (Valdebebas), así como el ambiente, noticias de última hora y reacciones de la afición en las inmediaciones del Estadio Santiago Bernabéu. Compagina su labor en Deldeporte.com con la gestión de sus propios canales de difusión"],
    [tr("Fútbol"), "Fútbol"],
    [tr("Llegadas al entrenamiento"), "Llegadas al entrenamiento"],
    [tr("Entrevistas con aficionados"), "Entrevistas con aficionados"],
    [tr("Previa y pospartido"), "Previa y pospartido"],
    [tr("Fútbol español"), "Fútbol español"],
  ] as const;
  return known.find(([, original]) => original === same(text))?.[0] ?? text;
}
