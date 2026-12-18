import { TalentLink } from "./TalentBanner";
import { Link } from "@tanstack/react-router";
import { CATEGORIES } from "@/lib/categories";
import logo from "@/assets/deldeporte-logo-horizontal.png.asset.json";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-border bg-card">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:grid-cols-4">
        <div>
          <img src={logo.url} alt="DelDeporte.com" className="h-14 w-auto max-w-full object-contain sm:h-16" />
          <p className="mt-4 max-w-sm text-sm text-muted-foreground">
            Medio periodístico deportivo digital con cobertura 24/7 del
            fútbol global, la Fórmula 1, la NBA, la NFL, el tenis y el motociclismo.
          </p>
          <p className="mt-3 text-xs text-muted-foreground">
            DelDeporte Media · Razón social responsable de la línea editorial.
          </p>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Secciones</h4>
          <ul className="space-y-2 text-sm">
            {CATEGORIES.map((c) => (
              <li key={c.slug}>
                <Link to="/categoria/$slug" params={{ slug: c.slug }} className="hover:text-primary">
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">El medio</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/quienes-somos" className="hover:text-primary">Quiénes somos</Link></li>
            <li><Link to="/revista" className="hover:text-primary">Revista digital</Link></li>
            <li><Link to="/mediakit" className="hover:text-primary">Media Kit</Link></li>
            <li><TalentLink origin="footer" className="hover:text-primary">Únete al equipo</TalentLink></li>
            <li><Link to="/contacto" className="hover:text-primary">Contacto</Link></li>
            <li><a className="hover:text-primary" href="mailto:contacto@deldeporte.com">contacto@deldeporte.com</a></li>
            <li><a className="hover:text-primary" target="_blank" rel="noreferrer noopener" href="https://www.instagram.com/deldeporte.oficial/">Instagram</a></li>
            <li><a className="hover:text-primary" target="_blank" rel="noreferrer noopener" href="https://www.tiktok.com/@deldeporte">TikTok</a></li>
            <li><a className="hover:text-primary" href="/rss.xml">RSS</a></li>
          </ul>
        </div>
        <div>
          <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Estándares editoriales</h4>
          <ul className="space-y-2 text-sm">
            <li><Link to="/politica-editorial" className="hover:text-primary">Política editorial</Link></li>
            <li><Link to="/politica-de-verificacion" className="hover:text-primary">Verificación de información</Link></li>
            <li><Link to="/politica-de-correcciones" className="hover:text-primary">Correcciones</Link></li>
            <li><Link to="/politica-ia" className="hover:text-primary">Uso de IA</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <span>© {new Date().getFullYear()} DelDeporte.com — Todos los derechos reservados.</span>
          <div className="flex items-center gap-4">
            <Link to="/politica-de-privacidad" className="hover:text-foreground transition-colors">
              Política de Privacidad
            </Link>
            <span className="text-border">|</span>
            <Link to="/terminos-de-servicio" className="hover:text-foreground transition-colors">
              Términos de Servicio
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
