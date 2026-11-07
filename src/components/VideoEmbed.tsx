import { articleVideo } from "@/lib/article-video";

export function VideoEmbed({ url, title }: { url: string; title?: string }) {
  const video = articleVideo(url);
  if (!video) return null;
  if (video.embedUrl) {
    return (
      <figure className="my-8">
        <div className="aspect-video w-full overflow-hidden rounded-md shadow-elegant">
          <iframe
            src={video.embedUrl}
            title={title ?? "Video de la noticia"}
            allow="encrypted-media; gyroscope; picture-in-picture; fullscreen"
            allowFullScreen
            loading="lazy"
            referrerPolicy="strict-origin-when-cross-origin"
            className="h-full w-full"
          />
        </div>
        <figcaption className="mt-2 text-sm">
          <a
            className="text-primary underline"
            href={video.url}
            target="_blank"
            rel="noopener noreferrer"
          >
            Ver el video en su fuente original
          </a>
        </figcaption>
      </figure>
    );
  }
  if (video.provider === "file") {
    return (
      <video
        controls
        preload="metadata"
        className="my-8 w-full rounded-md shadow-elegant"
        aria-label={title ?? "Video de la noticia"}
      >
        <source src={video.url} />
        <a href={video.url} target="_blank" rel="noopener noreferrer">
          Ver el video original
        </a>
      </video>
    );
  }
  return (
    <p className="my-6">
      <a
        href={video.url}
        target="_blank"
        rel="noopener noreferrer"
        className="text-primary underline"
      >
        Ver el video en el sitio de origen
      </a>
    </p>
  );
}
