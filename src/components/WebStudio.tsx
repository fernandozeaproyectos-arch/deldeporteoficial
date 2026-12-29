import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Camera, CircleStop, Radio, RefreshCw, Mic, MicOff } from "lucide-react";
import { whipPublish, type WhipSession } from "@/lib/whip";

/**
 * Estudio dentro de deldeporte.com: vista previa de la cámara y emisión WHIP al servidor
 * intermedio, que la pasa a Restream (YouTube, Instagram y TikTok).
 */
export function WebStudio({
  getUrl,
  onLive,
}: {
  getUrl: () => Promise<string | null>;
  onLive: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [session, setSession] = useState<WhipSession | null>(null);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [muted, setMuted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [since, setSince] = useState<number | null>(null);
  const [, tick] = useState(0);

  useEffect(() => {
    if (!since) return;
    const t = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(t);
  }, [since]);
  useEffect(() => () => stream?.getTracks().forEach((t) => t.stop()), [stream]);

  async function openCamera(mode = facing) {
    stream?.getTracks().forEach((t) => t.stop());
    const s = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: mode,
        width: { ideal: 1080 },
        height: { ideal: 1920 },
        frameRate: { ideal: 30 },
      },
      audio: { echoCancellation: true, noiseSuppression: true },
    });
    setStream(s);
    if (video.current) video.current.srcObject = s;
    return s;
  }

  async function start() {
    setBusy(true);
    try {
      const url = await getUrl();
      if (!url)
        throw Error("Administración todavía no ha configurado el servidor de emisión desde la web");
      const s = stream ?? (await openCamera());
      setSession(await whipPublish(url, s));
      setSince(Date.now());
      toast.success("¡Estás emitiendo! En unos segundos sale en tus redes y en la web");
      setTimeout(onLive, 15_000);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "No se pudo empezar el directo");
    } finally {
      setBusy(false);
    }
  }

  async function stop() {
    if (!confirm("¿Terminar el directo en todas las redes?")) return;
    setBusy(true);
    await session?.stop();
    setSession(null);
    setSince(null);
    stream?.getTracks().forEach((t) => t.stop());
    setStream(null);
    setBusy(false);
    toast.success("Directo terminado");
  }

  function toggleMic() {
    stream?.getAudioTracks().forEach((t) => (t.enabled = muted));
    setMuted(!muted);
  }

  const elapsed = since ? Math.floor((Date.now() - since) / 1000) : 0;
  const clock = `${String(Math.floor(elapsed / 60)).padStart(2, "0")}:${String(elapsed % 60).padStart(2, "0")}`;

  return (
    <div className="grid gap-3">
      <div className="relative mx-auto aspect-[9/16] w-full max-w-[340px] overflow-hidden rounded-2xl bg-slate-950">
        <video ref={video} autoPlay muted playsInline className="h-full w-full object-cover" />
        {!stream && (
          <button
            type="button"
            onClick={() =>
              openCamera().catch(() => toast.error("Permite el acceso a la cámara y al micrófono"))
            }
            className="absolute inset-0 grid place-items-center text-white"
          >
            <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-4 py-2 font-semibold">
              <Camera className="h-5 w-5" /> Activar cámara
            </span>
          </button>
        )}
        {session && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1.5 rounded bg-red-600 px-2 py-1 text-xs font-bold text-white">
            <Radio className="h-3.5 w-3.5 animate-pulse" /> EN VIVO · {clock}
          </span>
        )}
        {stream && (
          <div className="absolute bottom-3 right-3 flex gap-2">
            <button
              type="button"
              aria-label={muted ? "Activar micrófono" : "Silenciar micrófono"}
              onClick={toggleMic}
              className="rounded-full bg-black/60 p-2 text-white"
            >
              {muted ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
            </button>
            {!session && (
              <button
                type="button"
                aria-label="Cambiar de cámara"
                onClick={() => {
                  const next = facing === "user" ? "environment" : "user";
                  setFacing(next);
                  openCamera(next).catch(() => null);
                }}
                className="rounded-full bg-black/60 p-2 text-white"
              >
                <RefreshCw className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
      </div>
      {session ? (
        <button
          disabled={busy}
          onClick={stop}
          className="mx-auto inline-flex items-center gap-2 rounded-lg bg-slate-900 px-6 py-3 text-lg font-bold text-white disabled:opacity-50"
        >
          <CircleStop className="h-5 w-5" /> Terminar directo
        </button>
      ) : (
        <button
          disabled={busy}
          onClick={start}
          className="mx-auto inline-flex items-center gap-2 rounded-lg bg-red-600 px-6 py-3 text-lg font-bold text-white disabled:opacity-50"
        >
          <Radio className="h-5 w-5" /> {busy ? "Conectando…" : "Empezar directo"}
        </button>
      )}
      <p className="text-center text-xs text-muted-foreground">
        Mantén esta página abierta y la pantalla encendida mientras emites.
      </p>
    </div>
  );
}
