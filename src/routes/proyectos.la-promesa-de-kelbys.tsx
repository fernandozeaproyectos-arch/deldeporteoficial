import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Scissors, Share2, Download, Radio, CalendarDays, Trophy } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { getPromesa, votePromesa } from "@/lib/promesa.functions";
import { MILESTONES, PROMESA_PATH, cr7Stats, type PromesaGoal } from "@/lib/promesa";
import type { PromesaState } from "@/lib/promesa.server";

const URL_ = "https://deldeporte.com" + PROMESA_PATH;
const PORTRAIT =
  "https://deldeporte.com/api/public/bureau-photo/portrait-a6f6474a-3a89-4f3b-86ec-df8e18514060.jpg";
const card = (f: "post" | "story") =>
  `https://wsrv.nl/?url=${encodeURIComponent(`https://deldeporte.com/api/public/promesa-card/actual.${f}.svg`)}&w=1080&h=${f === "post" ? 1350 : 1920}&fit=cover&output=jpg&q=92`;
const n = (v: number) => String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
const monthName = (ym: string) => MONTHS[Number(ym.slice(5, 7)) - 1] + " " + ym.slice(0, 4);
const dateLong = (iso: string) =>
  new Date(iso).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });
const kickoff = (iso: string) =>
  new Date(iso).toLocaleString("es-ES", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });

export const Route = createFileRoute("/proyectos/la-promesa-de-kelbys")({
  loader: () => getPromesa(),
  head: ({ loaderData }) => {
    const left = loaderData?.left ?? 0;
    const title = loaderData?.done
      ? "¡Cristiano llegó a 1.000 goles! Kelbys se corta el pelo | DelDeporte"
      : `La promesa de Kelbys: faltan ${n(left)} goles de Cristiano | DelDeporte`;
    const description =
      "EL KELBYS, corresponsal de DelDeporte en Madrid, no se corta el pelo hasta que Cristiano Ronaldo llegue a los 1.000 goles. Contador en vivo, cada gol y su pelo semana a semana.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:url", content: URL_ },
        { property: "og:image", content: card("post") },
        { name: "twitter:title", content: title },
        { name: "twitter:image", content: card("post") },
      ],
      links: [{ rel: "canonical", href: URL_ }],
    };
  },
  component: PromesaPage,
});

function PromesaPage() {
  const initial = Route.useLoaderData();
  const { data } = useQuery({
    queryKey: ["promesa"],
    queryFn: () => getPromesa(),
    initialData: initial,
    refetchInterval: (q) => ((q.state.data as PromesaState | undefined)?.match.state === "live" ? 30_000 : 120_000),
  });
  const s = data as PromesaState;
  return (
    <>
      <SiteHeader />
      <main className="overflow-x-clip bg-[#f4f7f5] pb-16 dark:bg-background">
        <Hero s={s} />
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)] gap-10 px-4">
          <MatchBanner s={s} />
          {s.done && <Final s={s} />}
          <Calendar s={s} />
          <Hair s={s} />
          <Strip s={s} />
          <Cifras s={s} />
          <Highlights s={s} />
          <Forecast s={s} />
          <ShareBox />
          <p className="text-center text-sm text-muted-foreground">
            Una historia de{" "}
            <Link to="/corresponsales/$slug" params={{ slug: "el-kelbys" }} className="font-bold text-primary underline">
              EL KELBYS
            </Link>
            , corresponsal de DelDeporte en Madrid. Goles oficiales de Cristiano con clubes y selección (sin amistosos), con datos de ESPN; se actualiza
            solo durante sus partidos.
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

/** Número que sube animado hasta el valor real al entrar en pantalla. */
function useCountUp(target: number, from: number) {
  const [v, setV] = useState(target);
  const done = useRef(false);
  useEffect(() => {
    if (done.current) return setV(target);
    done.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return setV(target);
    const start = performance.now();
    let raf = 0;
    const tick = (t: number) => {
      const p = Math.min(1, (t - start) / 1800);
      setV(Math.round(from + (target - from) * (1 - Math.pow(1 - p, 3))));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, from]);
  return v;
}

const HERO_CSS = `
@keyframes pk-burns{0%{transform:scale(1.02) translate3d(0,0,0)}100%{transform:scale(1.12) translate3d(-2%,-1.5%,0)}}
@keyframes pk-sweep{0%{transform:translateX(-120%) skewX(-18deg)}60%,100%{transform:translateX(320%) skewX(-18deg)}}
@keyframes pk-rise{0%{transform:translateY(0) scale(.6);opacity:0}15%{opacity:.9}100%{transform:translateY(-110vh) scale(1);opacity:0}}
@keyframes pk-in{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:none}}
@keyframes pk-glow{0%,100%{filter:drop-shadow(0 0 10px rgba(22,179,74,.55))}50%{filter:drop-shadow(0 0 26px rgba(224,165,38,.8))}}
.pk-burns{animation:pk-burns 22s ease-in-out infinite alternate}
.pk-sweep{animation:pk-sweep 7s ease-in-out infinite}
.pk-rise{animation:pk-rise linear infinite}
.pk-in{animation:pk-in .9s cubic-bezier(.2,.7,.2,1) both}
.pk-glow{animation:pk-glow 3.2s ease-in-out infinite}
@media (prefers-reduced-motion:reduce){.pk-burns,.pk-sweep,.pk-rise,.pk-glow{animation:none}.pk-in{animation:none}}
`;
/** Partículas doradas y verdes que suben, en posiciones fijas (mismo HTML en servidor y navegador). */
const SPARKS = Array.from({ length: 22 }, (_, i) => ({
  left: (i * 37) % 100,
  size: 3 + ((i * 7) % 6),
  dur: 9 + ((i * 5) % 9),
  delay: -((i * 13) % 17),
  gold: i % 3 !== 0,
}));

function Hero({ s }: { s: PromesaState }) {
  const shown = useCountUp(s.count, Math.max(0, s.count - 120));
  const r = 132, c = 2 * Math.PI * r;
  const pct = Math.min(1, shown / s.goal);
  const kelbys = s.photos.at(-1)?.image_url ?? PORTRAIT;
  const [y, setY] = useState(0);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    const on = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => setY(Math.min(window.scrollY, 900))); };
    window.addEventListener("scroll", on, { passive: true });
    return () => { window.removeEventListener("scroll", on); cancelAnimationFrame(raf); };
  }, []);
  return (
    <section className="relative isolate min-h-[88vh] overflow-hidden bg-[#01142f] text-white">
      <style>{HERO_CSS}</style>
      {/* Cristiano a sangre: arriba en el móvil, a la derecha en el escritorio; zoom lento y paralaje */}
      <div
        className="absolute right-0 top-0 -z-10 h-[58vh] w-full overflow-hidden md:inset-y-0 md:h-auto md:w-[55%]"
        style={{ transform: `translate3d(0, ${y * 0.35}px, 0)` }}
      >
        <img
          src={s.hero.url}
          alt="Cristiano Ronaldo"
          fetchPriority="high"
          className="pk-burns h-full w-full object-cover object-[42%_12%] md:object-[55%_15%]"
        />
      </div>
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#01142f] from-45% via-[#01142f]/70 via-60% to-transparent md:hidden" />
      <div className="absolute inset-0 -z-10 hidden bg-gradient-to-r from-[#01142f] from-45% via-[#01142f]/60 via-60% to-transparent md:block" />
      <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#01142f]/80 via-transparent to-transparent" />
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 -z-10 w-1/3 bg-gradient-to-r from-transparent via-white/10 to-transparent pk-sweep" />
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        {SPARKS.map((p, i) => (
          <span
            key={i}
            className="pk-rise absolute bottom-[-20px] rounded-full"
            style={{
              left: p.left + "%", width: p.size, height: p.size, animationDuration: p.dur + "s", animationDelay: p.delay + "s",
              background: p.gold ? "#E0A526" : "#16b34a", boxShadow: `0 0 ${p.size * 3}px ${p.gold ? "#E0A526" : "#16b34a"}`,
            }}
          />
        ))}
      </div>
      <div className="relative mx-auto flex min-h-[88vh] max-w-6xl items-end px-4 pb-14 pt-[40vh] md:items-center md:pt-14">
        <div className="pk-in max-w-xl">
          <p className="mb-4 inline-flex items-center gap-3 rounded-full bg-black/30 py-1 pl-1 pr-4 text-xs font-black uppercase tracking-[0.2em] text-[#E0A526] backdrop-blur">
            <img src={kelbys} alt="EL KELBYS" className="h-9 w-9 rounded-full border-2 border-[#E0A526] object-cover" />
            <Scissors className="h-4 w-4" /> Desde Madrid con EL KELBYS
          </p>
          <h1 className="font-display text-6xl leading-[0.9] drop-shadow-xl md:text-8xl">
            La promesa
            <br />
            <span className="bg-gradient-to-r from-[#E0A526] via-[#ffe08a] to-[#E0A526] bg-clip-text text-transparent">de Kelbys</span>
          </h1>
          <p className="mt-5 max-w-lg text-base text-white/90 drop-shadow md:text-lg">
            Nuestro corresponsal Kelbys lleva un año sin cortarse el cabello y no lo hará hasta que{" "}
            <b>Cristiano Ronaldo alcance los {n(s.goal)} goles</b>. La cuenta regresiva continúa y la expectativa crece
            tanto como su cabello. Cada gol acerca a CR7 a la gloria y a Kelbys a la peluquería.
          </p>
          <div className="mt-8 flex items-center gap-5">
            <div className="pk-in relative aspect-square w-40 shrink-0 md:w-48" style={{ animationDelay: ".25s" }}>
              <div className="absolute inset-3 rounded-full bg-[#01142f]/60 backdrop-blur-md" />
              <svg viewBox="0 0 300 300" className="pk-glow relative h-full w-full -rotate-90" role="img" aria-label={`${s.count} de ${s.goal} goles`}>
                <defs>
                  <linearGradient id="pk-ring" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0" stopColor={s.done ? "#E0A526" : "#16b34a"} />
                    <stop offset="1" stopColor="#E0A526" />
                  </linearGradient>
                </defs>
                <circle cx="150" cy="150" r={r} fill="none" stroke="rgba(255,255,255,.15)" strokeWidth="18" />
                <circle cx="150" cy="150" r={r} fill="none" stroke="url(#pk-ring)" strokeWidth="18" strokeLinecap="round" strokeDasharray={`${c * pct} ${c}`} />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[10px] font-black uppercase tracking-[0.16em] text-white/90">Goles de CR7</span>
                <span className="font-display text-5xl tabular-nums md:text-6xl">{n(shown)}</span>
                <span className="text-sm font-bold text-[#E0A526]">de {n(s.goal)}</span>
              </div>
            </div>
            <p className="text-xl font-black drop-shadow md:text-2xl">
              {s.done ? (
                <span className="text-[#E0A526]">¡Promesa cumplida! ✂️</span>
              ) : (
                <>
                  Faltan <span className="text-[#E0A526]">{n(s.left)}</span> goles para que Kelbys pase por la peluquería.
                </>
              )}
            </p>
          </div>
        </div>
      </div>
      {s.hero.credit && (
        <p className="absolute bottom-2 right-3 text-[10px] text-white/55">
          {s.hero.link ? <a href={s.hero.link} target="_blank" rel="noopener" className="hover:underline">{s.hero.credit}</a> : s.hero.credit}
        </p>
      )}
    </section>
  );
}

function MatchBanner({ s }: { s: PromesaState }) {
  const m = s.match;
  if (!m.fixture || s.done) return null;
  const f = m.fixture;
  const live = m.state === "live";
  return (
    <section
      className={`relative z-10 mt-4 flex flex-wrap items-center gap-4 rounded-2xl p-4 shadow-lg md:-mt-6 ${live ? "bg-red-600 text-white" : "bg-white dark:bg-card"}`}
      aria-live="polite"
    >
      {live ? <Radio className="h-6 w-6 animate-pulse" /> : <CalendarDays className="h-6 w-6 text-primary" />}
      <div className="flex-1">
        <p className="text-xs font-black uppercase tracking-widest opacity-80">
          {live ? "Cristiano juega ahora" : m.state === "today" ? "Cristiano juega hoy" : "Próximo partido de Cristiano"}
        </p>
        <p className="text-lg font-black">
          {f.team} vs {f.opponent} <span className="font-normal opacity-80">· {f.competition}</span>
        </p>
        {!live && <p className="text-sm opacity-80">{kickoff(f.kickoff)} (tu hora)</p>}
        {live && <p className="text-sm">El contador sube solo con cada gol: deja esta página abierta.</p>}
      </div>
      {f.opponent_logo && <img src={f.opponent_logo} alt={f.opponent} className="h-12 w-12 object-contain" />}
    </section>
  );
}

function Calendar({ s }: { s: PromesaState }) {
  const list = s.fixtures.filter((f) => Date.parse(f.kickoff) > Date.now() - 150 * 60_000).slice(0, 8);
  if (s.done || !list.length) return null;
  const day = (iso: string) =>
    new Date(iso).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });
  const hour = (iso: string) => new Date(iso).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit" });
  return (
    <section>
      <h2 className="mb-1 font-display text-3xl text-[#022B63] dark:text-foreground md:text-4xl">Próximos partidos de Cristiano</h2>
      <p className="mb-5 text-muted-foreground">
        Cada partido es una oportunidad de acercar a Kelbys a la peluquería. Horario en tu hora local.
      </p>
      <ol className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">
        {list.map((f) => {
          const k = Date.parse(f.kickoff);
          const live = k <= Date.now() && Date.now() <= k + 150 * 60_000;
          return (
            <li
              key={f.fixture_id}
              className={`flex min-w-0 items-center gap-3 rounded-2xl p-4 shadow sm:gap-4 ${live ? "bg-red-600 text-white" : "bg-white dark:bg-card"}`}
            >
              <div className="w-16 shrink-0 text-center">
                <span className="block text-xs font-bold uppercase opacity-70">{day(f.kickoff)}</span>
                <span className="block text-xl font-black tabular-nums">{live ? "EN VIVO" : hour(f.kickoff)}</span>
              </div>
              {f.opponent_logo ? (
                <img src={f.opponent_logo} alt="" loading="lazy" className="h-10 w-10 shrink-0 object-contain" />
              ) : (
                <span className="h-10 w-10 shrink-0 rounded-full bg-muted" />
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-black">
                  {f.home ? `${f.team} vs ${f.opponent}` : `${f.opponent} vs ${f.team}`}
                </p>
                <p className={`truncate text-sm ${live ? "text-white/85" : "text-muted-foreground"}`}>
                  {f.competition} · {f.home ? "en casa" : "a domicilio"}
                </p>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

function Final({ s }: { s: PromesaState }) {
  const yt = s.finalVideo?.match(/(?:youtu\.be\/|v=|shorts\/|live\/)([\w-]{11})/)?.[1];
  return (
    <section className="rounded-3xl bg-[#E0A526] p-6 text-[#022B63] md:p-10">
      <Trophy className="mb-3 h-10 w-10" />
      <h2 className="font-display text-4xl md:text-5xl">Gol {n(s.goal)}. Promesa cumplida.</h2>
      <p className="mt-2 text-lg">
        Cristiano llegó a los {n(s.goal)} goles y Kelbys pasa por la peluquería. Así terminó la historia.
      </p>
      {yt ? (
        <iframe
          className="mt-6 aspect-video w-full rounded-2xl"
          src={`https://www.youtube.com/embed/${yt}`}
          title="Kelbys se corta el pelo"
          allow="autoplay; encrypted-media; picture-in-picture"
          allowFullScreen
        />
      ) : (
        <Link to="/directo/$slug" params={{ slug: "el-kelbys" }} className="mt-6 inline-block rounded-full bg-[#022B63] px-6 py-3 font-black text-white">
          Ver el corte de pelo en directo
        </Link>
      )}
    </section>
  );
}

function Hair({ s }: { s: PromesaState }) {
  const photos = s.photos;
  const [split, setSplit] = useState(50);
  const goalsAt = (day: string) => {
    const end = Date.parse(day + "T23:59:59Z");
    return s.goals.filter((g) => Date.parse(g.scored_at) <= end).at(-1)?.n ?? s.base;
  };
  const week = (day: string) =>
    Math.floor((Date.parse(day) - Date.parse(s.promiseDate)) / (7 * 86_400_000)) + 1;
  return (
    <section>
      <h2 className="mb-1 font-display text-3xl text-[#022B63] dark:text-foreground md:text-4xl">El pelo crece con los goles</h2>
      <p className="mb-5 text-muted-foreground">Una foto cada semana, siempre con el mismo encuadre y sin retoques.</p>
      {photos.length === 0 ? (
        <div className="rounded-2xl border-2 border-dashed border-border bg-white dark:bg-card p-10 text-center text-muted-foreground">
          Muy pronto, la primera foto semanal de Kelbys.
        </div>
      ) : (
        <>
          {photos.length > 1 && (
            <div className="relative mx-auto mb-6 aspect-[4/5] w-full max-w-md overflow-hidden rounded-2xl bg-black shadow-xl">
              <img src={photos.at(-1)!.image_url} alt={`Kelbys el ${dateLong(photos.at(-1)!.taken_on)}`} className="absolute inset-0 h-full w-full object-cover" />
              <div className="absolute inset-0 overflow-hidden" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }}>
                <img src={photos[0]!.image_url} alt={`Kelbys el ${dateLong(photos[0]!.taken_on)}`} className="absolute inset-0 h-full w-full object-cover" />
              </div>
              <div className="pointer-events-none absolute inset-y-0 w-1 bg-white shadow" style={{ left: `${split}%` }} />
              <span className="absolute left-3 top-3 rounded bg-black/60 px-2 py-1 text-xs font-bold text-white">
                Antes · {n(goalsAt(photos[0]!.taken_on))} goles
              </span>
              <span className="absolute right-3 top-3 rounded bg-[#098926] px-2 py-1 text-xs font-bold text-white">
                Ahora · {n(goalsAt(photos.at(-1)!.taken_on))} goles
              </span>
              <input
                type="range" min={0} max={100} value={split} onChange={(e) => setSplit(Number(e.target.value))}
                aria-label="Comparar antes y después"
                className="absolute inset-x-4 bottom-4 accent-[#098926]"
              />
            </div>
          )}
          <ol className="flex snap-x gap-3 overflow-x-auto pb-3">
            {photos.map((p) => (
              <li key={p.id} className="w-40 shrink-0 snap-start overflow-hidden rounded-xl bg-white dark:bg-card shadow">
                <img src={p.image_url} alt={`Kelbys, semana ${week(p.taken_on)}`} loading="lazy" className="aspect-[4/5] w-full object-cover" />
                <div className="p-2 text-xs">
                  <b className="block text-[#022B63] dark:text-foreground">Semana {week(p.taken_on)}</b>
                  {dateLong(p.taken_on + "T12:00:00Z")} · {n(goalsAt(p.taken_on))} goles
                  {p.caption && <span className="mt-1 block text-muted-foreground">{p.caption}</span>}
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
    </section>
  );
}

function Strip({ s }: { s: PromesaState }) {
  const from = Math.max(1, Math.min(Math.floor((s.base + 1) / 50) * 50, s.goal - 99));
  const byN = useMemo(() => new Map(s.goals.map((g) => [g.n, g])), [s.goals]);
  const [pick, setPick] = useState<PromesaGoal | null>(s.goals.at(-1) ?? null);
  const slots = Array.from({ length: s.goal - from + 1 }, (_, i) => from + i);
  return (
    <section>
      <h2 className="mb-1 font-display text-3xl text-[#022B63] dark:text-foreground md:text-4xl">Cada gol, uno a uno</h2>
      <p className="mb-5 text-muted-foreground">
        Del {n(from)} al {n(s.goal)}. Toca un gol para ver rival, fecha y competición.
      </p>
      <div className="grid grid-cols-10 gap-1.5 sm:gap-2 md:grid-cols-[repeat(20,minmax(0,1fr))]">
        {slots.map((k) => {
          const g = byN.get(k);
          const reached = k <= s.count;
          const mile = MILESTONES.includes(k);
          const last = k === s.goal;
          return (
            <button
              key={k}
              type="button"
              disabled={!g}
              onClick={() => g && setPick(g)}
              title={g ? `Gol ${k}: vs ${g.opponent ?? ""}` : `Gol ${k}`}
              className={[
                "relative flex aspect-square items-center justify-center rounded-full text-[9px] font-black transition",
                reached ? (mile ? "bg-[#E0A526] text-[#022B63]" : "bg-[#098926] text-white") : "bg-muted text-muted-foreground",
                g ? "hover:scale-110 focus:outline-none focus:ring-2 focus:ring-[#022B63]" : "",
                pick?.n === k ? "ring-2 ring-[#022B63] ring-offset-1" : "",
                mile && !reached ? "border-2 border-[#E0A526]" : "",
              ].join(" ")}
            >
              {last ? <Scissors className="h-3 w-3" /> : mile || k % 10 === 0 ? k : ""}
            </button>
          );
        })}
      </div>
      {pick && (
        <div className="mt-5 flex items-center gap-4 rounded-2xl bg-white dark:bg-card p-4 shadow">
          <span className="font-display text-5xl text-primary">{pick.n}</span>
          <div className="flex-1">
            <p className="font-black text-[#022B63] dark:text-foreground">
              {pick.team} vs {pick.opponent ?? "rival por confirmar"}
              {pick.minute != null && <span className="font-normal"> · minuto {pick.minute}</span>}
              {pick.penalty && <span className="font-normal"> (penalti)</span>}
            </p>
            <p className="text-sm text-muted-foreground">
              {dateLong(pick.scored_at)}
              {pick.competition && ` · ${pick.competition}`}
            </p>
          </div>
          {pick.opponent_logo && <img src={pick.opponent_logo} alt="" className="h-10 w-10 object-contain" />}
        </div>
      )}
    </section>
  );
}

const panel = "min-w-0 rounded-xl border border-analytics-line bg-analytics-panel-strong p-4";
const label = "text-[11px] font-bold uppercase tracking-[0.18em] text-analytics-muted";

/** Barra horizontal con valor, al estilo de Analytics. */
function Bar({ name, value, max, logo, sub, gold }: { name: string; value: number; max: number; logo?: string; sub?: string | null; gold?: boolean }) {
  return (
    <li className="flex min-w-0 items-center gap-3">
      {logo && <img src={logo} alt="" loading="lazy" className="size-8 shrink-0 rounded-md bg-white object-contain p-0.5" />}
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2 text-sm">
          <span className="truncate font-bold">{name}</span>
          <strong className="font-display text-2xl font-normal leading-none tabular-nums">{n(value)}</strong>
        </div>
        <div className="mt-1 h-2 overflow-hidden rounded-full bg-white/10">
          <div className={`h-full rounded-full ${gold ? "bg-analytics-gold" : "bg-analytics-signal"}`} style={{ width: `${max ? (value / max) * 100 : 0}%` }} />
        </div>
        {sub && <span className="mt-0.5 block text-[11px] text-analytics-muted">{sub}</span>}
      </div>
    </li>
  );
}

function Cifras({ s }: { s: PromesaState }) {
  const c = useMemo(() => cr7Stats(s.goals), [s.goals]);
  const maxCareer = Math.max(...c.career.map((x) => x.goals));
  const maxMonth = Math.max(1, ...c.byMonth.map((x) => x.goals));
  const maxMinute = Math.max(1, ...c.allTime.byMinute.map((x) => x.goals));
  const maxComp = Math.max(1, ...c.allTime.byCompetition.map(([, v]) => v));
  const maxYear = Math.max(1, ...c.allTime.byYear.map(([, v]) => v));
  return (
    <section className="analytics-console min-w-0 rounded-2xl border border-analytics-line p-4 text-analytics-ink sm:p-6" aria-labelledby="cifras-title">
      <p className="text-xs font-bold uppercase tracking-[0.2em] text-analytics-gold">Analytics DelDeporte</p>
      <h2 id="cifras-title" className="font-display text-3xl font-normal tracking-wide sm:text-4xl">Cristiano en cifras</h2>
      <p className="mt-1 text-sm text-analytics-muted">Sus goles oficiales de toda la carrera, más el detalle de {c.seasonYear}.</p>

      <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ["Goles de carrera", c.total, true],
          ["Con clubes", c.clubs, false],
          ["Con Portugal", c.portugal, false],
          [`Goles en ${c.seasonYear}`, c.season, false],
        ].map(([k, v, gold]) => (
          <div key={String(k)} className={panel}>
            <span className={label}>{k}</span>
            <strong className={`mt-1 block font-display text-5xl font-normal leading-none tabular-nums ${gold ? "text-analytics-gold" : ""}`}>{n(Number(v))}</strong>
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-4 lg:grid-cols-2">
        <div className={panel}>
          <h3 className="mb-3 font-display text-2xl font-normal tracking-wide">Goles por equipo y selección</h3>
          <ul className="grid gap-3">
            {c.career.map((x) => (
              <Bar key={x.team} name={x.team} value={x.goals} max={maxCareer} logo={x.logo} gold={x.team === "Portugal"} sub={[x.years, x.note].filter(Boolean).join(" · ")} />
            ))}
          </ul>
          <p className="mt-3 text-[11px] text-analytics-muted">Desglose a 31 de diciembre de 2026 según ESPN, Wikipedia y olympics.com; desde ahí suma cada gol nuevo. Las fuentes difieren en un gol con Real Madrid y Al-Nassr.</p>
        </div>

        <div className={panel}>
          <h3 className="mb-3 font-display text-2xl font-normal tracking-wide">Su {c.seasonYear} en detalle</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              ["Partidos con gol", c.matches],
              ["De penalti", c.penalties],
              ["Dobletes", c.braces],
              ["Hat-tricks", c.hatTricks],
            ].map(([k, v]) => (
              <div key={String(k)} className="rounded-lg bg-white/5 p-2 text-center">
                <strong className="block font-display text-3xl font-normal tabular-nums">{v}</strong>
                <span className="text-[11px] text-analytics-muted">{k}</span>
              </div>
            ))}
          </div>
          <h4 className={label + " mt-5"}>Goles por mes</h4>
          <div className="mt-2 flex h-28 items-end gap-1" role="img" aria-label="Goles por mes">
            {c.byMonth.map((m) => (
              <div key={m.month} className="flex flex-1 flex-col items-center gap-1">
                <span className="text-[10px] tabular-nums text-analytics-muted">{m.goals || ""}</span>
                <div className="w-full rounded-t bg-analytics-signal" style={{ height: `${(m.goals / maxMonth) * 80}px`, minHeight: m.goals ? 4 : 1, opacity: m.goals ? 1 : 0.25 }} />
                <span className="text-[10px] uppercase text-analytics-muted">{m.month}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={panel}>
          <h3 className="font-display text-2xl font-normal tracking-wide">¿En qué minuto marca?</h3>
          <p className="mb-3 text-xs text-analytics-muted">Toda su carrera</p>
          <ul className="grid gap-2">
            {c.allTime.byMinute.map((b) => (
              <Bar key={b.label} name={b.label} value={b.goals} max={maxMinute} gold={b.goals === maxMinute} />
            ))}
          </ul>
          <p className="mt-3 text-[11px] text-analytics-muted">Tramos según theroadto1000goals.com (986 goles con minuto registrado), más los goles nuevos.</p>
          <h4 className={label + " mt-6"}>Goles por año</h4>
          <div className="mt-2 flex h-40 items-end gap-[2px]" role="img" aria-label="Goles por año de toda su carrera">
            {c.allTime.byYear.map(([y, v]) => (
              <div key={y} className="group relative flex flex-1 flex-col items-center justify-end" title={`${y}: ${v} goles`}>
                <span className="mb-0.5 text-[9px] tabular-nums text-analytics-muted opacity-0 group-hover:opacity-100">{v}</span>
                <div className={`w-full rounded-t ${v === maxYear ? "bg-analytics-gold" : "bg-analytics-signal"}`} style={{ height: `${(v / maxYear) * 120}px` }} />
              </div>
            ))}
          </div>
          <div className="mt-1 flex justify-between text-[10px] text-analytics-muted">
            <span>{c.allTime.byYear[0]?.[0]}</span>
            <span>Récord: {maxYear} goles en {c.allTime.byYear.find(([, v]) => v === maxYear)?.[0]}</span>
            <span>{c.allTime.byYear.at(-1)?.[0]}</span>
          </div>
        </div>

        <div className={panel}>
          <h3 className="font-display text-2xl font-normal tracking-wide">Por competición y rivales</h3>
          <p className="mb-3 text-xs text-analytics-muted">Toda su carrera</p>
          <ul className="grid gap-2">
            {c.allTime.byCompetition.map(([k, v]) => <Bar key={k} name={k} value={v} max={maxComp} />)}
          </ul>
          <h4 className={label + " mt-5"}>Sus víctimas favoritas</h4>
          <ol className="mt-2 grid gap-1 text-sm">
            {c.allTime.victims.slice(0, 10).map(([k, v], i) => (
              <li key={k} className="flex justify-between border-b border-analytics-line py-1">
                <span><span className="mr-2 text-analytics-muted">{i + 1}.</span>{k}</span>
                <strong className="tabular-nums">{v} goles</strong>
              </li>
            ))}
          </ol>
          <p className="mt-3 text-[11px] text-analytics-muted">Competiciones y rivales según Wikipedia, más los goles nuevos.</p>
        </div>
      </div>
    </section>
  );
}

function voterId() {
  let id = localStorage.getItem("dd-promesa-voter");
  if (!id) {
    id = "v-" + crypto.randomUUID();
    localStorage.setItem("dd-promesa-voter", id);
  }
  return id;
}

function Forecast({ s }: { s: PromesaState }) {
  const [votes, setVotes] = useState({ votes: s.votes, totalVotes: s.totalVotes });
  const [mine, setMine] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  useEffect(() => setMine(localStorage.getItem("dd-promesa-pick")), []);
  useEffect(() => setVotes({ votes: s.votes, totalVotes: s.totalVotes }), [s.votes, s.totalVotes]);
  if (s.done) return null;
  const max = Math.max(1, ...votes.votes.map((v) => v.count));
  const vote = async (pick: string) => {
    setBusy(true);
    setErr(null);
    try {
      const r = await votePromesa({ data: { voter: voterId(), pick } });
      setVotes(r);
      setMine(pick);
      localStorage.setItem("dd-promesa-pick", pick);
    } catch (e) {
      setErr((e as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const when = (iso: string) =>
    new Date(iso).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" });
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[.8fr_1.2fr]">
      <div className="relative min-w-0 self-start overflow-hidden rounded-2xl bg-gradient-to-br from-[#011a3d] via-[#022B63] to-[#03408f] p-5 text-white shadow-lg ring-1 ring-[#E0A526]/30 md:sticky md:top-24">
        <div aria-hidden className="pointer-events-none absolute -right-10 -top-10 size-40 rounded-full bg-[#E0A526]/20 blur-3xl" />
        <p className="text-[11px] font-black uppercase tracking-[0.2em] text-[#E0A526]">Pronóstico DelDeporte</p>
        <h2 className="font-display text-3xl leading-none">¿Cuándo llegará?</h2>
        {s.estimate ? (() => {
          const days = Math.max(0, Math.ceil((Date.parse(s.estimate.date + "T12:00:00Z") - Date.now()) / 86_400_000));
          const next = s.fixtures.find((f) => Date.parse(f.kickoff) > Date.now());
          return (
            <>
              <p className="mt-3 text-sm text-white/75">El gol {n(s.goal)} llegaría hacia el</p>
              <p className="font-display text-4xl leading-none text-[#E0A526] drop-shadow lg:text-[2.6rem]">{dateLong(s.estimate.date + "T12:00:00Z")}</p>
              <div className="mt-4 grid grid-cols-3 gap-2 text-center">
                {[
                  [n(days), days === 1 ? "día" : "días"],
                  [String(s.left), s.left === 1 ? "gol falta" : "goles faltan"],
                  [String(s.estimate.perWeek).replace(".", ","), "goles/semana"],
                ].map(([v, k]) => (
                  <div key={k} className="rounded-xl bg-white/10 px-2 py-2 backdrop-blur">
                    <strong className="block font-display text-3xl leading-none tabular-nums">{v}</strong>
                    <span className="text-[10px] uppercase tracking-wider text-white/70">{k}</span>
                  </div>
                ))}
              </div>
              <div className="relative mt-5 h-1.5 rounded-full bg-white/15">
                <div className="h-full rounded-full bg-gradient-to-r from-[#16b34a] to-[#E0A526]" style={{ width: `${Math.min(100, (s.count / s.goal) * 100)}%` }} />
                <span className="absolute -top-2 right-0 text-sm" aria-hidden>✂️</span>
              </div>
              <div className="mt-1 flex justify-between text-[11px] uppercase tracking-wider text-white/80">
                <span>Hoy · {n(s.count)}</span>
                <span>{n(s.goal)}</span>
              </div>
              {next && (
                <p className="mt-4 rounded-xl border border-white/15 px-3 py-2 text-xs text-white/85">
                  <span className="font-bold text-[#E0A526]">Próxima oportunidad:</span> {next.home ? "vs" : "en"} {next.opponent} ·{" "}
                  {new Date(next.kickoff).toLocaleDateString("es-ES", { weekday: "short", day: "numeric", month: "short" })}
                </p>
              )}
              <p className="mt-3 text-xs text-white/75">Al ritmo de sus goles desde la promesa; se recalcula con cada partido.</p>
            </>
          );
        })() : (
          <p className="mt-3 text-white/80">Hacen falta al menos tres goles desde la promesa para calcular su ritmo.</p>
        )}
      </div>
      <div className="min-w-0 rounded-2xl bg-white dark:bg-card p-4 shadow sm:p-6">
        <h2 className="font-display text-3xl text-[#022B63] dark:text-foreground">Haz tu apuesta</h2>
        <p className="mb-4 text-sm text-muted-foreground">
          ¿En qué partido marca Cristiano el gol {n(s.goal)}? {n(votes.totalVotes)} apuestas. Puedes cambiarla hasta que empiece el partido.
        </p>
        <ul className="grid grid-cols-[minmax(0,1fr)] gap-1.5">
          {votes.votes.map((v) => (
            <li key={v.pick}>
              <button
                type="button" disabled={busy} onClick={() => vote(v.pick)}
                className={`relative w-full overflow-hidden rounded-lg border px-3 py-2 text-left text-sm ${mine === v.pick ? "border-[#098926] ring-1 ring-[#098926]" : "border-border hover:border-muted-foreground"}`}
              >
                <span className="absolute inset-y-0 left-0 bg-[#098926]/15" style={{ width: `${(v.count / max) * 100}%` }} />
                <span className="relative flex min-w-0 items-center gap-2 sm:gap-3">
                  {v.fixture ? (
                    <>
                      <span className="w-16 shrink-0 text-[11px] font-bold uppercase leading-tight text-muted-foreground sm:w-20 sm:text-xs">{when(v.fixture.kickoff)}</span>
                      {v.fixture.opponent_logo && <img src={v.fixture.opponent_logo} alt="" className="size-6 object-contain" />}
                      <span className="min-w-0 flex-1 truncate font-bold">
                        {v.fixture.home ? "vs" : "en"} {v.fixture.opponent}
                        <span className="ml-1 font-normal text-muted-foreground">· {v.fixture.competition}</span>
                      </span>
                    </>
                  ) : (
                    <span className="flex-1 font-bold">Más adelante</span>
                  )}
                  {mine === v.pick && <span className="text-xs font-black text-primary">TU APUESTA</span>}
                  <span className="w-8 text-right tabular-nums text-muted-foreground">{v.count}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
        {err && <p className="mt-2 text-sm text-red-600">{err}</p>}
      </div>
    </section>
  );
}

function Video({ v }: { v: PromesaState["highlights"][number] }) {
  const [play, setPlay] = useState(false);
  const watch = `https://www.youtube.com/watch?v=${v.id}`;
  return (
    <figure className="min-w-0">
      <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-black shadow-xl">
        {play ? (
          <iframe
            className="absolute inset-0 h-full w-full"
            src={`https://www.youtube-nocookie.com/embed/${v.id}?autoplay=1&rel=0`}
            title={v.title ?? "Goles de Cristiano Ronaldo"}
            allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
          />
        ) : (
          <button type="button" onClick={() => setPlay(true)} className="group absolute inset-0 h-full w-full" aria-label={`Ver ${v.title ?? "el video"}`}>
            <img src={`https://i.ytimg.com/vi/${v.id}/hqdefault.jpg`} alt="" loading="lazy" className="h-full w-full object-cover opacity-80 transition group-hover:scale-105 group-hover:opacity-100" />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="flex size-16 items-center justify-center rounded-full bg-red-600 text-white shadow-2xl transition group-hover:scale-110 md:size-20">
                <svg viewBox="0 0 24 24" className="ml-1 size-8 fill-current md:size-9" aria-hidden><path d="M8 5v14l11-7z" /></svg>
              </span>
            </span>
          </button>
        )}
      </div>
      <figcaption className="mt-2 text-sm text-muted-foreground">
        {v.title && <span className="block font-bold text-foreground">{v.title}</span>}
        Video: {v.author ? (
          <a href={v.authorUrl ?? watch} target="_blank" rel="noopener noreferrer" className="font-semibold underline">{v.author}</a>
        ) : (
          <a href={watch} target="_blank" rel="noopener noreferrer" className="underline">ver en YouTube</a>
        )}
        {" "}· Todos los derechos pertenecen a su propietario.
      </figcaption>
    </figure>
  );
}

function Highlights({ s }: { s: PromesaState }) {
  if (!s.highlights?.length) return null;
  return (
    <section>
      <h2 className="mb-1 font-display text-3xl text-[#022B63] dark:text-foreground md:text-4xl">Sus mejores goles</h2>
      <p className="mb-5 text-muted-foreground">Para entender por qué Kelbys apostó su pelo a los {n(s.goal)} goles de Cristiano.</p>
      <div className={`grid gap-6 ${s.highlights.length > 1 ? "md:grid-cols-2" : ""}`}>
        {s.highlights.map((v) => <Video key={v.id} v={v} />)}
      </div>
    </section>
  );
}

function ShareBox() {
  const share = async () => {
    const data = { title: "La promesa de Kelbys", text: "Kelbys no se corta el pelo hasta el gol 1.000 de Cristiano", url: URL_ };
    if (navigator.share) await navigator.share(data).catch(() => {});
    else await navigator.clipboard.writeText(URL_);
  };
  return (
    <section className="flex flex-col items-center gap-3 rounded-2xl bg-white dark:bg-card p-6 text-center shadow md:flex-row md:justify-between md:text-left">
      <div>
        <h2 className="font-display text-2xl text-[#022B63] dark:text-foreground">Compártelo</h2>
        <p className="text-sm text-muted-foreground">La tarjeta para historias se actualiza con el contador de hoy.</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <button type="button" onClick={share} className="inline-flex items-center gap-2 rounded-full bg-[#098926] px-5 py-2.5 font-bold text-white">
          <Share2 className="h-4 w-4" /> Compartir
        </button>
        <a href={card("story")} target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-full border border-[#022B63] px-5 py-2.5 font-bold text-[#022B63] dark:border-foreground dark:text-foreground">
          <Download className="h-4 w-4" /> Tarjeta para historias
        </a>
      </div>
    </section>
  );
}
