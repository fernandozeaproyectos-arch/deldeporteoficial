export type ArticleVideo = {
  url: string;
  provider: "youtube" | "vimeo" | "file" | "link";
  embedUrl?: string;
};
export function articleVideo(raw: string, base?: string): ArticleVideo | null {
  try {
    const url = new URL(raw.replace(/&amp;/g, "&"), base);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    const host = url.hostname.toLowerCase().replace(/^www\./, "");
    if (["youtube.com", "m.youtube.com", "youtube-nocookie.com", "youtu.be"].includes(host)) {
      const id =
        host === "youtu.be"
          ? url.pathname.slice(1).split("/")[0]
          : (url.searchParams.get("v") ??
            url.pathname.match(/^\/(?:embed|shorts|v)\/([\w-]+)/)?.[1]);
      if (!id || !/^[\w-]{6,}$/.test(id)) return null;
      return {
        url: `https://www.youtube.com/watch?v=${id}`,
        provider: "youtube",
        embedUrl: `https://www.youtube-nocookie.com/embed/${id}`,
      };
    }
    if (["vimeo.com", "player.vimeo.com"].includes(host)) {
      const id = url.pathname.match(/^\/(?:video\/)?(\d+)/)?.[1];
      if (!id) return null;
      return {
        url: `https://vimeo.com/${id}${url.search}`,
        provider: "vimeo",
        embedUrl: `https://player.vimeo.com/video/${id}${url.search}`,
      };
    }
    return {
      url: url.href,
      provider: /\.(?:mp4|webm|ogv|ogg|m3u8)$/i.test(url.pathname) ? "file" : "link",
    };
  } catch {
    return null;
  }
}

/** Only videos declared by the article; never turn every page link into a video. */
export function extractArticleVideos(html: string, pageUrl: string): ArticleVideo[] {
  const videos: ArticleVideo[] = [];
  const seen = new Set<string>();
  const add = (value: unknown) => {
    if (typeof value !== "string") return;
    const video = articleVideo(value, pageUrl);
    if (!video || seen.has(video.url)) return;
    seen.add(video.url);
    videos.push(video);
  };
  const scope =
    html.match(/<article\b[\s\S]*?<\/article>/i)?.[0] ??
    html.match(/<main\b[\s\S]*?<\/main>/i)?.[0] ??
    html.match(
      /<(div|section)\b[^>]*class=["'][^"']*(?:article-body|nota-contenido|body-content|Story__Body)[^"']*["'][^>]*>[\s\S]*?<\/\1>/i,
    )?.[0] ??
    "";
  const withoutAds = scope
    .replace(
      /<(div|section)\b[^>]*(?:class|id)=["'][^"']*(?:related|relacionad|recommend|advert|sponsor|banner)[^"']*["'][^>]*>[\s\S]*?<\/\1>/gi,
      "",
    )
    .replace(/<(?:aside|nav|footer)\b[\s\S]*?<\/(?:aside|nav|footer)>/gi, "");
  for (const match of withoutAds.matchAll(
    /<(iframe|video|source)\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi,
  )) {
    if (/\b(?:ad-|advert|banner|sponsor)/i.test(match[0])) continue;
    add(match[2]);
  }
  for (const match of withoutAds.matchAll(/<a\b[^>]*href=["']([^"']+)["'][^>]*>/gi)) {
    const video = articleVideo(match[1]!, pageUrl);
    if (video && video.provider !== "link") add(match[1]);
  }
  for (const script of html.matchAll(
    /<script\b[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi,
  )) {
    try {
      const visit = (node: unknown) => {
        if (Array.isArray(node)) {
          node.forEach(visit);
          return;
        }
        if (!node || typeof node !== "object") return;
        const data = node as Record<string, unknown>;
        const type = Array.isArray(data["@type"]) ? data["@type"] : [data["@type"]];
        if (type.includes("VideoObject")) add(data.embedUrl ?? data.contentUrl);
        if (data.video) visit(data.video);
        if (data["@graph"]) visit(data["@graph"]);
      };
      visit(JSON.parse(script[1]!));
    } catch {
      /* invalid metadata is not a video */
    }
  }
  return videos;
}
const VIDEO_LINE = /^Video de la fuente: (https:\/\/\S+)$/;
export function articleMedia(content: string, primary?: string | null) {
  const urls: string[] = [];
  const add = (url: string) => {
    if(/^\/api\/public\/media\/[a-f0-9-]{36}$/.test(url)){urls.push(url);return}
    const video = articleVideo(url);
    if (video && !urls.includes(video.url)) urls.push(video.url);
  };
  if (primary) add(primary);
  const paragraphs = content.split(/\n\n+/).filter((paragraph) => {
    const match = paragraph.trim().match(VIDEO_LINE);
    if (!match || !articleVideo(match[1]!)) return true;
    add(match[1]!);
    return false;
  });
  return { content: paragraphs.join("\n\n"), urls };
}
export function appendArticleVideos(content: string, videos: ArticleVideo[]) {
  return [content, ...videos.map((video) => `Video de la fuente: ${video.url}`)].join("\n\n");
}
