import { useState } from "react";

const BASE = "https://upload.wikimedia.org/wikipedia/commons/thumb/";
/** Miniatura de Wikimedia Commons; `path` es «a/ab/Archivo.jpg» (ver scripts/build-player-photos.ts). */
export const photoSrc = (path: string, width: 120 | 250 | 500 = 120) => `${BASE}${path}/${width}px-${path.split("/").pop()}`;
export const photoPage = (path: string) => `https://commons.wikimedia.org/wiki/File:${path.split("/").pop()}`;

/**
 * Foto del jugador en lugar del dorsal (que queda como insignia en la esquina).
 * Sin foto, o si no carga, vuelve al recuadro con el dorsal.
 */
export function PlayerPhoto({ photo, name, no, className = "size-12", tone = "green" }: { photo?: string | null; name: string; no?: number | null; className?: string; tone?: "green" | "dark" }) {
  const [failed, setFailed] = useState(false);
  const bg = tone === "green" ? "bg-[#098926]" : "bg-[#0E1217]";
  if (!photo || failed)
    return (
      <span className={`flex shrink-0 items-center justify-center rounded-lg ${bg} font-display text-3xl leading-none text-white tabular-nums ${className}`} aria-hidden="true">
        {no ?? "–"}
      </span>
    );
  return (
    <span className={`relative shrink-0 overflow-hidden rounded-lg ${bg} ${className}`} title={`${name} · Foto: Wikimedia Commons`}>
      <img src={photoSrc(photo)} alt={name} loading="lazy" decoding="async" onError={() => setFailed(true)} className="size-full object-cover object-[50%_15%]" />
      {no != null && (
        <span className="absolute bottom-0 right-0 rounded-tl-md bg-[#098926] px-1 font-display text-xs leading-tight text-white tabular-nums" aria-hidden="true">{no}</span>
      )}
    </span>
  );
}
