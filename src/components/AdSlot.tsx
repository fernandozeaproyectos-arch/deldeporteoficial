export function AdSlot({ id, label = "Publicidad", className = "" }: { id: string; label?: string; className?: string }) {
  return (
    <div
      data-ad-slot={id}
      className={`my-6 flex min-h-[90px] items-center justify-center rounded border border-dashed border-border bg-secondary/30 text-xs uppercase tracking-widest text-muted-foreground ${className}`}
      aria-label={label}
    >
      {label}
    </div>
  );
}