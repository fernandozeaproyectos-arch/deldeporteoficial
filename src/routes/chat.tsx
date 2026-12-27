import { pageLinks } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
import { createFileRoute } from "@tanstack/react-router";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { LiveChat } from "@/components/LiveChat";

export const Route = createFileRoute("/chat")({
  head: () => ({
    meta: [
      { title: tr("Chat en vivo — DelDeporte.com") },
      {
        name: "description",
        content:
          tr("Únete al chat en vivo de DelDeporte.com y debate en tiempo real con miles de aficionados sobre fútbol, F1, NBA, NFL, tenis y más."),
      },
      { property: "og:title", content: tr("Chat en vivo — DelDeporte.com") },
      {
        property: "og:description",
        content: tr("Debate en directo con la comunidad deportiva de DelDeporte.com."),
      },
    ],
    links: pageLinks("https://deldeporteoficial.lovable.app/chat"),
  }),
  component: ChatPage,
});

function ChatPage() {
  return (
    <div className="min-h-screen flex flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-6">
        <header className="border-b-2 border-primary pb-4">
          <div className="text-xs font-bold uppercase tracking-[0.3em] text-primary">{tr("Comunidad")}</div>
          <h1 className="mt-1 font-display text-4xl md:text-5xl">{tr("Chat en vivo")}</h1>
          <p className="mt-2 text-muted-foreground">{tr("Conversa en tiempo real con la afición. Comenta partidos, resultados y la última hora del deporte.")}</p>
        </header>
        <div className="mt-6 h-[70vh] min-h-[520px]">
          <LiveChat className="h-full" />
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
