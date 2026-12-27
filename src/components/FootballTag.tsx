import { tr } from "@/lib/i18n/core";
import { footballRegion } from "@/lib/football-region";

/** Country or competition of a football story. Renders nothing when the story has no clear one. */
export function FootballTag({ region, variant = "text" }: { region?: string | null; variant?: "badge" | "text" }) {
  const tag = footballRegion(region);
  if (!tag) return null;
  const image = tag.image && (
    <img src={tag.image} alt="" width={16} height={16} loading="lazy" decoding="async" className="size-4 shrink-0 object-contain" />
  );
  if (variant === "badge")
    return (
      <span data-football-tag={tag.slug} className="inline-flex items-center gap-1.5 bg-white shadow-sm px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide text-[#0E1217]">
        {image}
        {tr(tag.name)}
      </span>
    );
  return (
    <span data-football-tag={tag.slug} className="inline-flex items-center gap-1 rounded border border-border bg-background px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-foreground">
      {image}
      {tr(tag.name)}
    </span>
  );
}
