import { useEffect, useRef, useState } from "react";
import { fallbackAlt, fallbackCoverPath, isFallbackCover } from "@/lib/cover-fallback";

interface Props {
  src?: string | null;
  alt: string;
  fit?: string | null;
  className?: string;
  imgClassName?: string;
  eager?: boolean;
  /** Categoría de la nota: decide el respaldo neutral si la imagen falla. */
  category?: string | null;
}

/**
 * Portada 16:9 con object-fit: cover. Si la imagen no existe o falla, se
 * muestra el respaldo institucional NEUTRAL de la categoría; nunca el logotipo.
 */
export function SmartCover({ src, alt, fit: _fit, className = "", imgClassName = "", eager = false, category }: Props) {
  const [failed, setFailed] = useState(false);
  const ref = useRef<HTMLImageElement>(null);
  const fallback = !src || failed;
  // Los respaldos propios se sirven desde el mismo dominio (ruta relativa).
  const finalSrc = fallback ? fallbackCoverPath(category) : isFallbackCover(src) ? src!.replace(/^https?:\/\/[^/]+/, "") : src;
  // Una imagen que falló antes de la hidratación no dispara onError: se revisa al montar.
  useEffect(() => {
    const img = ref.current;
    if (img && img.complete && img.naturalWidth === 0 && !fallback) setFailed(true);
  }, [src, fallback]);
  const finalAlt = fallback || isFallbackCover(src) ? fallbackAlt(category) : alt;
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
        if (!failed) setFailed(true);
      }}
      className={`h-full w-full bg-muted object-cover ${imgClassName} ${className}`}
      style={{ objectPosition: fallback ? "center" : "50% 35%" }}
    />
  );
}
