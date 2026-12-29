// Vista previa local de «Mi directo» (sin servidor ni datos reales).
import { createRoot } from "react-dom/client";
import "../src/styles.css";
import { WebStudio } from "../src/components/WebStudio";
import { LiveChatTray } from "../src/components/LiveChatTray";

function Demo() {
  return (
    <main className="mx-auto max-w-5xl space-y-5 p-4 md:p-6">
      <h1 className="font-display text-3xl">Mi directo</h1>
      <section className="grid items-start gap-4 md:grid-cols-[360px_minmax(0,1fr)]">
        <WebStudio getUrl={async () => null} onLive={() => {}} />
        <LiveChatTray chats={[]} youtubeId={null} height={640} />
      </section>
      <details className="rounded-xl border p-4 text-sm">
        <summary className="cursor-pointer font-semibold">Configuración</summary>
      </details>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Demo />);
