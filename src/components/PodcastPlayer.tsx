import { tr } from "@/lib/i18n/core";
import { Mic } from "lucide-react";

function fmt(sec?: number | null) {
  if (!sec) return null;
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function PodcastPlayer({ url, duration, title }: { url: string; duration?: number | null; title?: string }) {
  return (
    <div className="my-8 rounded-lg border border-border bg-secondary/50 p-5">
      <div className="flex items-center gap-3 mb-3">
        <div className="rounded-full bg-fuchsia-600 p-2 text-white"><Mic className="h-5 w-5" /></div>
        <div>
          <div className="text-xs font-bold uppercase tracking-widest text-fuchsia-700">{tr("Podcast")}</div>
          {title && <div className="text-sm font-semibold">{title}</div>}
        </div>
        {duration && <div className="ml-auto text-xs text-muted-foreground">{fmt(duration)}</div>}
      </div>
      <audio controls preload="metadata" className="w-full">
        <source src={url} />
      </audio>
    </div>
  );
}