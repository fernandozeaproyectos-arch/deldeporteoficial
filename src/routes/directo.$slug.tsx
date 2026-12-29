import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { MessageCircle, Radio, ArrowUpRight } from "lucide-react";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { publicDirecto } from "@/lib/restream.functions";
import { LiveChatTray } from "@/components/LiveChatTray";
import { openChat } from "@/lib/site-chrome";
import { lp } from "@/lib/i18n/paths";

export const Route = createFileRoute("/directo/$slug")({
  loader: ({ params }) => publicDirecto({ data: { slug: params.slug } }),
  head: ({ loaderData }) => ({
    meta: [
      {
        title: loaderData?.live
          ? `🔴 EN VIVO: ${loaderData.name} · DelDeporte`
          : `${loaderData?.name ?? "Directo"} · DelDeporte`,
      },
    ],
  }),
  component: DirectoPage,
});

function DirectoPage() {
  const initial = Route.useLoaderData();
  const { slug } = Route.useParams();
  // Se revisa cada 30 segundos: aparece al empezar y se quita al terminar.
  const { data } = useQuery({
    queryKey: ["directo", slug],
    queryFn: () => publicDirecto({ data: { slug } }),
    initialData: initial,
    refetchInterval: 30_000,
  });
  const [host, setHost] = useState("");
  useEffect(() => setHost(window.location.hostname), []);
  if (!data) {
    return (
      <>
        <SiteHeader />
        <main className="mx-auto max-w-3xl px-4 py-16 text-center">Este directo no existe.</main>
        <SiteFooter />
      </>
    );
  }
  const live = data.live;
  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-[1400px] px-4 py-6">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          {live ? (
            <span className="inline-flex items-center gap-2 rounded-full bg-red-600 px-3 py-1 text-xs font-black tracking-widest text-white">
              <Radio className="h-4 w-4 animate-pulse" /> EN VIVO
            </span>
          ) : (
            <span className="rounded-full bg-secondary px-3 py-1 text-xs font-bold">
              Sin directo ahora
            </span>
          )}
          <a className="font-bold" href={lp(`/corresponsales/${data.slug}`)}>
            {data.name}
          </a>
        </div>
        <h1 className="mb-5 font-display text-3xl leading-tight md:text-4xl">
          {live
            ? live.title || `${data.name} en directo`
            : `${data.name} no está en directo en este momento`}
        </h1>

        {live ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
            <div className="space-y-3">
              {live.youtubeId ? (
                <iframe
                  className="aspect-video w-full rounded-xl border-0 bg-black"
                  title={live.title || data.name}
                  src={`https://www.youtube-nocookie.com/embed/${live.youtubeId}?autoplay=1&mute=1&playsinline=1`}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              ) : (
                <div className="grid aspect-video place-items-center rounded-xl bg-slate-950 p-6 text-center text-white">
                  <p>
                    El vídeo aparecerá aquí en cuanto YouTube publique la emisión.
                    {live.tiktokUrl ? " Mientras tanto puedes verlo en TikTok." : ""}
                  </p>
                </div>
              )}
              <div className="flex flex-wrap gap-2 text-sm">
                {live.youtubeUrl && (
                  <a
                    className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2.5 font-bold text-white"
                    href={live.youtubeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <MessageCircle className="h-4 w-4" /> Comentar en YouTube
                  </a>
                )}
                {(live.tiktokUrl || data.tiktokProfile) && (
                  <a
                    className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 font-bold text-white"
                    href={live.tiktokUrl ?? `${data.tiktokProfile.replace(/\/$/, "")}/live`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Ver y comentar en TikTok <ArrowUpRight className="h-4 w-4" />
                  </a>
                )}
                {data.instagramProfile && (
                  <a
                    className="inline-flex items-center gap-2 rounded-lg bg-gradient-to-r from-fuchsia-600 to-orange-500 px-4 py-2.5 font-bold text-white"
                    href={data.instagramProfile}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Ver y comentar en Instagram <ArrowUpRight className="h-4 w-4" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={openChat}
                  className="rounded-lg bg-secondary px-4 py-2.5 font-bold"
                >
                  Chat de DelDeporte
                </button>
              </div>
            </div>
            <aside className="space-y-3">
              {/* Comentarios de las redes juntos (Restream); se leen aquí y se escribe en cada red. */}
              <LiveChatTray chats={live.webchats ?? []} youtubeId={live.youtubeId} host={host} />
              <p className="text-xs text-muted-foreground">
                Los comentarios de YouTube, Instagram y TikTok le llegan a {data.name} mientras emite.
              </p>
            </aside>
          </div>
        ) : (
          <div className="rounded-xl border bg-secondary/40 p-6">
            <p className="mb-4">
              Cuando empiece su próximo directo lo verás aquí, con los comentarios en vivo. Esta
              página se actualiza sola.
            </p>
            <div className="flex flex-wrap gap-2 text-sm">
              {data.youtubeProfile && (
                <a
                  className="underline"
                  href={data.youtubeProfile}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Su canal de YouTube
                </a>
              )}
              {data.tiktokProfile && (
                <a
                  className="underline"
                  href={data.tiktokProfile}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Su TikTok
                </a>
              )}
            </div>
          </div>
        )}
      </main>
      <SiteFooter />
    </>
  );
}
