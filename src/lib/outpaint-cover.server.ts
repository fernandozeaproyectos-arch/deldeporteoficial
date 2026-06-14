import process from "node:process";
import { Buffer } from "node:buffer";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

const BUCKET = "ig-covers";
const GATEWAY_URL = "https://ai.gateway.lovable.dev/v1/images/generations";

export type CoverAspect = "portrait" | "landscape" | "square" | "unknown";

/**
 * Detect aspect of an Instagram CDN image by reading the `stp` token
 * (e.g. p1080x1350 means 1080x1350 → portrait).
 */
export function detectAspectFromUrl(url: string): CoverAspect {
  try {
    const u = new URL(url);
    const stp = u.searchParams.get("stp") || "";
    const m = stp.match(/p(\d+)x(\d+)/);
    if (m) {
      const w = Number(m[1]);
      const h = Number(m[2]);
      if (w && h) {
        if (h > w * 1.05) return "portrait";
        if (w > h * 1.05) return "landscape";
        return "square";
      }
    }
  } catch { /* ignore */ }
  return "unknown";
}

async function fetchImageAsDataUrl(url: string): Promise<string> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`fetch image ${res.status}`);
  const ct = res.headers.get("content-type") || "image/jpeg";
  const buf = Buffer.from(await res.arrayBuffer());
  return `data:${ct};base64,${buf.toString("base64")}`;
}

async function uploadPng(b64: string, key: string): Promise<string> {
  const bytes = Buffer.from(b64, "base64");
  const { error } = await supabaseAdmin.storage
    .from(BUCKET)
    .upload(key, bytes, { contentType: "image/png", upsert: true });
  if (error) throw new Error(`storage upload: ${error.message}`);
  const { data } = supabaseAdmin.storage.from(BUCKET).getPublicUrl(key);
  return data.publicUrl;
}

const OUTPAINT_PROMPT = `Expand this image into a true 16:9 horizontal landscape composition.
- KEEP the original image fully visible and centered, untouched: do NOT crop, distort, recolor, restyle, blur or alter ANY face, person, jersey, logo, number, brand or text already present.
- Extend only the LEFT and RIGHT sides with new pixels that continue the same scene naturally: same lighting, same depth of field, same colors, same camera, same era, same setting (stadium, track, court, studio backdrop, etc.).
- The extensions must look like they were captured in the same photo, not a separate background. Continue grass, crowd, walls, sky, asphalt, court flooring or studio set as appropriate to what is shown.
- No new people, no new logos, no new text, no watermarks, no borders, no frames, no UI overlays.
- Final result must read as a single cohesive horizontal sports photograph, with the original subject preserved exactly and the side extensions invisible as edits.`;

/**
 * Outpaint a (likely portrait) Instagram cover into a 1536x1024 horizontal image
 * via OpenAI gpt-image-2 through Lovable AI Gateway, upload to ig-covers bucket,
 * and return the public URL. Falls back to the original URL on any failure.
 */
export async function outpaintToHorizontal(
  sourceUrl: string,
  storageKey: string,
): Promise<{ url: string; processed: boolean; reason?: string }> {
  const apiKey = process.env.LOVABLE_API_KEY;
  if (!apiKey) return { url: sourceUrl, processed: false, reason: "no_api_key" };

  const aspect = detectAspectFromUrl(sourceUrl);
  if (aspect === "landscape") {
    return { url: sourceUrl, processed: false, reason: "already_landscape" };
  }

  try {
    const dataUrl = await fetchImageAsDataUrl(sourceUrl);

    const res = await fetch(GATEWAY_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: "openai/gpt-image-2",
        prompt: OUTPAINT_PROMPT,
        image: dataUrl,
        size: "1536x1024",
        quality: "high",
        n: 1,
      }),
    });

    if (!res.ok) {
      const body = await res.text();
      console.error("[outpaint] gateway error", res.status, body.slice(0, 500));
      return { url: sourceUrl, processed: false, reason: `gateway_${res.status}` };
    }

    const json = (await res.json()) as { data?: Array<{ b64_json?: string; url?: string }> };
    const first = json.data?.[0];
    let b64 = first?.b64_json;
    if (!b64 && first?.url) {
      const r = await fetch(first.url);
      if (r.ok) b64 = Buffer.from(await r.arrayBuffer()).toString("base64");
    }
    if (!b64) {
      console.error("[outpaint] no image in response");
      return { url: sourceUrl, processed: false, reason: "no_image" };
    }

    const publicUrl = await uploadPng(b64, `${storageKey}.png`);
    return { url: publicUrl, processed: true };
  } catch (e) {
    console.error("[outpaint] failed", e);
    return { url: sourceUrl, processed: false, reason: "exception" };
  }
}