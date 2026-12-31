import { useEffect, useRef, useState } from "react";
import { coverRequestSources } from "@/lib/cover-delivery";
import { useCoverUnavailable } from "@/lib/cover-context";
import { coverPosition } from "@/lib/cover-focus";
interface Props {
  src?: string | null;
  articleId?: string;
  alt: string;
  fit?: string | null;
  className?: string;
  imgClassName?: string;
  eager?: boolean;
  category?: string | null;
  onUnavailable?: () => void;
}
/** Stored photos use the current site's endpoint, then the same story's assigned original. */
export function SmartCover({
  src,
  articleId,
  alt,
  className = "",
  imgClassName = "",
  eager = false,
  fit,
  onUnavailable,
}: Props) {
  const [failed, setFailed] = useState<string[]>([]);
  const ref = useRef<HTMLImageElement>(null);
  useEffect(() => setFailed([]), [src, articleId]);
  const hideBoundary = useCoverUnavailable();
  const candidates = coverRequestSources(src, articleId);
  const current = candidates.find((url) => !failed.includes(url));
  const fail = () => {
    if (current)
      setFailed((previous) => (previous.includes(current) ? previous : [...previous, current]));
  };
  useEffect(() => {
    if (!current) {
      onUnavailable?.();
      hideBoundary?.();
      return;
    }
    const image = ref.current;
    if (image?.complete && image.naturalWidth === 0)
      setFailed((previous) => (previous.includes(current) ? previous : [...previous, current]));
  }, [current, onUnavailable, hideBoundary]);
  if (!current) return null;
  return (
    <img
      ref={ref}
      src={current}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : "auto"}
      decoding={eager ? "sync" : "async"}
      width={1200}
      height={675}
      onError={fail}
      className={`h-full w-full object-cover ${imgClassName} ${className}`}
      style={{ objectPosition: coverPosition(fit) }}
    />
  );
}
