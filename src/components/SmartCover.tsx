import { useState } from "react";
import fallbackLogo from "@/assets/deldeporte-logo-horizontal.png.asset.json";

interface Props {
  src?: string | null;
  alt: string;
  fit?: string | null;
  className?: string;
  imgClassName?: string;
  eager?: boolean;
}

/**
 * Renders an image inside its container respecting `cover_fit`:
 * - "blur-frame": fill background with blurred copy + show full image centered (contain).
 *   Ideal for portrait sources (e.g. Instagram 9:16) placed in 16:9 containers.
 * - default ("cover"): standard object-cover.
 */
export function SmartCover({ src, alt, fit: _fit, className = "", imgClassName = "", eager = false }: Props) {
  const [failed, setFailed] = useState(false);
  const fallback = !src || failed;
  // Always render as a true horizontal cover: fills the 16:9 container,
  // smart-centered crop (object-position: 50% 35% favors faces/upper body
  // which is where IG portrait subjects typically sit).
  return (
    <img
      src={fallback ? fallbackLogo.url : src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding={eager ? "sync" : "async"}
      width={1200}
      height={675}
      onError={() => setFailed(true)}
      className={`h-full w-full ${fallback ? "bg-card object-contain p-6" : "object-cover"} ${imgClassName} ${className}`}
      style={{ objectPosition: fallback ? "center" : "50% 35%" }}
    />
  );
}