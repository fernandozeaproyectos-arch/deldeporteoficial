export const streamStates = ["Programada", "En vivo", "Finalizada", "Cancelada"] as const;
export function activeLive(row: any, now = Date.now()) {
  return (
    row.stream === "En vivo" &&
    row.confirmed === true &&
    Date.parse(row.begins) <= now &&
    now < Date.parse(row.ends_at)
  );
}
export const localAsset = (url: string) => /^\/api\/public\/media\/[0-9a-f-]{36}$/.test(url);
export function social(raw: string) {
  try {
    const url = new URL(raw.trim());
    if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
    const host = url.hostname.replace(/^(www|m)\./, ""),
      path = url.pathname.replace(/\/$/, "");
    if (["youtube.com", "youtu.be"].includes(host)) {
      const id =
        host === "youtu.be"
          ? path.slice(1)
          : path === "/watch"
            ? url.searchParams.get("v")
            : path.match(/^\/(?:shorts|live|embed)\/([\w-]+)$/)?.[1];
      if (!id || !/^[-\w]{11}$/.test(id)) return null;
      const vertical = path.startsWith("/shorts/");
      return {
        name: "YouTube",
        vertical,
        url: "https://www.youtube.com/" + (vertical ? "shorts/" : "watch?v=") + id,
        embed: "https://www.youtube-nocookie.com/embed/" + id,
      };
    }
    if (host === "tiktok.com") {
      const match = path.match(/^\/@[\w.]+\/(?:video\/(\d+)|live)$/);
      if (match)
        return {
          name: match[1] ? "TikTok" : "TikTok LIVE",
          vertical: true,
          url: "https://www.tiktok.com" + path,
          embed: match[1] ? "https://www.tiktok.com/player/v1/" + match[1] : null,
        };
    }
    if (host === "instagram.com" && /^\/reel\/[\w-]+$/.test(path))
      return {
        name: "Instagram",
        vertical: true,
        url: "https://www.instagram.com" + path + "/",
        embed: "https://www.instagram.com" + path + "/embed/",
      };
  } catch {}
  return null;
}
export function sizeLimits(mb = 2000, seconds = 3600) {
  if (
    !Number.isInteger(mb) ||
    mb < 1 ||
    mb > 2000 ||
    !Number.isInteger(seconds) ||
    seconds < 1 ||
    seconds > 3600
  )
    throw Error("Límites de vídeo inválidos");
  return { bytes: mb * 1_000_000, seconds };
}
