import { TalentLink } from "./TalentBanner";
import { Link } from "@tanstack/react-router";
import { Instagram, Mail, Rss } from "lucide-react";
import { CATEGORIES } from "@/lib/categories";
import logo from "@/assets/deldeporte-logo-horizontal.png.asset.json";

const heading = "mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground";
const item = "inline-block py-1 hover:text-primary lg:py-0.5";
const icon =
  "inline-flex h-10 w-10 items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:border-primary hover:text-primary";

function TikTokIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-4 w-4" fill="currentColor" aria-hidden="true">
      <path d="M16.6 2h-3.3v13.4a2.6 2.6 0 1 1-2.6-2.6c.3 0 .5 0 .8.1V9.5a6 6 0 1 0 5.1 5.9V8.6a7.6 7.6 0 0 0 4.4 1.4V6.7A4.4 4.4 0 0 1 16.6 2Z" />
    </svg>
  );
}

export function SiteFooter() {
  return (
    <footer className="mt-12 border-t border-border bg-card">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-6 px-4 py-6 lg:py-5 md:grid-cols-[1.3fr_1.4fr_0.9fr_1fr] lg:grid-cols-[1.25fr_1.25fr_1fr_1fr] lg:gap-x-10">
        <div className="col-span-2 min-w-0 md:col-span-1">
          <img src={logo.url} alt="DelDeporte.com" className="h-11 w-auto max-w-full object-contain" />
          <p className="mt-2 text-sm text-muted-foreground">
            Información deportiva y cobertura internacional.
          </p>
          <ul className="mt-3 flex flex-wrap gap-1.5">
            <li>
              <a className={icon} href="mailto:contacto@deldeporte.com" aria-label="Correo: contacto@deldeporte.com" title="contacto@deldeporte.com">
                <Mail className="h-4 w-4" aria-hidden="true" />
              </a>
            </li>
            <li>
              <a className={icon} target="_blank" rel="noreferrer noopener" href="https://www.instagram.com/deldeporte.oficial/" aria-label="Instagram de DelDeporte" title="Instagram">
                <Instagram className="h-4 w-4" aria-hidden="true" />
              </a>
            </li>
            <li>
              <a className={icon} target="_blank" rel="noreferrer noopener" href="https://www.tiktok.com/@deldeporte" aria-label="TikTok de DelDeporte" title="TikTok">
                <TikTokIcon />
              </a>
            </li>
            <li>
              <a className={icon} href="/rss.xml" aria-label="Canal RSS de noticias" title="RSS">
                <Rss className="h-4 w-4" aria-hidden="true" />
              </a>
            </li>
          </ul>
        </div>
        <nav aria-label="Deportes" className="col-span-2 min-w-0 md:col-span-1">
          <h4 className={heading}>Deportes</h4>
          <ul className="grid grid-cols-2 gap-x-6 text-sm">
            {CATEGORIES.map((c) => (
              <li key={c.slug}>
                <Link to="/categoria/$slug" params={{ slug: c.slug }} className={item}>
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="El medio" className="min-w-0">
          <h4 className={heading}>El medio</h4>
          <ul className="text-sm">
            <li><Link to="/quienes-somos" className={item}>Quiénes somos</Link></li>
            <li><Link to="/revista" className={item}>Revista digital</Link></li>
            <li><Link to="/mediakit" className={item}>Media Kit</Link></li>
            <li><TalentLink origin="footer" className={item}>Únete al equipo</TalentLink></li>
            <li><Link to="/contacto" className={item}>Contacto</Link></li>
          </ul>
        </nav>
        <nav aria-label="Compromiso editorial" className="min-w-0">
          <h4 className={heading}>Compromiso editorial</h4>
          <ul className="text-sm">
            <li><Link to="/politica-editorial" className={item}>Política editorial</Link></li>
            <li><Link to="/politica-de-verificacion" className={item}>Verificación de información</Link></li>
            <li><Link to="/politica-de-correcciones" className={item}>Correcciones</Link></li>
            <li><Link to="/politica-ia" className={item}>Uso de IA</Link></li>
          </ul>
        </nav>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col gap-x-6 gap-y-1 px-4 py-3 text-xs text-muted-foreground lg:flex-row lg:items-center lg:justify-between">
          <span>
            © {new Date().getFullYear()} DelDeporte.com — Todos los derechos reservados. DelDeporte Media · Razón social responsable de la línea editorial.
          </span>
          <div className="flex shrink-0 items-center gap-4">
            <Link to="/politica-de-privacidad" className="py-1 transition-colors hover:text-foreground">
              Política de Privacidad
            </Link>
            <span className="text-border" aria-hidden="true">|</span>
            <Link to="/terminos-de-servicio" className="py-1 transition-colors hover:text-foreground">
              Términos de Servicio
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
