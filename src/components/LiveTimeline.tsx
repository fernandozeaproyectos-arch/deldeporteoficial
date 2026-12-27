import { tr } from "@/lib/i18n/core";
import { Radio } from "lucide-react";
import type { LiveUpdate } from "@/lib/articles.functions";

export function LiveTimeline({ updates, isLive }: { updates: LiveUpdate[]; isLive?: boolean }) {
  if (!updates?.length) return null;
  return (
    <section className="my-8">
      <div className="flex items-center gap-2 border-b-2 border-emerald-600 pb-2">
        <Radio className={`h-5 w-5 text-emerald-600 ${isLive ? "animate-pulse" : ""}`} />
        <h2 className="font-display text-2xl">{tr("Minuto a minuto")}</h2>
        {isLive && <span className="ml-auto text-xs font-bold uppercase tracking-widest text-emerald-600">{tr("En vivo")}</span>}
      </div>
      <ol className="mt-4 space-y-0">
        {updates.map((u, i) => (
          <li key={i} className={`flex gap-4 border-l-2 pl-4 pb-5 ${u.important ? "border-red-600" : "border-border"}`}>
            <time className="shrink-0 w-16 text-sm font-mono font-bold text-muted-foreground">{u.time}</time>
            <div className="min-w-0">
              {u.title && <div className={`font-display text-lg ${u.important ? "text-red-600" : ""}`}>{u.title}</div>}
              <p className="text-foreground/90 leading-relaxed">{u.body}</p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}