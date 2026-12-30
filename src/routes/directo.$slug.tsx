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
import { pageLinks } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";

export const Route = createFileRoute("/directo/$slug")({
  loader: ({ params }) => publicDirecto({ data: { slug: params.slug } }),
  head: ({ loaderData, params }) => ({
    meta: [
      {
        title: loaderData?.live
          ? `🔴 EN VIVO: ${loaderData.name} · DelDeporte`
          : `${loaderData?.name ?? "Directo"} · DelDeporte`,
      },
      ...(loaderData?.name
        ? [{ name: "description", content: tr("Directos de {name}, corresponsal de DelDeporte: míralo en vivo y comenta en el chat.").replace("{name}", loaderData.name) }]
        : []),
    ],
    links: pageLinks("https://deldeporte.com/directo/" + params.slug),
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
              {live.youtubeEmbed ? (
                <iframe
                  className="mx-auto block aspect-[9/16] max-h-[80vh] w-full max-w-[min(100%,calc(80vh*9/16))] rounded-xl border-0 bg-black"
                  title={live.title || data.name}
                  src={live.youtubeEmbed}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                />
              ) : (
                <div className="relative grid aspect-video place-items-center overflow-hidden rounded-xl bg-gradient-to-br from-slate-950 via-red-950 to-slate-950 p-6 text-center text-white">
                  {data.portrait && (
                    <img src={data.portrait} alt="" className="absolute inset-0 h-full w-full object-cover opacity-25 blur-sm" />
                  )}
                  <div className="relative flex flex-col items-center gap-4">
                    {data.portrait && (
                      <img src={data.portrait} alt="" className="h-24 w-24 rounded-full border-4 border-red-600 object-cover md:h-28 md:w-28" />
                    )}
                    <span className="inline-flex items-center gap-2 rounded-full bg-red-600 px-4 py-1.5 text-sm font-black tracking-widest">
                      <Radio className="h-4 w-4 animate-pulse" /> EN VIVO AHORA
                    </span>
                    <p className="max-w-md text-lg font-bold md:text-xl">{data.name} está emitiendo. Míralo y coméntale en directo:</p>
                    <div className="flex flex-col gap-3 sm:flex-row">
                      {(live.tiktokUrl || data.tiktokProfile) && (
                        <a
                          className="inline-flex items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-base font-black text-slate-950 hover:bg-slate-100"
                          href={live.tiktokUrl ?? `${data.tiktokProfile.replace(/\/$/, "")}/live`}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Ver en TikTok <ArrowUpRight className="h-5 w-5" />
                        </a>
                      )}
                      {data.instagramProfile && (
                        <a
                          className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-fuchsia-600 to-orange-500 px-6 py-3.5 text-base font-black text-white"
                          href={data.instagramProfile}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Ver en Instagram <ArrowUpRight className="h-5 w-5" />
                        </a>
                      )}
                    </div>
                  </div>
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
