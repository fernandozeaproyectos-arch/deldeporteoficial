import { tr } from "@/lib/i18n/core";
import { articleVideo } from "@/lib/article-video";

import { social, localAsset } from "@/lib/dispatch-media";
export function VideoEmbed({
  url,
  title,
  poster,
  dispatch = false,
}: {
  url: string;
  title?: string;
  poster?:string|null;
  dispatch?: boolean;
}) {
  if (/^\/assets\/(360x640|640x360)\.mp4$/.test(url) || localAsset(url) || url.startsWith("blob:"))
    return (
      <video
        controls
        playsInline
        preload="none" poster={poster||undefined}
        className="my-3 w-full max-h-[75vh] bg-black object-contain"
        src={url}
        aria-label={title}
      />
    );
  const source = social(url);
  if (source && (dispatch || source.name !== "YouTube" || source.vertical))
    return (
      <figure className="my-3">
        {source.embed && (
          <iframe
            title={title || source.name}
            loading="lazy"
            src={source.embed}
            allow="encrypted-media; picture-in-picture; fullscreen"
            allowFullScreen
            referrerPolicy="strict-origin-when-cross-origin"
            className={
              "mx-auto w-full border-0 " +
              (source.vertical ? "aspect-[9/16] max-w-[360px]" : "aspect-video")
            }
          />
        )}
        <a
          className="mt-2 inline-flex rounded bg-primary px-4 py-2 text-sm font-bold text-primary-foreground"
          target="_blank"
          rel="noopener noreferrer"
          href={source.url}
        >{tr("Abrir en {0}", [source.name])}</a>
      </figure>
    );
  const video = articleVideo(url);
  if (!video) return null;
  if (video.embedUrl) {
    return (
      <figure className="my-8">
        <div className="aspect-video w-full overflow-hidden rounded-md shadow-elegant">
          <iframe
            src={video.embedUrl}
            title={title ?? tr("Video de la noticia")}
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
          >{tr("Ver el video en su fuente original")}</a>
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
        aria-label={title ?? tr("Video de la noticia")}
      >
        <source src={video.url} />
        <a href={video.url} target="_blank" rel="noopener noreferrer">{tr("Ver el video original")}</a>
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
      >{tr("Ver el video en el sitio de origen")}</a>
    </p>
  );
}
