import { findSticker, type Sticker } from "@/lib/stickers";

export function StickerView({ id, size = "md" }: { id: string; size?: "sm" | "md" }) {
  const s = findSticker(id);
  if (!s) return null;
  return <StickerCard sticker={s} size={size} />;
}

export function StickerCard({
  sticker: s,
  size = "md",
  interactive = false,
}: {
  sticker: Sticker;
  size?: "sm" | "md";
  interactive?: boolean;
}) {
  const dims =
    size === "sm"
      ? "h-20 w-20 px-2 py-1.5 text-[11px] leading-tight"
      : "h-28 w-44 px-3 py-2 text-base leading-tight md:h-32 md:w-52 md:text-lg";
  return (
    <div
      style={{ transform: `rotate(${s.rotate ?? 0}deg)` }}
      className={[
        "relative inline-flex shrink-0 select-none flex-col items-center justify-center rounded-xl text-center font-display font-black uppercase shadow-lg ring-2 ring-white/30",
        "bg-gradient-to-br",
        s.bg,
        s.color,
        dims,
        interactive ? "cursor-pointer transition-transform duration-150 hover:scale-105 active:scale-95" : "",
        "[text-shadow:_1px_1px_0_rgba(0,0,0,0.25)]",
      ].join(" ")}
    >
      {s.emoji && <span className={size === "sm" ? "text-lg" : "text-2xl"}>{s.emoji}</span>}
      <span className="break-words tracking-tight">{s.text}</span>
    </div>
  );
}
