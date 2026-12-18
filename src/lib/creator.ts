import { social } from "./dispatch-media";
import type { Desk } from "./bureau";
export type Entry = Desk["stories"][number];
export const formats = [
  "Video",
  "Short",
  "Fotografía",
  "Artículo",
  "Entrevista",
  "En vivo",
] as const;
export type Format = (typeof formats)[number];
export const channels = ["TikTok", "YouTube", "Instagram"] as const;
export type Network = (typeof channels)[number];
export const networkKey = { TikTok: "tiktok", YouTube: "youtube", Instagram: "instagram" } as const;
export type Prefill = {
  format: Format;
  section?: "Reportaje" | "Entrevista";
  network?: Network;
  url?: string;
  title?: string;
  description?: string;
};
export function projectFor(d: Desk, slug: string) {
  const list = d.projects.filter((p) => p.bureau === slug);
  return (
    ((slug === "el-kelbys" && list.find((p) => p.slug === "desde-madrid-con-el-kelbys")) || list[0])
      ?.slug || ""
  );
}
export function formatOf(item: Pick<Entry, "kind" | "topic">): string {
  if (item.kind === "Directo") return "En vivo";
  if (item.kind !== "Vídeo") return item.kind;
  return item.topic === "Entrevista" || item.topic === "Short" ? item.topic : "Video";
}
export function stage(item: Pick<Entry, "status" | "feedback">) {
  return item.status === "draft" && item.feedback?.trim() ? "returned" : item.status;
}
export function sourceKey(raw: string) {
  const src = social(raw);
  if (!src || src.name === "TikTok LIVE") return "";
  if (src.name === "YouTube") return "youtube/" + src.embed?.split("/").pop();
  if (src.name === "TikTok") return "tiktok/" + src.url.split("/").pop();
  return src.url;
}
export function tikLive(profile?: string) {
  const link = social((profile || "").replace(/\/$/, "") + "/live");
  return link?.name === "TikTok LIVE" ? link.url : "";
}
export function matchesChannel(raw: string, network: Network, tiktok?: string) {
  const s = social(raw);
  if (!s || s.name !== network) return false;
  if (network === "TikTok" && tikLive(tiktok)) {
    return (
      new URL(s.url).pathname.split("/")[1].toLowerCase() ===
      new URL(tikLive(tiktok)).pathname.split("/")[1].toLowerCase()
    );
  }
  return true;
}
export function duplicate(rows: Entry[], url: string, id?: string) {
  const key = sourceKey(url);
  return (
    !!key &&
    rows.some((s) => s.id !== id && s.kind !== "Directo" && sourceKey(s.video_url || "") === key)
  );
}
