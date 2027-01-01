import { useEffect, useId, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { Check, ChevronDown, Globe, Info, X } from "lucide-react";
import { HeaderMenu } from "./HeaderMenu";
import { LANGS, LANG_CODES, lang, tr, type Lang } from "@/lib/i18n/core";
import { lp } from "@/lib/i18n/paths";
import type { StoryVersions } from "@/lib/translations";
import { isTranslated, LEGAL } from "@/lib/i18n/seo";

const KEY = "deldeporte-lang", LATER = "deldeporte-lang-later";
const save = (store: "localStorage" | "sessionStorage", key: string, value: string) => { try { window[store].setItem(key, value); } catch { /* Navegación privada: el enlace funciona igual. */ } };
const read = (store: "localStorage" | "sessionStorage", key: string) => { try { return window[store].getItem(key); } catch { return null; } };

/** La misma página en otro idioma, con sus filtros. */
function useHere() {
  return useRouterState({ select: (s) => s.location.pathname + s.location.searchStr });
}

/** Versiones de la nota abierta, si es una nota traducida. */
function useVersions(): StoryVersions | undefined {
  return useRouterState({ select: (s) => (s.matches.at(-1)?.loaderData as { article?: { versions?: StoryVersions } } | undefined)?.article?.versions });
}
const target = (here: string, code: Lang, versions?: StoryVersions) =>
  lp(versions ? "/noticia/" + (versions.slugs[code] ?? versions.slugs.es) : here, code);

/** Enlaces reales: funcionan sin JavaScript y los buscadores pueden seguirlos. */
export function LanguageOptions({ stacked = false, compact = false }: { stacked?: boolean; compact?: boolean }) {
  const here = useHere(), versions = useVersions(), now = lang(), id = useId();
  if (compact) return (
    <div data-language-options className="min-w-0">
      <p id={id} className="sr-only">{tr("Idioma")}</p>
      <ul aria-labelledby={id} className="inline-flex rounded-full border border-border p-0.5">
        {LANG_CODES.map((code) => (
          <li key={code}>
            <a
              href={target(here, code, versions)}
              lang={LANGS[code].tag}
              hrefLang={LANGS[code].tag}
              title={LANGS[code].label}
              aria-label={LANGS[code].label}
              aria-current={code === now ? "true" : undefined}
              onClick={() => save("localStorage", KEY, code)}
              className={`flex h-8 min-w-9 items-center justify-center rounded-full px-2.5 text-xs font-extrabold focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring ${code === now ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
            >
              {LANGS[code].short}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
  return (
    <div data-language-options className="min-w-0">
      <p id={id} className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">{tr("Idioma")}</p>
      <ul aria-labelledby={id} className={stacked ? "grid gap-1" : "flex flex-wrap gap-1"}>
        {LANG_CODES.map((code) => (
          <li key={code}>
            <a
              href={target(here, code, versions)}
              lang={LANGS[code].tag}
              hrefLang={LANGS[code].tag}
              aria-current={code === now ? "true" : undefined}
              onClick={() => save("localStorage", KEY, code)}
              className={`flex min-h-11 items-center gap-3 px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring ${stacked ? "rounded-lg" : "rounded-full border border-border"} ${code === now ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-secondary"}`}
            >
              <span className="w-6 font-extrabold" aria-hidden="true">{LANGS[code].short}</span>
              <span className="whitespace-nowrap">{LANGS[code].label}</span>
              {stacked && code === now && <Check className="ml-auto size-4" aria-hidden="true" />}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "Português (Brasil)" → "Português": en un botón basta el nombre. */
const shortName = () => LANGS[lang()].label.split(" (")[0]!;

export function LanguageMenu() {
  return (
    <HeaderMenu
      data-language-button
      label={tr("Cambiar idioma. Actual: {0}", [LANGS[lang()].label])}
      title={tr("Idioma")}
      className="site-header__language"
      width="w-60"
      button={
        <>
          <Globe className="site-header__language-globe" aria-hidden="true" />
          <span className="site-header__language-code">{LANGS[lang()].short}</span>
          <span className="site-header__language-name">{shortName()}</span>
          <ChevronDown className="site-header__language-arrow" aria-hidden="true" />
        </>
      }
    >
      {() => <LanguageOptions stacked />}
    </HeaderMenu>
  );
}

/** Avisa, sin alarma, de lo que todavía está sólo en español. */
export function LanguageNotice() {
  const path = useRouterState({ select: (s) => s.location.pathname });
  const versions = useVersions();
  if (lang() === "es" || versions?.shown === lang()) return null;
  const legal = LEGAL.test(path);
  if (!legal && isTranslated(path)) return null;
  return (
    <aside data-language-notice aria-label={tr("Idioma")} className="border-b border-border bg-secondary text-secondary-foreground">
      <p className="mx-auto flex max-w-7xl items-start gap-2 px-4 py-2 text-xs sm:text-sm">
        <Info className="mt-0.5 size-4 shrink-0 text-primary-text" aria-hidden="true" />
        <span>
          {legal ? tr("Traducción informativa. El documento original está en español.") : tr("Parte de las noticias y los videos está por ahora sólo en español.")}{" "}
          {legal && <a href={path} lang="es" hrefLang="es" className="font-semibold underline underline-offset-2">Ver el original</a>}
        </span>
      </p>
    </aside>
  );
}

const OFFER: Record<Lang, { text: string; go: string; close: string }> = {
  es: { text: "Esta página también está en español.", go: "Ver en español", close: "Ahora no" },
  en: { text: "This page is also available in English.", go: "View in English", close: "Not now" },
  pt: { text: "Esta página também está disponível em português.", go: "Ver em português", close: "Agora não" },
};
/** Propone el idioma elegido antes o el del navegador. Nunca cambia de página por su cuenta. */
export function LanguageOffer() {
  const here = useHere(), versions = useVersions(), [offer, setOffer] = useState<Lang | null>(null);
  useEffect(() => {
    if (read("sessionStorage", LATER)) return;
    const saved = read("localStorage", KEY) as Lang | null;
    const wanted = saved && LANG_CODES.includes(saved) ? saved : LANG_CODES.find((code) => navigator.language?.toLowerCase().startsWith(code));
    if (wanted && wanted !== lang()) setOffer(wanted);
  }, []);
  const path = here.split(/[?#]/)[0]!;
  if (!offer || (offer !== "es" && !isTranslated(path) && !versions?.slugs[offer])) return null;
  const words = OFFER[offer];
  return (
    <aside data-language-offer lang={LANGS[offer].tag} aria-label={LANGS[offer].label} className="fixed bottom-20 left-4 right-4 z-40 flex items-center gap-3 rounded-xl border border-border bg-popover p-3 text-sm text-popover-foreground shadow-elegant sm:bottom-4 sm:right-auto sm:max-w-md">
      <p className="min-w-0 flex-1">{words.text}{" "}
        <a href={target(here, offer, versions)} hrefLang={LANGS[offer].tag} onClick={() => save("localStorage", KEY, offer)} className="inline-block py-1 font-bold text-primary-text underline underline-offset-2">{words.go}</a>
      </p>
      <button type="button" aria-label={words.close} title={words.close} onClick={() => { save("sessionStorage", LATER, "1"); setOffer(null); }} className="inline-flex size-11 shrink-0 items-center justify-center rounded-full hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring">
        <X className="size-4" aria-hidden="true" />
      </button>
    </aside>
  );
}
