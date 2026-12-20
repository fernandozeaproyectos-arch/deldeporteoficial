import { Link, useNavigate } from "@tanstack/react-router";
import { useState, useRef, useEffect } from "react";
import { Search, X, LayoutDashboard, LogOut, User } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PUBLIC_NAV_CATEGORIES } from "@/lib/public-sections";
import { searchArticles } from "@/lib/articles.functions";
import { allowed } from "@/lib/editorial-access";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { supabase } from "@/integrations/supabase/client";
import logo from "@/assets/deldeporte-logo-horizontal.png.asset.json";
import { getPublicContentAvailability } from "@/lib/articles.functions";
import { ScoreBar } from "./ScoreBar";

export function SiteHeader() {
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState("");
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const authWrapRef = useRef<HTMLDivElement>(null);
  const search = useServerFn(searchArticles);
  const fetchAvailability = useServerFn(getPublicContentAvailability);
  const { user, isStaff, roles } = useCurrentUser();
  const contributor = user && allowed(roles, "submission");
  const [authOpen, setAuthOpen] = useState(false);
  const { data: availability } = useQuery({
    queryKey: ["public-content-availability"],
    queryFn: () => fetchAvailability(),
    staleTime: 60_000,
  });

  const debouncedQ = useDebounce(q, 220);
  const { data, isFetching } = useQuery({
    queryKey: ["search-suggest", debouncedQ],
    queryFn: () => search({ data: { q: debouncedQ, limit: 6 } }),
    enabled: debouncedQ.trim().length >= 2,
    staleTime: 30_000,
  });
  const suggestions = data?.articles ?? [];

  useEffect(() => {
    if (searchOpen) setTimeout(() => inputRef.current?.focus(), 50);
  }, [searchOpen]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (authWrapRef.current && !authWrapRef.current.contains(e.target as Node)) {
        setAuthOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setAuthOpen(false);
      }
    };
    document.addEventListener("mousedown", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const term = q.trim();
    if (!term) return;
    setSearchOpen(false);
    navigate({ to: "/buscar", search: { q: term } });
  }

  return (
    <header className="sticky top-0 z-50 bg-background/95 backdrop-blur-xl shadow-sm">
      <div className="border-b border-border">
        <div className="mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4 py-3">
          <Link to="/" className="flex shrink-0 items-center">
            <img src={logo.url} alt="DelDeporte.com" className="h-12 w-auto object-contain sm:h-14 md:h-[4.125rem]" loading="eager" />
          </Link>

          <nav className="hidden lg:flex items-center gap-0.5 flex-1 justify-center">
            {PUBLIC_NAV_CATEGORIES.map((c) => (
              <Link
                key={c.slug}
                to="/categoria/$slug"
                params={{ slug: c.slug }}
                className="relative rounded px-2.5 py-2 text-[13px] font-bold uppercase tracking-wide text-foreground/80 transition-colors hover:text-primary [&.active]:text-primary"
                activeProps={{ className: "active" }}
              >
                {c.short}
              </Link>
            ))}
          </nav>

          <div ref={wrapRef} className="relative flex items-center gap-2">
            <form onSubmit={submit} className="hidden md:flex items-center">
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
                <input
                  ref={inputRef}
                  value={q}
                  onChange={(e) => {
                    setQ(e.target.value);
                    setSearchOpen(true);
                  }}
                  onFocus={() => setSearchOpen(true)}
                  type="search"
                  placeholder="Buscar noticias, equipos, pilotos…"
                  className="w-56 lg:w-72 rounded-full border border-border bg-secondary/60 pl-8 pr-3 py-2 text-sm outline-none transition focus:bg-background focus:border-primary focus:w-80"
                />
              </div>
            </form>
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              className="md:hidden p-2 rounded hover:bg-secondary"
              aria-label="Buscar"
            >
              {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
            </button>

            {searchOpen && q.trim().length >= 2 && (
              <div className="absolute right-0 top-full mt-2 w-[min(92vw,420px)] max-h-[70vh] overflow-y-auto rounded-lg border border-border bg-popover shadow-elegant z-50">
                {isFetching && (
                  <div className="px-4 py-3 text-sm text-muted-foreground">Buscando…</div>
                )}
                {!isFetching && suggestions.length === 0 && (
                  <div className="px-4 py-3 text-sm text-muted-foreground">Sin resultados.</div>
                )}
                {suggestions.map((a) => (
                  <Link
                    key={a.id}
                    to="/noticia/$slug"
                    params={{ slug: a.slug }}
                    onClick={() => setSearchOpen(false)}
                    className="flex gap-3 px-3 py-2.5 hover:bg-secondary border-b border-border last:border-b-0"
                  >
                    {a.image_url ? (
                      <img src={a.image_url} alt="" className="h-12 w-16 rounded object-cover shrink-0" loading="lazy" />
                    ) : (
                      <div className="h-12 w-16 rounded bg-muted shrink-0" />
                    )}
                    <div className="min-w-0">
                      <div className="text-[10px] font-bold uppercase tracking-widest text-primary">{a.category}</div>
                      <div className="text-sm font-semibold leading-snug break-words">{a.title}</div>
                    </div>
                  </Link>
                ))}
                {suggestions.length > 0 && (
                  <button
                    type="button"
                    onClick={submit as any}
                    className="block w-full bg-secondary px-4 py-2.5 text-sm font-semibold text-primary hover:bg-secondary/70"
                  >
                    Ver todos los resultados →
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Auth / Panel button */}
          <div ref={authWrapRef} className="relative flex items-center gap-1.5">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setAuthOpen((v) => !v)}
                  className="flex items-center gap-2 rounded-full border border-border bg-secondary/60 px-3 py-1.5 text-sm font-semibold hover:bg-secondary transition"
                  aria-label="Menú de usuario"
                >
                  <User className="h-4 w-4" />
                  <span className="hidden sm:inline max-w-[8rem] truncate">{user.email?.split("@")[0]}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await supabase.auth.signOut();
                    navigate({ to: "/" });
                  }}
                  className="flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-sm font-semibold text-foreground hover:bg-secondary transition"
                  aria-label="Cerrar sesión"
                  title="Cerrar sesión"
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">Salir</span>
                </button>
              </>
            ) : null}

            {authOpen && user && (
              <div className="absolute right-0 top-full mt-2 w-56 rounded-lg border border-border bg-popover shadow-elegant z-50 p-2">
                <div className="px-3 py-2 text-xs text-muted-foreground border-b border-border mb-1">
                  {user.email}
                </div>
                {contributor && (
                  <a href="/mi-redaccion" className="block rounded p-3 font-bold text-primary">Mi redacción</a>
                )}
                {isStaff && (
                  <Link
                    to="/admin"
                    onClick={() => setAuthOpen(false)}
                    className="flex items-center gap-2 rounded px-3 py-2 text-sm font-semibold text-foreground hover:bg-secondary"
                  >
                    <LayoutDashboard className="h-4 w-4 text-primary" />
                    Panel editorial
                  </Link>
                )}
                <button
                  type="button"
                  onClick={async () => {
                    await supabase.auth.signOut();
                    setAuthOpen(false);
                    navigate({ to: "/" });
                  }}
                  className="flex w-full items-center gap-2 rounded px-3 py-2 text-sm text-muted-foreground hover:bg-secondary"
                >
                  <LogOut className="h-4 w-4" />
                  Cerrar sesión
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {contributor && (
        <a href="/mi-redaccion" className="flex min-h-12 items-center justify-center gap-2 bg-primary px-3 text-base font-bold text-primary-foreground">
          <LayoutDashboard className="size-5" aria-hidden="true" /> Mi redacción
        </a>
      )}
      {/* Mobile category nav */}
      <div className="lg:hidden border-b border-border">
        <div className="mx-auto flex max-w-[1400px] gap-1 overflow-x-auto px-3 py-2">
          {PUBLIC_NAV_CATEGORIES.map((c) => (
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

      {/* Editorial sections nav */}
      <div className="border-b border-border bg-secondary/30">
        <div className="mx-auto flex max-w-[1400px] items-center gap-1 overflow-x-auto px-3 py-1.5">
          <Link to="/en-vivo" className="inline-flex items-center gap-1.5 whitespace-nowrap rounded px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-emerald-700 hover:bg-emerald-50">
            <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-600" /> En vivo
          </Link>
          <Link to="/resultados" className="whitespace-nowrap rounded px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-foreground/70 hover:bg-background hover:text-primary">Resultados</Link>
          <Link to="/calendario" className="whitespace-nowrap rounded px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-foreground/70 hover:bg-background hover:text-primary">Calendario</Link>
          <Link to="/posiciones" className="whitespace-nowrap rounded px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-foreground/70 hover:bg-background hover:text-primary">Posiciones</Link>
          <a href="/corresponsales" className="whitespace-nowrap rounded px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-primary">Corresponsales</a>
          {availability?.galeria && <Link to="/galerias" className="whitespace-nowrap rounded px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-foreground/70 hover:bg-background hover:text-primary">Galerías</Link>}
          {availability?.video && <Link to="/videos" className="whitespace-nowrap rounded px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-foreground/70 hover:bg-background hover:text-primary">Videos</Link>}
          {availability?.podcast && <Link to="/podcasts" className="whitespace-nowrap rounded px-3 py-1 text-[11px] font-bold uppercase tracking-widest text-foreground/70 hover:bg-background hover:text-primary">Podcasts</Link>}
        </div>
      </div>

      {/* Mobile search drawer */}
      {searchOpen && (
        <div className="md:hidden border-b border-border bg-background px-3 py-2">
          <form onSubmit={submit} className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              type="search"
              placeholder="Buscar noticias…"
              className="w-full rounded-full border border-border bg-secondary pl-8 pr-3 py-2 text-sm outline-none focus:border-primary"
              autoFocus
            />
          </form>
        </div>
      )}

      <ScoreBar />
    </header>
  );
}

function useDebounce<T>(value: T, ms: number) {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return v;
}
