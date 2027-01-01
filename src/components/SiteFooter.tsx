import { tr } from "@/lib/i18n/core";
import { openCookieSettings } from "@/lib/consent";
import { ThemeOptions } from "./ThemeSwitcher";
import { LanguageOptions } from "./LanguageSwitcher";
import { TalentLink } from "./TalentBanner";
import { Link } from "@tanstack/react-router";
import { ChevronDown, Instagram, Mail, Rss } from "lucide-react";
import { PUBLIC_CATEGORIES } from "@/lib/public-sections";
import type { ReactNode } from "react";
import logo from "@/assets/deldeporte-logo-horizontal.png.asset.json";

const heading = "mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground";
const item = "inline-flex min-h-11 items-center py-1 hover:text-primary md:min-h-0 md:py-0.5";
const icon =
  "inline-flex h-9 w-9 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary";

function TikTokIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
      <path d="M16.6 2h-3.3v13.4a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.5a6 6 0 1 0 5.1 5.9V8.6a7.6 7.6 0 0 0 4.4 1.4V6.7A4.4 4.4 0 0 1 16.6 2Z" />
    </svg>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-8 border-t border-border bg-card pb-20 md:mt-12 lg:pb-0">
      <div className="mx-auto grid max-w-7xl gap-x-10 gap-y-4 px-4 py-5 md:grid-cols-[minmax(0,1.1fr)_minmax(0,2fr)_minmax(0,1.3fr)] md:py-6">
        <div className="min-w-0">
          <img src={logo.url} alt="DelDeporte.com" className="h-8 md:h-9 w-auto max-w-full object-contain dark:hidden" />
          <img src="/deldeporte-logo-oscuro.webp" alt="DelDeporte.com" className="logo-dark h-8 md:h-9 w-auto max-w-full object-contain hidden dark:block" />
          <p className="mt-1 text-xs text-muted-foreground">{tr("Información deportiva y cobertura internacional.")}</p>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            <li>
              <a className={icon} href="mailto:contacto@deldeporte.com" aria-label={tr("Correo: contacto@deldeporte.com")} title={tr("contacto@deldeporte.com")}>
                <Mail className="h-4 w-4" aria-hidden="true" />
              </a>
            </li>
            <li>
              <a className={icon} target="_blank" rel="noreferrer noopener" href="https://www.instagram.com/deldeporte.oficial/" aria-label={tr("Instagram de DelDeporte")} title="Instagram">
                <Instagram className="h-4 w-4" aria-hidden="true" />
              </a>
            </li>
            <li>
              <a className={icon} target="_blank" rel="noreferrer noopener" href="https://www.tiktok.com/@deldeporte" aria-label={tr("TikTok de DelDeporte")} title="TikTok">
                <TikTokIcon />
              </a>
            </li>
            <li>
              <a className={icon} href="/rss.xml" aria-label={tr("Canal RSS de noticias")} title="RSS">
                <Rss className="h-4 w-4" aria-hidden="true" />
              </a>
            </li>
          </ul>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <LanguageOptions compact />
            <ThemeOptions compact />
          </div>
        </div>
        <div className="divide-y divide-border border-y border-border md:hidden">
          <FooterDisclosure title={tr("Deportes")}><SportsLinks /></FooterDisclosure>
          <FooterDisclosure title={tr("El medio")}><MediaLinks /></FooterDisclosure>
        </div>
        <nav aria-label={tr("Deportes")} className="hidden min-w-0 md:block">
          <h4 className={heading}>{tr("Deportes")}</h4>
          <SportsLinks />
        </nav>
        <nav aria-label={tr("El medio")} className="hidden min-w-0 md:block">
          <h4 className={heading}>{tr("El medio")}</h4>
          <MediaLinks />
        </nav>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col gap-x-6 gap-y-1 px-4 py-2.5 text-xs text-muted-foreground lg:flex-row lg:items-center lg:justify-between">
          <span>{tr("© {0} DelDeporte.com — Todos los derechos reservados. DelDeporte Media · Razón social responsable de la línea editorial.", [new Date().getFullYear()])}</span>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-0 lg:shrink-0">
            <Link to="/politica-de-privacidad" className="py-1 transition-colors hover:text-foreground">{tr("Política de Privacidad")}</Link>
            <span className="text-border" aria-hidden="true">|</span>
            <Link to="/terminos-de-servicio" className="py-1 transition-colors hover:text-foreground">{tr("Términos de Servicio")}</Link>
            <span className="text-border" aria-hidden="true">|</span>
            <Link to="/politica-ia" className="py-1 transition-colors hover:text-foreground">{tr("Uso de IA")}</Link>
            <span className="text-border" aria-hidden="true">|</span>
            <Link to="/politica-de-correcciones" className="py-1 transition-colors hover:text-foreground">{tr("Correcciones")}</Link>
            <span className="text-border" aria-hidden="true">|</span>
            <button type="button" onClick={openCookieSettings} className="py-1 transition-colors hover:text-foreground">{tr("Preferencias de cookies")}</button>
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterDisclosure({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group">
      <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 py-2 text-sm font-semibold text-foreground hover:text-primary focus-visible:outline-2 focus-visible:outline-primary [&::-webkit-details-marker]:hidden">
        {title}
        <ChevronDown className="h-4 w-4 shrink-0 text-primary transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <nav aria-label={title} className="pb-2">{children}</nav>
    </details>
  );
}

function SportsLinks() {
  return (
    <ul className="grid grid-cols-2 gap-x-4 text-sm lg:grid-cols-3">
      {PUBLIC_CATEGORIES.filter((c) => c.slug !== "otros-deportes").map((c) => (
        <li key={c.slug}>
          <Link to="/categoria/$slug" params={{ slug: c.slug }} className={item}>{tr(c.name)}</Link>
        </li>
      ))}
      <li><Link to="/analytics" className={item}>{tr("Analytics")}</Link></li>
      <li><Link to="/clubes" className={item}>{tr("Clubes y futbolistas")}</Link></li>
      <li><Link to="/exclusivas" className={item}>{tr("Exclusivas")}</Link></li>
      {PUBLIC_CATEGORIES.filter((c) => c.slug === "otros-deportes").map((c) => (
        <li key={c.slug}>
          <Link to="/categoria/$slug" params={{ slug: c.slug }} className={item}>{tr(c.name)}</Link>
        </li>
      ))}
    </ul>
  );
}

function MediaLinks() {
  return (
    <ul className="grid grid-cols-2 gap-x-4 text-sm">
      <li><Link to="/quienes-somos" className={item}>{tr("Quiénes somos")}</Link></li>
      <li><Link to="/revista" className={item}>{tr("Revista digital")}</Link></li>
      <li><Link to="/mediakit" className={item}>{tr("Media Kit")}</Link></li>
      <li><TalentLink origin="footer" className={item}>{tr("Únete al equipo")}</TalentLink></li>
      <li><Link to="/contacto" className={item}>{tr("Contacto")}</Link></li>
      <li><Link to="/estandares-editoriales" className={item}>{tr("Estándares editoriales")}</Link></li>
    </ul>
  );
}
