import { useState } from "react";

export type TrayChat = { label: string; url: string };

/**
 * Bandeja de chat en vivo junto al directo. Cada cuenta de Restream trae juntos los
 * comentarios de sus redes (p. ej. una YouTube y otra Instagram + TikTok); «Todo»
 * las muestra a la vez. Si no hay chat de Restream, usa el chat de YouTube.
 */
export function LiveChatTray({
  chats,
  youtubeId,
  host,
  height = 560,
}: {
  chats: TrayChat[];
  youtubeId?: string | null;
  host?: string;
  height?: number;
}) {
  const list: TrayChat[] = chats.length
    ? chats
    : youtubeId && host
      ? [
          {
            label: "YouTube",
            url: `https://www.youtube.com/live_chat?v=${youtubeId}&embed_domain=${host}`,
          },
        ]
      : [];
  const [tab, setTab] = useState<number | "all">(list.length > 1 ? "all" : 0);
  if (!list.length)
    return (
      <div
        className="flex flex-col overflow-hidden rounded-xl border bg-white"
        style={{ height: Math.min(height, 640) }}
      >
        <div className="flex items-center gap-1 border-b bg-slate-950 px-2 py-1.5 text-xs font-bold text-white">
          <span className="h-2 w-2 rounded-full bg-slate-500" /> Chat en vivo
        </div>
        <div className="grid flex-1 place-items-center p-6 text-center text-sm text-muted-foreground">
          Los comentarios de YouTube, Instagram y TikTok aparecerán aquí cuando empiece el directo.
        </div>
      </div>
    );
  const shown = tab === "all" ? list : [list[tab] ?? list[0]];
  return (
    <div className="flex w-full flex-col overflow-hidden rounded-xl border bg-white" style={{ height: `min(${height}px, 75dvh)` }}>
      <div className="flex items-center gap-1 border-b bg-slate-950 px-2 py-1.5 text-xs text-white">
        <span className="mr-1 inline-flex items-center gap-1 font-bold">
          <span className="h-2 w-2 animate-pulse rounded-full bg-red-500" /> Chat en vivo
        </span>
        {list.length > 1 && (
          <button
            type="button"
            onClick={() => setTab("all")}
            className={"rounded px-2 py-0.5 " + (tab === "all" ? "bg-white text-slate-950" : "")}
          >
            Todo
          </button>
        )}
        {list.length > 1 &&
          list.map((c, i) => (
            <button
              key={c.url}
              type="button"
              onClick={() => setTab(i)}
              className={
                "truncate rounded px-2 py-0.5 " + (tab === i ? "bg-white text-slate-950" : "")
              }
            >
              {c.label}
            </button>
          ))}
      </div>
      <div className="flex min-h-0 flex-1 flex-col divide-y">
        {shown.map((c) => (
          // Contenedor con el iframe en posición absoluta: así llena la bandeja también
          // en iPhone/Safari, donde un iframe dentro de flex se queda pequeño.
          <div key={c.url} className="relative min-h-0 w-full flex-1">
            <iframe
              className="absolute inset-0 block h-full w-full border-0"
              title={`Chat en vivo · ${c.label}`}
              src={c.url}
            />
          </div>
        ))}
      </div>
    </div>
  );
}
