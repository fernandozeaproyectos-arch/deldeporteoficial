import { useLocalStories } from "@/hooks/useLocalStories";
import { tr } from "@/lib/i18n/core";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { useState, useRef, useEffect } from "react";
import { ChevronDown, ChevronRight, MessageCircle, Search, X, LayoutDashboard, LogOut, User, Radio, ListChecks, CalendarDays, Trophy, Mic, CirclePlay, Images, Podcast, Video, ChartNoAxesCombined, Clapperboard } from "lucide-react";
import { liveNow } from "@/lib/live-now.functions";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { PUBLIC_NAV_CATEGORIES } from "@/lib/public-sections";
import { searchArticles } from "@/lib/articles.functions";
import { allowed } from "@/lib/editorial-access";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { supabase } from "@/integrations/supabase/client";
import logo from "@/assets/deldeporte-logo-horizontal.png.asset.json";
import { getPublicContentAvailability, listByType } from "@/lib/articles.functions";
import { directory } from "@/lib/bureau.functions";
import { activeLive, social } from "@/lib/dispatch-media";
import { boardState, isStale } from "@/lib/football";
import { useBoard } from "./FootballFixtures";
import "./utility-nav.css";
import "./site-header.css";
import { FootballRegions } from "./FootballRegions";
import { ScoreBar } from "./ScoreBar";
import { useDebounce } from "@/hooks/use-debounce";
import { ThemeMenu } from "./ThemeSwitcher";
import { LanguageMenu, LanguageNotice } from "./LanguageSwitcher";
import { PeopleResults } from "./PeopleResults";
import { ProfileResults, useProfileSearch } from "./profiles/Finder";
import { openChat } from "@/lib/site-chrome";

export function SiteHeader() {
  const local = useLocalStories();
  const [searchOpen, setSearchOpen] = useState(false);
  const [q, setQ] = useState("");
  const [footballOpen, setFootballOpen] = useState(false);
  const footballRef = useRef<HTMLElement>(null);
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const tucked = useTucked();
  const { railRef, more, showMore } = useRail(pathname);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const phoneRef = useRef<HTMLDivElement>(null);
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
  const people = data?.people ?? [];
  const { data: profiles } = useProfileSearch(debouncedQ);
  const hasProfiles = !!profiles && profiles.clubs.length + profiles.players.length + profiles.leagues.length > 0;

  useEffect(() => {
    if (searchOpen) setTimeout(() => inputRef.current?.focus(), 50);
  }, [searchOpen]);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node) && !phoneRef.current?.contains(e.target as Node)) {
        setSearchOpen(false);
      }
      if (authWrapRef.current && !authWrapRef.current.contains(e.target as Node)) {
        setAuthOpen(false);
      }
      if (footballRef.current && !footballRef.current.contains(e.target as Node)) {
        setFootballOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setSearchOpen(false);
        setAuthOpen(false);
        setFootballOpen(false);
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

  const results = searchOpen && q.trim().length >= 2 && (
    <div className="max-h-[60vh] overflow-y-auto rounded-lg border border-border bg-popover shadow-elegant md:max-h-[70vh]">
      <PeopleResults people={people} onPick={() => setSearchOpen(false)} className="border-b border-border p-2" />
      <ProfileResults text={debouncedQ} onPick={() => setSearchOpen(false)} className="border-b border-border p-2" />
      {suggestions.length > 0 && (hasProfiles || people.length > 0) && <p className="px-4 pt-2 text-xs font-bold text-muted-foreground">{tr("Noticias")}</p>}
      {isFetching && (
        <div className="px-4 py-3 text-sm text-muted-foreground">{tr("Buscando…")}</div>
      )}
      {!isFetching && suggestions.length === 0 && !hasProfiles && people.length === 0 && (
        <div className="px-4 py-3 text-sm text-muted-foreground">{tr("Sin resultados.")}</div>
      )}
      {suggestions.map(local).map((a) => (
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
        >{tr("Ver todos los resultados →")}</button>
      )}
    </div>
  );

  return (
    <>
    <header ref={footballRef} className="site-header">
      {/* On phones and tablets only this bar stays while reading; the tools scroll away with the page. */}
      <div data-site-bar data-tucked={tucked && !searchOpen && !footballOpen} className="site-header__bar">
      <div className="border-b border-border">
        <div className="site-header__row mx-auto flex max-w-[1400px] items-center justify-between gap-4 px-4">
          <Link to="/" className="flex shrink-0 items-center">
            <img src={logo.url} alt="DelDeporte.com" className="site-header__logo w-auto object-contain dark:hidden" loading="eager" />
          <img src="/deldeporte-logo-oscuro.webp" alt="DelDeporte.com" className="logo-dark site-header__logo w-auto object-contain hidden dark:block" loading="eager" />
          </Link>

          <nav aria-label={tr("Navegación principal")} className="site-header__nav">
            {PUBLIC_NAV_CATEGORIES.map((c) => (
              <span key={c.slug} className="site-header__item">
              <Link
                key={c.slug}
                to="/categoria/$slug"
                params={{ slug: c.slug }}
                className="site-header__link"
                activeProps={{ className: "active" }}
              >
                {tr(c.short)}
              </Link>
              {c.slug === "futbol" && (
                <button type="button" onClick={() => setFootballOpen((v) => !v)} aria-expanded={footballOpen} aria-controls="menu-futbol" aria-label={tr("Fútbol por país y competición")} className="site-header__football-toggle">
                  <ChevronDown className={`size-4 transition-transform ${footballOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                </button>
              )}
              {c.slug === "futbol" && <><Link to="/analytics" search={{}} className="site-header__link" activeProps={{ className: "active" }} activeOptions={{ includeSearch: false }}>{tr("Analytics")}</Link><Link to="/clubes" className="site-header__link" activeProps={{ className: "active" }}>{tr("Clubes")}</Link></>}
              </span>
            ))}
          </nav>

          <div ref={wrapRef} className="site-header__search relative flex items-center gap-2">
            <form onSubmit={submit} className="site-header__search-form hidden md:flex items-center">
              <div className="site-header__search-field relative">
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
                  placeholder={tr("Buscar noticias, clubes, jugadores…")}
                  aria-label={tr("Buscar noticias, clubes y jugadores")}
                  className="site-header__search-input w-56 lg:w-72 rounded-full border border-border bg-secondary/60 pl-8 pr-3 py-2 text-sm outline-none transition focus:bg-background focus:border-primary"
                />
              </div>
            </form>
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              className="md:hidden p-2 rounded hover:bg-secondary"
              aria-label={tr("Buscar")}
            >
              {searchOpen ? <X className="h-5 w-5" /> : <Search className="h-5 w-5" />}
            </button>
            {!pathname.startsWith("/chat") && (
              <button type="button" onClick={openChat} aria-label={tr("Abrir chat en vivo")} className="site-header__chat">
                <MessageCircle className="size-4" aria-hidden="true" />
                {!user && <span>{tr("Chat")}</span>}
              </button>
            )}

            {results && <div className="absolute right-0 top-full z-50 mt-2 hidden w-[420px] md:block">{results}</div>}
          </div>

          <LanguageMenu />
          <ThemeMenu />

          {/* Auth / Panel button */}
          <div ref={authWrapRef} className="site-header__auth relative flex items-center gap-1.5">
            {user ? (
              <>
                <button
                  type="button"
                  onClick={() => setAuthOpen((v) => !v)}
                  className="site-header__auth-button flex items-center gap-2 rounded-full border border-border bg-secondary/60 px-3 py-1.5 text-sm font-semibold hover:bg-secondary transition"
                  aria-label={tr("Menú de usuario")}
                  aria-expanded={authOpen}
                  title={user.email}
                >
                  <User className="h-4 w-4" />
                  <span className="site-header__username hidden sm:inline max-w-[8rem] truncate">{user.email?.split("@")[0]}</span>
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    await supabase.auth.signOut();
                    navigate({ to: "/" });
                  }}
                  className="site-header__auth-button flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1.5 text-sm font-semibold text-foreground hover:bg-secondary transition"
                  aria-label={tr("Cerrar sesión")}
                  title={tr("Cerrar sesión")}
                >
                  <LogOut className="h-4 w-4" />
                  <span className="hidden sm:inline">{tr("Salir")}</span>
                </button>
              </>
            ) : null}

            {authOpen && user && (
              <div className="absolute right-0 top-full mt-2 w-56 rounded-lg border border-border bg-popover shadow-elegant z-50 p-2">
                <div className="px-3 py-2 text-xs text-muted-foreground border-b border-border mb-1">
                  {user.email}
                </div>
                {contributor && (
                  <a href="/mi-redaccion" className="block rounded p-3 font-bold text-primary">{tr("Mi redacción")}</a>
                )}
                {isStaff && (
                  <Link
                    to="/admin"
                    onClick={() => setAuthOpen(false)}
                    className="flex items-center gap-2 rounded px-3 py-2 text-sm font-semibold text-foreground hover:bg-secondary"
                  >
                    <LayoutDashboard className="h-4 w-4 text-primary" />{tr("Panel editorial")}</Link>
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
                  <LogOut className="h-4 w-4" />{tr("Cerrar sesión")}</button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Mobile category nav */}
      <div className="site-header__mobile-nav border-b border-border">
        <nav ref={railRef} aria-label={tr("Navegación principal")} className="site-header__rail mx-auto flex max-w-[1400px] gap-1 overflow-x-auto px-3 py-2">
          {PUBLIC_NAV_CATEGORIES.map((c) => (
            <span key={c.slug} className="contents">
            <Link
              key={c.slug}
              to="/categoria/$slug"
              params={{ slug: c.slug }}
              className="site-header__link"
              activeProps={{ className: "active" }}
            >
              {tr(c.short)}
            </Link>
            {c.slug === "futbol" && (
                <button type="button" onClick={() => setFootballOpen((v) => !v)} aria-expanded={footballOpen} aria-controls="menu-futbol" aria-label={tr("Fútbol por país y competición")} className="site-header__football-toggle min-w-9 shrink-0 rounded px-2">
                  <ChevronDown className={`size-4 transition-transform ${footballOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                </button>
              )}
            {c.slug === "futbol" && <><Link to="/analytics" search={{}} className="site-header__link" activeProps={{ className: "active" }} activeOptions={{ includeSearch: false }}>{tr("Analytics")}</Link><Link to="/clubes" className="site-header__link" activeProps={{ className: "active" }}>{tr("Clubes")}</Link></>}
            </span>
          ))}
        </nav>
        {more && (
          <button type="button" onClick={showMore} aria-label={tr("Ver más secciones")} className="site-header__more">
            <ChevronRight className="size-5" aria-hidden="true" />
          </button>
        )}
      </div>

      {footballOpen && (
        <nav id="menu-futbol" aria-label={tr("Fútbol por país y competición")} className="max-h-[60vh] overflow-y-auto border-b border-border bg-background">
          <div className="mx-auto max-w-[1400px] px-4 py-4">
            <FootballRegions onNavigate={() => setFootballOpen(false)} />
          </div>
        </nav>
      )}

      {/* Mobile search drawer */}
      {searchOpen && (
        <div ref={phoneRef} className="relative md:hidden border-b border-border bg-background px-3 py-2">
          <form onSubmit={submit} className="relative">
            <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              type="search"
              placeholder={tr("Buscar noticias, clubes, jugadores…")}
              aria-label={tr("Buscar noticias, clubes y jugadores")}
              className="w-full rounded-full border border-border bg-secondary pl-8 pr-3 py-2 text-sm outline-none focus:border-primary"
              autoFocus
            />
          </form>
          {results && <div className="absolute inset-x-3 top-full z-50 mt-1">{results}</div>}
        </div>
      )}
      </div>

      {contributor && (
        <a href="/mi-redaccion" className="flex min-h-12 items-center justify-center gap-2 bg-primary px-3 text-base font-bold text-primary-foreground">
          <LayoutDashboard className="size-5" aria-hidden="true" />{tr(" Mi redacción")}</a>
      )}
      <div className="site-header__tools">
      <UtilityNav availability={availability} />

      <ScoreBar />
      </div>
    </header>
    <LanguageNotice />
    </>
  );
}

/** Mantiene los enlaces multimedia condicionados a contenido publicado. */
function UtilityNav({ availability }: { availability?: { galeria: boolean; video: boolean; podcast: boolean } }) {
  const { fixtures, now, isError } = useBoard();
  const { data: bureau, isError: bureauError } = useQuery({
    queryKey: ["corresponsales"],
    queryFn: () => directory(),
    staleTime: 10_000,
    refetchInterval: 30_000,
    retry: false,
  });
  const { data: latestVideo, isError: videoError } = useQuery({
    queryKey: ["utility-nav", "latest-video"],
    queryFn: () => listByType({ data: { type: "video", limit: 1 } }),
    enabled: availability?.video === true,
    staleTime: 300_000,
    refetchInterval: 300_000,
    retry: false,
  });

  const live = !isError && fixtures.some((f) => boardState(f, now) === "live" && !isStale(f, now));
  const upcoming = !isError && fixtures.some((f) => boardState(f, now) === "prox");
  const final = !isError && fixtures.some((f) => boardState(f, now) === "fin");
  // Misma consulta que la franja «EN VIVO» (se comparte la caché, sin peticiones extra).
  const { data: liveList } = useQuery({ queryKey: ["live-now"], queryFn: () => liveNow(), refetchInterval: 60_000, staleTime: 30_000 });
  const liveCorrespondent = !!liveList?.length;
  const coverage = !bureauError && !!bureau && !bureau.demo && bureau.stories.some((story) => {
    const source = social(story.video_url || "");
    return activeLive(story, now) && bureau.people.some((p) => p.slug === story.bureau)
      && !!source && [tr("TikTok LIVE"), "YouTube"].includes(source.name);
  });
  const videoDate = Date.parse(latestVideo?.articles[0]?.published_at ?? "");
  const newVideo = !videoError && Number.isFinite(videoDate) && videoDate <= now && now - videoDate < 86_400_000;

  const liveCount = isError ? 0 : fixtures.filter((f) => boardState(f, now) === "live" && !isStale(f, now)).length;
  const groups = [
    {
      title: tr("Partidos"),
      items: [
        { to: "/resultados", label: tr("Resultados"), Icon: ListChecks, signal: final ? tr("Resultados recién finalizados") : "" },
        { to: "/posiciones", label: tr("Posiciones"), Icon: Trophy, signal: "" },
        { to: "/calendario", label: tr("Calendario"), Icon: CalendarDays, signal: upcoming ? tr("Partidos próximos a comenzar") : "" },
      ],
    },
    {
      title: tr("Equipo"),
      items: [
        { to: "/corresponsales", label: tr("Corresponsales"), Icon: Mic, signal: coverage ? tr("Cobertura en directo") : "", live: coverage },
        { to: "/exclusivas", label: tr("Exclusivas"), Icon: Clapperboard, signal: "" },
        { to: "/directos", label: tr("Directos"), Icon: Video, signal: liveCorrespondent ? tr("Corresponsal en directo") : "", live: liveCorrespondent },
        { to: "/galerias", label: tr("Galerías"), Icon: Images, signal: "", hidden: !availability?.galeria },
        { to: "/videos", label: tr("Videos"), Icon: CirclePlay, signal: newVideo ? tr("Video publicado en las últimas 24 horas") : "", hidden: !availability?.video },
        { to: "/podcasts", label: "Podcasts", Icon: Podcast, signal: "", hidden: !availability?.podcast },
      ],
    },
  ];

  return (
    <nav aria-label={tr("Herramientas y contenidos deportivos")} className="utility-nav">
      <div className="utility-nav__in">
        <Link
          to="/en-vivo"
          className="utility-nav__live"
          data-on={live}
          activeProps={{ className: "is-active" }}
          aria-label={live ? tr("En vivo: {0} partidos ahora", [liveCount]) : tr("En vivo: sin partidos ahora")}
        >
          <span className="utility-nav__dot" aria-hidden="true" />
          <span className="utility-nav__live-tag">{live ? <><span className="utility-nav__live-word">{tr("EN VIVO")}</span><span className="utility-nav__live-n">{liveCount}</span></> : tr("EN VIVO")}</span>
          <span className="utility-nav__live-text">{live ? tr("{0} partidos ahora", [liveCount]) : tr("Sin partidos ahora")}</span>
        </Link>
        <div className="utility-nav__links">
          {groups.map((group, g) => (
            <div key={group.title} className="utility-nav__group" role="group" aria-label={group.title}>
              {g > 0 && <span className="utility-nav__sep" aria-hidden="true" />}
              <span className="utility-nav__group-title" aria-hidden="true">{group.title}</span>
              {group.items.filter((item) => !("hidden" in item && item.hidden)).map((item) => {
                const { Icon, label, to, signal } = item;
                const isLive = "live" in item && item.live;
                return (
                  <Link
                    key={to}
                    to={to}
                    className="utility-nav__link"
                    activeProps={{ className: "is-active" }}
                    title={signal ? label + " · " + signal : label}
                    aria-label={signal ? label + ": " + signal : label}
                  >
                    <Icon className="utility-nav__icon" strokeWidth={1.8} aria-hidden="true" />
                    <span>{label}</span>
                    {isLive ? <span className="utility-nav__badge">LIVE</span> : signal ? <span className="utility-nav__new" aria-hidden="true" /> : null}
                  </Link>
                );
              })}
            </div>
          ))}
        </div>
        <Link to="/analytics" className="utility-nav__cta" activeProps={{ className: "is-active" }} title={tr("Analytics: estadísticas, pronósticos y comparativas")}>
          <span className="utility-nav__cta-icon" aria-hidden="true"><ChartNoAxesCombined strokeWidth={2.2} /></span>
          <span className="utility-nav__cta-label">{tr("ANALYTICS")}</span>
          <span className="utility-nav__cta-hint">{tr("Radar · Comparador")}</span>
          <ChevronRight className="utility-nav__arrow" aria-hidden="true" />
        </Link>
      </div>
    </nav>
  );
}



/** True while the reader moves down the page: the logo row steps aside until they scroll back up. */
function useTucked() {
  const [tucked, setTucked] = useState(false);
  useEffect(() => {
    let last = window.scrollY;
    const onScroll = () => {
      const y = window.scrollY;
      if (y < 160) setTucked(false);
      else if (Math.abs(y - last) < 8) return;
      else setTucked(y > last);
      last = y;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  return tucked;
}

/** The section row on small screens: keeps the current section in view and says when there is more. */
function useRail(pathname: string) {
  const railRef = useRef<HTMLElement>(null);
  const [more, setMore] = useState(true);
  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const check = () => setMore(rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 8);
    check();
    rail.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    return () => {
      rail.removeEventListener("scroll", check);
      window.removeEventListener("resize", check);
    };
  }, []);
  useEffect(() => {
    const rail = railRef.current;
    const active = rail?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!rail || !active) return;
    rail.scrollLeft += active.getBoundingClientRect().left - rail.getBoundingClientRect().left - 48;
  }, [pathname]);
  const showMore = () => railRef.current?.scrollBy({ left: railRef.current.clientWidth * 0.7, behavior: "smooth" });
  return { railRef, more, showMore };
}
