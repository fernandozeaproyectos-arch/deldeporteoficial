import { useState } from "react";
import { X, ChevronLeft, ChevronRight } from "lucide-react";
import type { GalleryImage } from "@/lib/articles.functions";

export function GalleryLightbox({ images }: { images: GalleryImage[] }) {
  const [open, setOpen] = useState<number | null>(null);
  if (!images?.length) return null;
  const close = () => setOpen(null);
  const prev = () => setOpen((i) => (i === null ? 0 : (i - 1 + images.length) % images.length));
  const next = () => setOpen((i) => (i === null ? 0 : (i + 1) % images.length));
  return (
    <div className="my-8">
      <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
        {images.map((img, i) => (
          <button key={i} type="button" onClick={() => setOpen(i)} className="group relative aspect-square overflow-hidden rounded bg-secondary">
            <img src={img.url} alt={img.caption ?? ""} className="h-full w-full object-cover transition group-hover:scale-105" loading="lazy" />
          </button>
        ))}
      </div>
      {open !== null && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4" onClick={close}>
          <button onClick={close} className="absolute right-4 top-4 text-white"><X className="h-8 w-8" /></button>
          <button onClick={(e) => { e.stopPropagation(); prev(); }} className="absolute left-4 text-white"><ChevronLeft className="h-10 w-10" /></button>
          <button onClick={(e) => { e.stopPropagation(); next(); }} className="absolute right-4 text-white"><ChevronRight className="h-10 w-10" /></button>
          <figure onClick={(e) => e.stopPropagation()} className="max-h-full max-w-5xl">
            <img src={images[open].url} alt={images[open].caption ?? ""} className="max-h-[85vh] w-auto mx-auto" />
            {(images[open].caption || images[open].credit) && (
              <figcaption className="mt-3 text-center text-sm text-white/80">
                {images[open].caption}
                {images[open].credit && <span className="ml-2 text-white/50">© {images[open].credit}</span>}
              </figcaption>
            )}
          </figure>
        </div>
      )}
    </div>
  );
}