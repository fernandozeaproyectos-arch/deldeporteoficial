interface Props {
  src: string;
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
  // Always render as a true horizontal cover: fills the 16:9 container,
  // smart-centered crop (object-position: 50% 35% favors faces/upper body
  // which is where IG portrait subjects typically sit).
  return (
    <img
      src={src}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      className={`h-full w-full object-cover ${imgClassName} ${className}`}
      style={{ objectPosition: "50% 35%" }}
    />
  );
}