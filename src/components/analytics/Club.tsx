import { useState } from "react";
import { crestUrl } from "@/lib/analytics/crests";

/** Decorative crest: the club name is always written next to it. Falls back to initials. */
export function TeamCrest({ name, className = "size-6" }: { name: string; className?: string }) {
  const [failed, setFailed] = useState("");
  const src = crestUrl(name);
  if (!src || failed === name)
    return (
      <span
        aria-hidden="true"
        className={`inline-flex shrink-0 items-center justify-center rounded-md bg-[#0E1217] text-[10px] font-bold text-white ${className}`}
      >
        {name
          .split(/\s+/)
          .slice(0, 2)
          .map((w) => w[0])
          .join("")
          .toUpperCase()}
      </span>
    );
  return (
    <img
      data-crest
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      onError={() => setFailed(name)}
      className={`shrink-0 rounded-md bg-white object-contain p-0.5 ${className}`}
    />
  );
}
export function Club({
  name,
  crest,
  className = "",
}: {
  name: string;
  crest?: string;
  className?: string;
}) {
  return (
    <span className={`inline-flex align-middle min-w-0 max-w-full items-center gap-2 ${className}`}>
      <TeamCrest name={name} className={crest} />
      <span className="min-w-0 break-words">{name}</span>
    </span>
  );
}
