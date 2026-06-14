function ytId(url: string): string | null {
  const m = url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|v\/|shorts\/))([\w-]{6,})/);
  return m?.[1] ?? null;
}
function vimeoId(url: string): string | null {
  const m = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  return m?.[1] ?? null;
}

export function VideoEmbed({ url, title }: { url: string; title?: string }) {
  const yt = ytId(url);
  if (yt) {
    return (
      <div className="my-8 aspect-video w-full overflow-hidden rounded-md shadow-elegant">
        <iframe
          src={`https://www.youtube.com/embed/${yt}?rel=0`}
          title={title ?? "Video"}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          loading="lazy"
          className="h-full w-full"
        />
      </div>
    );
  }
  const vm = vimeoId(url);
  if (vm) {
    return (
      <div className="my-8 aspect-video w-full overflow-hidden rounded-md shadow-elegant">
        <iframe
          src={`https://player.vimeo.com/video/${vm}`}
          title={title ?? "Video"}
          allow="autoplay; fullscreen; picture-in-picture"
          allowFullScreen
          loading="lazy"
          className="h-full w-full"
        />
      </div>
    );
  }
  return (
    <video controls preload="metadata" className="my-8 w-full rounded-md shadow-elegant">
      <source src={url} />
    </video>
  );
}