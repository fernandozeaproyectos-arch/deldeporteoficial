import { useEffect, useRef, useState } from "react";
import { isFallbackCover } from "@/lib/cover-fallback";

interface Props {
  src?: string | null;
  alt: string;
  fit?: string | null;
  className?: string;
  imgClassName?: string;
  eager?: boolean;
  /** Categoría de la nota; no se reutilizan respaldos por categoría. */
  category?: string | null;
}

/**
 * Portada 16:9 con object-fit: cover. Si la imagen no existe o falla,
 * no reutiliza una portada genérica. La noticia se revisa desde el motor.
 */
export function SmartCover({
  src,
  alt,
  fit: _fit,
  className = "",
  imgClassName = "",
  eager = false,
}: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const ref = useRef<HTMLImageElement>(null);
  const fallback = !src || isFallbackCover(src) || failedSrc === src;
  const finalSrc = src ?? undefined;
  // Una imagen que falló antes de la hidratación no dispara onError: se revisa al montar.
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0 && !fallback) setFailedSrc(src ?? null);
  }, [src, fallback]);
  if (fallback)
    return (
      <div
        className={`h-full w-full bg-muted ${className}`}
        aria-label={`Portada pendiente de revisión: ${alt}`}
      />
    );
  const finalAlt = alt;
  return (
    <img
      ref={ref}
      src={finalSrc}
      alt={finalAlt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding={eager ? "sync" : "async"}
      width={1200}
      height={675}
      onError={() => {
        setFailedSrc(src ?? null);
      }}
      className={`h-full w-full bg-muted object-cover ${imgClassName} ${className}`}
      style={{ objectPosition: fallback ? "center" : "50% 35%" }}
    />
  );
}
