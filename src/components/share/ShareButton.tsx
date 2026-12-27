import { useEffect, useRef, useState } from "react";
import { Copy, Download, Share2, X } from "lucide-react";
import { drawShareCard, shareUrl, type ShareCard } from "@/lib/share-card";

type Props = {
  /** Built only when somebody shares. */
  card: () => ShareCard;
  /** One line for the message; the address goes after it. */
  text: string;
  /** Address inside the portal; a function when it depends on the current filters. */
  path: string | (() => string);
  label?: string;
  className?: string;
  tone?: "gold" | "plain";
};
const option = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-bold text-foreground no-underline transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary";

/** Same button and same branded picture across the portal. */
export function ShareButton({ card, text, path, label = "Compartir", className = "", tone = "plain" }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [status, setStatus] = useState("");
  const to = typeof path === "string" ? path : open ? path() : "/";
  useEffect(() => {
    if (!open) return;
    let url = "", alive = true;
    setStatus("Preparando la imagen…");
    drawShareCard(card()).then((blob) => {
      if (!alive) return;
      if (!blob) return setStatus("No se pudo crear la imagen. Puedes compartir el enlace.");
      url = URL.createObjectURL(blob);
      setPreview(url);
      setFile(new File([blob], "deldeporte.png", { type: "image/png" }));
      setStatus("");
    }).catch(() => alive && setStatus("No se pudo crear la imagen. Puedes compartir el enlace."));
    return () => { alive = false; if (url) URL.revokeObjectURL(url); setPreview(""); setFile(null); };
    // The picture is a snapshot of the moment it was opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const show = () => { setOpen(true); dialog.current?.showModal(); };
  const native = !!file && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [file] });
  const send = async () => {
    try { await navigator.share({ files: [file!], text: `${text}\n${shareUrl(to, "movil")}` }); }
    catch (e) { if ((e as Error).name !== "AbortError") setStatus("Tu dispositivo no pudo compartirla. Descarga la imagen."); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(shareUrl(to, "enlace")); setStatus("Enlace copiado."); }
    catch { setStatus("No se pudo copiar el enlace."); }
  };
  /** Instagram and TikTok have no web address to post to. On a phone they receive the picture alone, because a text next to it can hide them from the list. */
  const toApp = (app: "Instagram" | "TikTok") => {
    if (!file) return;
    if (native && window.matchMedia("(pointer: coarse)").matches) {
      // Not awaited: the share sheet must open within the same tap.
      const copied = navigator.clipboard?.writeText(shareUrl(to, app.toLowerCase())).then(() => true, () => false);
      navigator.share({ files: [file] })
        .then(async () => { if (await copied) setStatus("También copiamos el enlace, por si quieres pegarlo en tu publicación."); })
        .catch((e: Error) => { if (e.name !== "AbortError") setStatus(`Tu dispositivo no pudo abrir ${app}. Descarga la imagen y publícala desde la aplicación.`); });
      return;
    }
    const a = document.createElement("a");
    a.href = preview; a.download = "deldeporte.png"; a.click();
    if (app === "TikTok") return setStatus("Imagen descargada. Pásala a tu teléfono y publícala como foto en la aplicación de TikTok.");
    window.open("https://www.instagram.com/", "_blank", "noopener");
    setStatus("Imagen descargada. En Instagram, pulsa Crear y elígela.");
  };
  const web = [
    ["WhatsApp", `https://wa.me/?text=${encodeURIComponent(`${text}\n${shareUrl(to, "whatsapp")}`)}`],
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl(to, "facebook"))}`],
    ["X", `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(shareUrl(to, "x"))}`],
  ];
  return (
    <>
      <button type="button" data-share onClick={show}
        className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-sm font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-gold ${tone === "gold" ? "bg-analytics-gold text-[#0E1217]" : "border border-analytics-line text-analytics-ink hover:border-analytics-signal"} ${className}`}>
        <Share2 className="size-4" aria-hidden="true" /> {label}
      </button>
      <dialog ref={dialog} aria-label="Compartir" onClose={() => setOpen(false)} onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-auto max-h-[94dvh] w-[min(94vw,46rem)] overflow-y-auto rounded-2xl border border-border bg-background p-0 text-foreground backdrop:bg-black/70">
        {open && (
          <div className="p-4 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-3xl tracking-wide">Compartir</h2>
              <button type="button" aria-label="Cerrar" onClick={() => dialog.current?.close()} className="inline-flex size-11 items-center justify-center rounded-full border border-border hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"><X className="size-5" aria-hidden="true" /></button>
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-2 sm:gap-6">
              <div className="mx-auto aspect-[4/5] w-full max-w-[15rem] overflow-hidden rounded-xl bg-[#0E1217] sm:max-w-none">
                {preview && <img src={preview} alt={`Imagen para compartir: ${text}`} className="size-full object-contain" />}
              </div>
              <div className="flex min-w-0 flex-col gap-2">
                {native && <button type="button" onClick={send} className={option + " !border-primary !bg-primary !text-primary-foreground"}><Share2 className="size-4" aria-hidden="true" /> Enviar la imagen</button>}
                <div className="grid grid-cols-2 gap-2">{(["Instagram", "TikTok"] as const).map((app) => <button key={app} type="button" onClick={() => toApp(app)} disabled={!file} className={option + " disabled:opacity-50"}>{app}</button>)}{web.map(([name, href]) => <a key={name} href={href} target="_blank" rel="noopener noreferrer" className={option}>{name}</a>)}<button type="button" onClick={copy} className={option}><Copy className="size-4 shrink-0" aria-hidden="true" /> Copiar enlace</button></div>
                <a href={preview || undefined} download="deldeporte.png" aria-disabled={!preview} className={option}><Download className="size-4" aria-hidden="true" /> Descargar la imagen</a>
                <p role="status" className="min-h-5 text-sm text-muted-foreground">{status}</p>
                <p className="text-xs text-muted-foreground">{native ? "«Enviar la imagen», Instagram y TikTok comparten la imagen; en el teléfono, elige la aplicación en la lista que se abre. WhatsApp, Facebook y X comparten el enlace." : "Instagram y TikTok descargan la imagen para que la publiques. WhatsApp, Facebook y X comparten el enlace."}</p>
              </div>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
