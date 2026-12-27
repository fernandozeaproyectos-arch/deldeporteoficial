import { tr } from "@/lib/i18n/core";
import { useEffect, useRef, useState } from "react";
import { Copy, Download, Share2, X } from "lucide-react";
import { drawShareCard, shareUrl, type ShareCard, type StoryCard } from "@/lib/share-card";

type Props = {
  /** Built only when somebody shares. */
  card: () => ShareCard | StoryCard;
  /** One line for the message; the address goes after it. */
  text: string;
  /** Address inside the portal; a function when it depends on the current filters. */
  path: string | (() => string);
  label?: string;
  className?: string;
  tone?: "gold" | "plain";
};
const option = "inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-border bg-background px-3 text-sm font-bold text-foreground no-underline transition-colors hover:border-primary focus-visible:outline-2 focus-visible:outline-primary";
const main = " !border-primary !bg-primary !text-primary-foreground";
const small = " whitespace-nowrap max-[420px]:!px-2.5 max-[420px]:!text-[13px] max-[339px]:!px-1.5 max-[339px]:!text-xs";

/** Same button and same branded picture across the portal. */
export function ShareButton({ card, text, path, label = tr("Compartir"), className = "", tone = "plain" }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [open, setOpen] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [status, setStatus] = useState("");
  const to = typeof path === "string" ? path : open ? path() : "/";
  useEffect(() => {
    if (!open) return;
    let url = "", alive = true;
    setStatus(tr("Preparando la imagen…"));
    drawShareCard(card()).then((blob) => {
      if (!alive) return;
      if (!blob) return setStatus(tr("No se pudo crear la imagen. Puedes compartir el enlace."));
      url = URL.createObjectURL(blob);
      setPreview(url);
      setFile(new File([blob], "deldeporte.png", { type: "image/png" }));
      setStatus("");
    }).catch(() => alive && setStatus(tr("No se pudo crear la imagen. Puedes compartir el enlace.")));
    return () => { alive = false; if (url) URL.revokeObjectURL(url); setPreview(""); setFile(null); };
    // The picture is a snapshot of the moment it was opened.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  const show = () => { setOpen(true); dialog.current?.showModal(); };
  const native = !!file && typeof navigator !== "undefined" && !!navigator.canShare?.({ files: [file] });
  const send = () => {
    // On iPhone a text next to the picture hides Instagram and TikTok from the list: it goes alone, with the address copied.
    const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    const address = shareUrl(to, "imagen");
    // Not awaited: the share sheet must open within the same tap.
    const copied = apple ? (navigator.clipboard?.writeText(address).then(() => true, () => false) ?? Promise.resolve(false)) : Promise.resolve(false);
    navigator.share(apple ? { files: [file!] } : { files: [file!], text: `${text}\n${address}` })
      .then(async () => { if (await copied) setStatus(tr("También copiamos el enlace, por si quieres pegarlo junto a la imagen.")); })
      .catch((e: Error) => { if (e.name !== "AbortError") setStatus(tr("Tu dispositivo no pudo compartirla. Descarga la imagen.")); });
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(shareUrl(to, "enlace")); setStatus(tr("Enlace copiado.")); }
    catch { setStatus(tr("No se pudo copiar el enlace.")); }
  };
  return (
    <>
      <button type="button" data-share onClick={show}
        className={`inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-full px-4 text-sm font-extrabold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-gold ${tone === "gold" ? "bg-analytics-gold text-[#0E1217]" : "border border-analytics-line text-analytics-ink hover:border-analytics-signal"} ${className}`}>
        <Share2 className="size-4" aria-hidden="true" /> {label}
      </button>
      <dialog ref={dialog} aria-label={tr("Compartir")} onClose={() => setOpen(false)} onClick={(e) => e.target === dialog.current && dialog.current?.close()}
        className="m-auto max-h-[96dvh] text-left text-base font-normal normal-case tracking-normal w-[min(96vw,30rem)] overflow-y-auto rounded-2xl border border-border bg-background p-0 text-foreground backdrop:bg-black/70 md:w-[min(94vw,58rem)]">
        {open && (
          <div className="grid gap-3 p-3 sm:p-5 md:grid-cols-[auto_minmax(15rem,1fr)] md:grid-rows-[auto_1fr] md:gap-x-7">
            <div className="flex items-center justify-between gap-3 md:col-start-2 md:self-start">
              <h2 className="font-display text-3xl tracking-wide">{tr("Compartir")}</h2>
              <button type="button" aria-label={tr("Cerrar")} onClick={() => dialog.current?.close()} className="inline-flex size-11 items-center justify-center rounded-full border border-border hover:border-primary focus-visible:outline-2 focus-visible:outline-primary"><X className="size-5" aria-hidden="true" /></button>
            </div>
            {/* The picture takes all the room the screen leaves after the three buttons. */}
            <div data-share-picture className="mx-auto aspect-[4/5] w-[min(100%,calc((96dvh-14.5rem)*0.8))] overflow-hidden rounded-xl bg-[#0E1217] md:col-start-1 md:row-span-2 md:row-start-1 md:w-[min(34rem,calc((96dvh-3rem)*0.8))]">
              {preview && <img src={preview} alt={tr("Imagen para compartir: {0}", [text])} className="size-full object-contain" />}
            </div>
            <div className="grid min-w-0 grid-cols-[auto_1fr] gap-2 md:col-start-2 md:grid-cols-1 md:content-start">
              {native && <button type="button" onClick={send} className={option + main + " col-span-full"}><Share2 className="size-4" aria-hidden="true" />{tr(" Enviar la imagen")}</button>}
              <button type="button" onClick={copy} className={option + small}><Copy className="size-4 max-[379px]:hidden" aria-hidden="true" />{tr(" Copiar enlace")}</button>
              <a href={preview || undefined} download="deldeporte.png" aria-disabled={!preview} className={option + small + (native ? "" : main)}><Download className="size-4 max-[379px]:hidden" aria-hidden="true" />{tr(" Descargar la imagen")}</a>
              <p role="status" className="col-span-full min-h-5 text-sm text-muted-foreground">{status}</p>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
