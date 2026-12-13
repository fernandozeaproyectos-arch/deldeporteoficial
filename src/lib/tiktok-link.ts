import { social } from "./dispatch-media";

export function shortTikTok(value: string) {
  return value.match(
    /^https:\/\/(?:(?:vm|vt)\.tiktok\.com\/|(?:www\.|m\.)?tiktok\.com\/t\/)[a-zA-Z0-9_-]{4,100}\/?(?=[?#]|$)/i,
  )?.[0];
}

// Only request known short-link paths. Never fetch arbitrary redirect destinations.
export async function expandTikTok(value: string, request: typeof fetch = fetch) {
  let current = shortTikTok(value);
  const signal = AbortSignal.timeout(6000);
  for (let i = 0; current && i < 3; i++) {
    const response = await request(current, { redirect: "manual", signal });
    await response.body?.cancel();
    const location = response.headers.get("location");
    if (!location || ![301, 302, 303, 307, 308].includes(response.status)) return null;
    const next = new URL(location, current).href;
    const item = social(next);
    if (item?.name === "TikTok" || item?.name === "TikTok LIVE") return item.url;
    current = shortTikTok(next);
  }
  return null;
}
