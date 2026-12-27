import { tr } from "@/lib/i18n/core";
/**
 * Espacio publicitario. Mientras no exista una campaña activa no se muestra
 * ningún bloque vacío: el componente no renderiza nada.
 */
export function AdSlot({
  id,
  label = tr("Publicidad"),
  className = "",
  campaign = null,
}: {
  id: string;
  label?: string;
  className?: string;
  campaign?: React.ReactNode | null;
}) {
  if (!campaign) return null;
  return (
    <div
      data-ad-slot={id}
      className={`my-6 flex min-h-[90px] items-center justify-center rounded border border-dashed border-border bg-secondary/30 text-xs uppercase tracking-widest text-muted-foreground ${className}`}
      aria-label={label}
    >
      {campaign}
    </div>
  );
}
