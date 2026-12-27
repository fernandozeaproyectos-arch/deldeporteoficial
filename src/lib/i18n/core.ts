/**
 * Idiomas del portal. El español es el original: cada texto se escribe en
 * español dentro del código y t() busca su traducción. Si falta, se ve el
 * español; nunca una clave ni un hueco.
 */
export const LANGS = {
  es: { tag: "es", prefix: "", locale: "es-MX", og: "es_ES", short: "ES", label: "Español" },
  en: { tag: "en", prefix: "/en", locale: "en-US", og: "en_US", short: "EN", label: "English" },
  pt: { tag: "pt-BR", prefix: "/pt-br", locale: "pt-BR", og: "pt_BR", short: "PT", label: "Português (Brasil)" },
} as const;
export type Lang = keyof typeof LANGS;
export type Messages = Record<string, string>;
export const LANG_CODES = Object.keys(LANGS) as Lang[];

export function langOfPath(path: string): Lang {
  return LANG_CODES.find((code) => LANGS[code].prefix && (path === LANGS[code].prefix || path.startsWith(LANGS[code].prefix + "/"))) ?? "es";
}

const host = globalThis as typeof globalThis & { __ddLang?: () => Lang | undefined };
/** El servidor atiende varias visitas a la vez: cada una lleva su idioma en su propio contexto. */
export function serverLang(read: () => Lang | undefined) {
  host.__ddLang = read;
}
let browser: Lang | undefined;
/** Idioma de la página. En el navegador no cambia hasta que se abre otra dirección. */
export function lang(): Lang {
  if (typeof document === "undefined") return host.__ddLang?.() ?? "es";
  return (browser ??= langOfPath(window.location.pathname));
}
export const locale = () => LANGS[lang()].locale;

const dictionaries: Partial<Record<Lang, Messages>> = {};
export function addMessages(code: Lang, messages: Messages) {
  dictionaries[code] = messages;
}

type Value = string | number | boolean | null | undefined;
/** t("Datos hasta {0}", [fecha]). Conserva los espacios de los extremos. */
export function t(text: string, values?: readonly Value[]): string {
  const code = lang();
  let out = text;
  if (code !== "es") {
    const key = text.trim(), found = dictionaries[code]?.[key];
    if (found !== undefined) out = text === key ? found : text.replace(key, () => found);
  }
  return values ? out.replace(/\{(\d+)\}/g, (_, i) => { const v = values[+i]; return v == null || typeof v === "boolean" ? "" : String(v); }) : out;
}
/** Marca un texto de una constante para traducirlo; se traduce al mostrarlo con t(). */
export const msg = <T extends string>(text: T): T => text;
/** Cantidades: plural(n, "{0} partido", "{0} partidos"). */
export const plural = (n: number, one: string, many: string, values: readonly Value[] = [n]) => t(n === 1 ? one : many, values);

/** Fecha u hora con el formato del idioma. */
export function dateFormat(options: Intl.DateTimeFormatOptions) {
  return { format: (date: Date | number) => new Intl.DateTimeFormat(locale(), options).format(date) };
}
