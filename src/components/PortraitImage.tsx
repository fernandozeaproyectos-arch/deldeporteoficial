import { useState } from "react";

// Preserve the full file. Only add zoom when a near-square image lacks vertical travel.
export function PortraitImage({
  src,
  alt,
  position,
  onError,
  className,
}: {
  src: string;
  alt: string;
  position?: number | null;
  onError: () => void;
  className: string;
}) {
  const [ratio, setRatio] = useState(1);
  const y = position ?? 28;
  const offset = position == null ? 0 : (y - 50) / 50;
  const zoom = 1 + Math.max(0, 1.32 - Math.max(1, ratio)) * Math.abs(offset);
  return (
    <span className={className + " relative block shrink-0 overflow-hidden rounded-full"}>
      <img
        src={src}
        alt={alt}
        draggable={false}
        referrerPolicy="no-referrer"
        onError={(event) => {
          event.currentTarget.hidden = true;
          onError();
        }}
        onLoad={(e) => {
          e.currentTarget.hidden = false;
          setRatio(e.currentTarget.naturalHeight / e.currentTarget.naturalWidth);
        }}
        style={{
          width: "100%",
          height: "100%",
          objectFit: "cover",
          objectPosition: "50% " + y + "%",
          transformOrigin: offset < 0 ? "50% 0%" : "50% 100%",
          transform: "scale(" + zoom + ")",
        }}
      />
    </span>
  );
}
