import { useEffect, useRef, useState } from "react";

/** Elegir un fotograma del propio vídeo como miniatura: se mueve la barra, se ve y se usa. */
export function VideoFramePicker({
  src,
  onPick,
  onClose,
}: {
  src: string;
  onPick: (file: File) => Promise<void>;
  onClose: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [duration, setDuration] = useState(0);
  const [time, setTime] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Si el servidor del vídeo no admite CORS, se reintenta sin él (se ve, pero no se puede capturar).
  const [cors, setCors] = useState(true);
  const clean = src.replace(/#t=[^&]*$/, "");

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const seek = (t: number) => {
    const v = video.current;
    if (!v) return;
    v.pause();
    v.currentTime = Math.max(0, Math.min(t, duration || t));
    setTime(v.currentTime);
  };

  async function use() {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    setBusy(true);
    setError(null);
    try {
      const k = Math.min(1, 1280 / Math.max(v.videoWidth, v.videoHeight));
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(v.videoWidth * k);
      canvas.height = Math.round(v.videoHeight * k);
      canvas.getContext("2d")!.drawImage(v, 0, 0, canvas.width, canvas.height);
      const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.88));
      if (!blob) throw new Error("No se pudo capturar el fotograma.");
      await onPick(new File([blob], "miniatura.jpg", { type: "image/jpeg" }));
      onClose();
    } catch (e) {
      setError(
        e instanceof DOMException && e.name === "SecurityError"
          ? "El servidor del vídeo no permite capturar fotogramas. Usa «Subir imagen»."
          : e instanceof Error ? e.message : "No se pudo usar el fotograma.",
      );
    } finally {
      setBusy(false);
    }
  }

  const fmt = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}.${Math.floor((s % 1) * 10)}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div className="w-full max-w-2xl rounded-lg bg-background p-4 shadow-xl" onClick={(e) => e.stopPropagation()}>
        <h3 className="text-sm font-bold">Elige el fotograma para la miniatura</h3>
        <p className="mb-3 text-xs text-muted-foreground">Mueve la barra (o usa los botones) hasta el momento que quieras y pulsa «Usar este fotograma».</p>
        <video
          ref={video}
          src={clean}
          key={cors ? "cors" : "plain"}
          crossOrigin={cors ? "anonymous" : undefined}
          muted
          playsInline
          preload="auto"
          className="max-h-[55vh] w-full rounded bg-black object-contain"
          onLoadedMetadata={(e) => { setDuration(e.currentTarget.duration || 0); seek(Math.min(1, (e.currentTarget.duration || 0) * 0.1)); }}
          onError={() => (cors ? setCors(false) : setError("No se pudo cargar el vídeo."))}
        />
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.05}
          value={time}
          onChange={(e) => seek(Number(e.target.value))}
          className="mt-3 w-full accent-[hsl(var(--primary))]"
          aria-label="Momento del vídeo"
        />
        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs">
          <button type="button" className="rounded border px-2 py-1" onClick={() => seek(time - 1)}>−1 s</button>
          <button type="button" className="rounded border px-2 py-1" onClick={() => seek(time - 0.1)}>−0,1 s</button>
          <span className="tabular-nums text-muted-foreground">{fmt(time)} / {fmt(duration)}</span>
          <button type="button" className="rounded border px-2 py-1" onClick={() => seek(time + 0.1)}>+0,1 s</button>
          <button type="button" className="rounded border px-2 py-1" onClick={() => seek(time + 1)}>+1 s</button>
          <span className="flex-1" />
          <button type="button" className="rounded px-3 py-1.5 text-muted-foreground" onClick={onClose}>Cancelar</button>
          <button type="button" disabled={busy || !duration} className="rounded bg-primary px-3 py-1.5 font-semibold text-primary-foreground disabled:opacity-50" onClick={use}>
            {busy ? "Guardando…" : "Usar este fotograma"}
          </button>
        </div>
        {error && <p role="alert" className="mt-2 text-xs font-medium text-destructive">{error}</p>}
      </div>
    </div>
  );
}
