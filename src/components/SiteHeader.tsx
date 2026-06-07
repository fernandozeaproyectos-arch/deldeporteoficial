import { Link } from "@tanstack/react-router";
import { CATEGORIES } from "@/lib/categories";
import logo from "@/assets/logo-deldeporte.webp";
import { ScoreBar } from "./ScoreBar";

export function SiteHeader() {
  const today = new Date().toLocaleDateString("es-ES", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-xl shadow-sm">
      {/* Thin utility bar */}
      <div className="bg-foreground text-background">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-1 text-[10px] font-semibold uppercase tracking-[0.2em]">
          <span className="capitalize opacity-80">{today}</span>
          <div className="flex items-center gap-4 opacity-80">
            <Link to="/categoria/$slug" params={{ slug: "mundial-2026" }} className="hover:text-primary-foreground hover:opacity-100">
              Mundial 2026
            </Link>
            <Link to="/categoria/$slug" params={{ slug: "formula-1" }} className="hover:opacity-100">
              F1
            </Link>
            <a href="/rss.xml" className="hidden sm:inline hover:opacity-100">RSS</a>
          </div>
        </div>
      </div>

      {/* Main header: logo + nav */}
      <div className="border-b border-border">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-6 px-4 py-3">
          <Link to="/" className="flex shrink-0 items-center">
            <img
              src={logo}
              alt="DelDeporte.com"
              className="h-9 md:h-11 w-auto"
              loading="eager"
            />
          </Link>

          <nav className="hidden md:flex items-center gap-1">
            {CATEGORIES.map((c) => (
              <Link
                key={c.slug}
                to="/categoria/$slug"
                params={{ slug: c.slug }}
                className="relative rounded px-3 py-2 text-sm font-bold uppercase tracking-wide text-foreground/80 transition-colors hover:text-primary [&.active]:text-primary"
                activeProps={{ className: "active" }}
              >
                {c.short}
              </Link>
            ))}
          </nav>

          <Link
            to="/categoria/$slug"
            params={{ slug: "mundial-2026" }}
            className="hidden lg:inline-flex items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-xs font-bold uppercase tracking-widest text-primary-foreground hover:bg-primary/90"
          >
            <span className="live-dot" /> Cobertura en vivo
          </Link>
        </div>
      </div>

      {/* Mobile category nav */}
      <div className="md:hidden border-b border-border">
        <div className="mx-auto flex max-w-[1400px] gap-1 overflow-x-auto px-3 py-2">
          {CATEGORIES.map((c) => (
            <Link
              key={c.slug}
              to="/categoria/$slug"
              params={{ slug: c.slug }}
              className="whitespace-nowrap rounded px-3 py-1.5 text-xs font-bold uppercase tracking-wide text-foreground/80 hover:bg-secondary hover:text-primary"
            >
              {c.short}
            </Link>
          ))}
        </div>
      </div>

      {/* Live scoreboard ticker */}
      <ScoreBar />
    </header>
  );
}
