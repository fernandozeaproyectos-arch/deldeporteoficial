import { Link } from "@tanstack/react-router";
import { CATEGORIES } from "@/lib/categories";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-border bg-card">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-12 md:grid-cols-3">
        <div>
          <div className="font-display text-2xl">
            DEL<span className="text-primary">DEPORTE</span>
            <span className="ml-1 text-xs font-bold uppercase tracking-[0.3em] text-muted-foreground">.com</span>
          </div>
          <p className="mt-3 max-w-sm text-sm text-muted-foreground">
            Portal de noticias deportivas con cobertura 24/7 del Mundial 2026, la Champions League,
            el fútbol global y la Fórmula 1.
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
          <h4 className="mb-3 text-xs font-bold uppercase tracking-widest text-muted-foreground">Sobre nosotros</h4>
          <p className="text-sm text-muted-foreground">
            Redacción digital activa día y noche. Actualizamos nuestras secciones cada pocas horas
            para que nunca te pierdas una jugada.
          </p>
        </div>
      </div>
      <div className="border-t border-border">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-4 py-5 text-xs text-muted-foreground sm:flex-row sm:items-center">
          <span>© {new Date().getFullYear()} DelDeporte.com — Todos los derechos reservados.</span>
          <span>Hecho para los que viven el deporte.</span>
        </div>
      </div>
    </footer>
  );
}
