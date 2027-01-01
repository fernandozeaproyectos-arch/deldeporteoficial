import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Instagram, MapPin, Play, Clapperboard } from "lucide-react";
import { useRef, useState } from "react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { publicClips } from "@/lib/clips.functions";
import { clipText, type Clip } from "@/lib/clips";
import { tr } from "@/lib/i18n/core";

export const Route = createFileRoute("/exclusivas")({
  loader: () => publicClips(),
  head: () => ({
    meta: [
      { title: tr("Exclusivas") + " · DelDeporte" },
      {
        name: "description",
        content: tr("Videos exclusivos de nuestros corresponsales: las estrellas del Real Madrid a pie de Valdebebas, publicados al momento."),
      },
    ],
  }),
  component: Exclusivas,
});

const when = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

function ClipVideo({ clip, big = false }: { clip: Clip; big?: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const src = `/api/public/clip/${clip.id}` + (clip.thumb ? "" : "#t=0.5");
  return (
    <div className={`relative overflow-hidden bg-black ${big ? "aspect-video lg:rounded-l-3xl" : "aspect-video"}`}>
      <video
        ref={ref}
        src={src}
        poster={clip.thumb ?? undefined}
        preload="metadata"
        playsInline
        controls={playing}
        onPlay={() => setPlaying(true)}
        className="absolute inset-0 h-full w-full object-contain"
        aria-label={clip.title}
      />
      {!playing && (
        <button
          type="button"
          onClick={() => { setPlaying(true); ref.current?.play().catch(() => {}); }}
          className="group absolute inset-0 flex items-center justify-center bg-gradient-to-t from-black/60 via-black/10 to-transparent"
          aria-label={tr("Reproducir: {0}", [clip.title])}
        >
          <span className={`flex items-center justify-center rounded-full bg-primary text-primary-foreground shadow-xl transition-transform group-hover:scale-110 ${big ? "size-20" : "size-14"}`}>
            <Play className={big ? "size-9 translate-x-0.5" : "size-6 translate-x-0.5"} fill="currentColor" aria-hidden="true" />
          </span>
          <span className="absolute left-3 top-3 rounded-full bg-black/70 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-widest text-white">
            {tr("Exclusiva")}
          </span>
        </button>
      )}
    </div>
  );
}

function Meta({ clip }: { clip: Clip }) {
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
      <time dateTime={clip.publishedAt}>{when(clip.publishedAt)}</time>
      {clip.bureau && (
        <Link to="/corresponsales/$slug" params={{ slug: clip.bureau.slug }} className="inline-flex items-center gap-1 font-semibold hover:text-primary">
          <MapPin className="size-3.5" aria-hidden="true" />
          {clip.bureau.name}
        </Link>
      )}
      {clip.permalink && (
        <a href={clip.permalink} target="_blank" rel="noreferrer noopener" className="inline-flex items-center gap-1 font-semibold hover:text-primary">
          <Instagram className="size-3.5" aria-hidden="true" />
          {tr("Ver en Instagram")}
        </a>
      )}
    </div>
  );
}

function Exclusivas() {
  const initial = Route.useLoaderData();
  const { data = [] } = useQuery({ queryKey: ["clips"], queryFn: () => publicClips(), initialData: initial, refetchInterval: 120_000 });
  const [first, ...rest] = data;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-7xl px-4 py-8">
        <header className="relative isolate mb-8 overflow-hidden rounded-3xl border border-white/10 bg-[#0E1217] px-6 py-10 text-white sm:px-10">
          <div aria-hidden className="absolute -right-24 -top-24 -z-10 size-80 rounded-full bg-primary/25 blur-[90px]" />
          <Clapperboard aria-hidden className="absolute -bottom-6 right-4 -z-10 size-48 text-white/[0.06]" />
          <p className="text-xs font-extrabold uppercase tracking-[0.3em] text-primary">{tr("A pie de calle")}</p>
          <h1 className="mt-2 font-display text-5xl uppercase leading-none sm:text-7xl">{tr("Exclusivas")}</h1>
          <p className="mt-3 max-w-2xl text-sm text-white/75 sm:text-base">
            {tr("Lo que graban nuestros corresponsales, al momento: las estrellas saliendo de Valdebebas y todo lo que pasa alrededor del club.")}
          </p>
        </header>

        {!first ? (
          <p className="rounded-2xl border p-8 text-center text-muted-foreground">{tr("Muy pronto, los primeros videos exclusivos.")}</p>
        ) : (
          <>
            <article className="mb-10 grid overflow-hidden rounded-3xl border bg-card lg:grid-cols-[1.6fr_1fr]">
              <ClipVideo clip={first} big />
              <div className="flex flex-col justify-center gap-3 p-6">
                <span className="w-fit rounded-full bg-primary px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-primary-foreground">{tr("Lo último")}</span>
                <h2 className="font-display text-3xl uppercase leading-tight sm:text-4xl">{first.title}</h2>
                <p className="line-clamp-6 whitespace-pre-line text-sm text-muted-foreground">{clipText(first.caption)}</p>
                <Meta clip={first} />
              </div>
            </article>
            {rest.length > 0 && (
              <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {rest.map((c) => (
                  <li key={c.id} className="flex flex-col overflow-hidden rounded-2xl border bg-card">
                    <ClipVideo clip={c} />
                    <div className="flex flex-1 flex-col gap-2 p-4">
                      <h2 className="line-clamp-2 text-base font-bold leading-snug">{c.title}</h2>
                      <p className="line-clamp-3 whitespace-pre-line text-sm text-muted-foreground">{clipText(c.caption)}</p>
                      <div className="mt-auto pt-1"><Meta clip={c} /></div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
