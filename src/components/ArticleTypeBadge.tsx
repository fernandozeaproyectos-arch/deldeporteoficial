import { tr } from "@/lib/i18n/core";
import type { ArticleType } from "@/lib/articles.functions";
import { Radio, Mic, Video, Image as ImageIcon, MessageSquare, FileText, BookOpen, Trophy, Quote, Zap, Newspaper } from "lucide-react";

const MAP: Record<ArticleType, { label: string; cls: string; Icon: React.ComponentType<{ className?: string }> }> = {
  noticia:    { label: "Noticia",     cls: "bg-secondary text-secondary-foreground", Icon: Newspaper },
  breaking:   { label: "Última hora", cls: "bg-red-600 text-white",                Icon: Zap },
  live:       { label: "En vivo",     cls: "bg-emerald-600 text-white animate-pulse", Icon: Radio },
  cronica:    { label: "Crónica",     cls: "bg-amber-600 text-white",               Icon: BookOpen },
  entrevista: { label: "Entrevista",  cls: "bg-blue-600 text-white",                Icon: MessageSquare },
  reportaje:  { label: "Reportaje",   cls: "bg-purple-600 text-white",              Icon: FileText },
  analisis:   { label: "Análisis", cls: "bg-slate-700 text-white", Icon: BookOpen },
  opinion:    { label: "Opinión",     cls: "bg-slate-700 text-white",               Icon: Quote },
  resultado:  { label: "Resultado",   cls: "bg-indigo-600 text-white",              Icon: Trophy },
  galeria:    { label: "Galería",     cls: "bg-pink-600 text-white",                Icon: ImageIcon },
  video:      { label: "Video",       cls: "bg-rose-600 text-white",                Icon: Video },
  podcast:    { label: "Podcast",     cls: "bg-fuchsia-600 text-white",             Icon: Mic },
  columna:    { label: "Columna",     cls: "bg-stone-700 text-white",               Icon: Newspaper },
};

export function ArticleTypeBadge({ type, size = "sm" }: { type?: ArticleType | null; size?: "xs" | "sm" | "md" }) {
  if (!type) return null;
  const m = MAP[type];
  if (!m) return null;
  const px = size === "xs" ? "px-1.5 py-0.5 text-[10px]" : size === "md" ? "px-3 py-1 text-xs" : "px-2 py-0.5 text-[11px]";
  const ic = size === "md" ? "h-3.5 w-3.5" : "h-3 w-3";
  return (
    <span className={`inline-flex items-center gap-1 rounded font-bold uppercase tracking-widest ${m.cls} ${px}`}>
      <m.Icon className={ic} />
      {tr(m.label)}
    </span>
  );
}