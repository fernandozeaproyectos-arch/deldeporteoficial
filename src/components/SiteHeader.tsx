import { Link } from "@tanstack/react-router";
import { CATEGORIES } from "@/lib/categories";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-border bg-background/85 backdrop-blur-xl">
      <div className="border-b border-border/60 bg-primary/95">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-1.5 text-[11px] font-semibold uppercase tracking-widest text-primary-foreground">
          <span className="flex items-center gap-2">
            <span className="live-dot" />
            En vivo — Cobertura Mundial 2026
          </span>
          <span className="hidden sm:inline opacity-90">
            {new Date().toLocaleDateString("es-ES", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}
          </span>
        </div>
      </div>
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 py-4">
        <Link to="/" className="group flex items-baseline gap-1">
          <span className="font-display text-3xl leading-none tracking-tight text-foreground">
            DEL<span className="text-primary">DEPORTE</span>
          </span>
          <span className="text-xs font-bold uppercase tracking-[0.3em] text-muted-foreground">.com</span>
        </Link>
        <nav className="hidden md:flex items-center gap-1">
          {CATEGORIES.map((c) => (
            <Link
              key={c.slug}
              to="/categoria/$slug"
              params={{ slug: c.slug }}
              className="rounded-md px-3 py-2 text-sm font-semibold uppercase tracking-wide text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground [&.active]:text-primary"
              activeProps={{ className: "active" }}
            >
              {c.short}
            </Link>
          ))}
        </nav>
      </div>
      <div className="md:hidden border-t border-border">
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 py-2">
          {CATEGORIES.map((c) => (
            <Link
              key={c.slug}
              to="/categoria/$slug"
              params={{ slug: c.slug }}
              className="whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              {c.short}
            </Link>
          ))}
        </div>
      </div>
    </header>
  );
}
