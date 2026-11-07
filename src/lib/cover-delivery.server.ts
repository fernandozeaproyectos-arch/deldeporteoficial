import { verifiablePhoto } from "./cover-photo.server";
import type { supabaseAdmin } from "@/integrations/supabase/client.server";
import { imageHash } from "./cover-image";
import { ownCoverPath, hasReadyCover, coverContentType } from "./cover-delivery";
import { fingerprintFromUrl } from "./cover-fingerprint.server";

/** Serve only a photo already assigned to a published story; not an open proxy. */
export async function deliverAssignedCover(
  articleId: string,
  client: typeof supabaseAdmin,
  doFetch: typeof fetch = fetch,
): Promise<Response> {
  const { data: article, error } = await client
    .from("articles")
    .select("id,image_url,image_original_url,image_source_url,image_status,source_url")
    .eq("id", articleId)
    .eq("status", "published")
    .maybeSingle();
  const unavailable = () =>
    new Response("Portada no disponible", {
      status: 404,
      headers: { "cache-control": "no-store" },
    });
  if (error || !article || !hasReadyCover(article)) return unavailable();
  const expected = fingerprintFromUrl(article.image_url!);
  const signal = AbortSignal.timeout(10_000);
  const markForRepair = async () => {
    try {
      await client
        .from("app_secrets")
        .upsert(
          { key: `cover-repair:${articleId}`, value: new Date().toISOString() },
          { onConflict: "key" },
        );
    } catch {
      /* delivering the assigned photo does not depend on the repair cache */
    }
  };
  let failedStored = false;
  for (const url of new Set(
    [article.image_url, article.image_original_url, article.image_source_url].filter(
      (v): v is string => !!v,
    ),
  )) {
    try {
      let bytes: Uint8Array;
      const path = ownCoverPath(url);
      if (path) {
        const { data, error: readError } = await client.storage
          .from("article-images")
          .download(path);
        if (readError || !data) {
          failedStored = true;
          continue;
        }
        bytes = new Uint8Array(await data.arrayBuffer());
      } else {
        const response = await doFetch(url, {
          headers: {
            "user-agent": "Mozilla/5.0 (compatible; DelDeporte/1.0)",
            accept: "image/jpeg,image/png,image/webp;q=0.8",
            ...(article.source_url ? { referer: article.source_url } : {}),
          },
          signal,
        });
        if (!response.ok) {
          failedStored = true;
          continue;
        }
        bytes = new Uint8Array(await response.arrayBuffer());
      }
      if (expected && (await imageHash(bytes)) !== expected.sha256)
        bytes = await verifiablePhoto(url, bytes, null, doFetch, signal);
      const contentType = coverContentType(bytes);
      if (!contentType) {
        failedStored = true;
        continue;
      }
      if (expected && (await imageHash(bytes)) !== expected.sha256) {
        failedStored = true;
        continue;
      }
      if (failedStored) await markForRepair();
      return new Response(bytes as Uint8Array<ArrayBuffer>, {
        headers: {
          "content-type": contentType,
          "cache-control": "public, max-age=300",
          "x-content-type-options": "nosniff",
        },
      });
    } catch {
      failedStored = true;
    }
  }
  await markForRepair();
  return unavailable();
}
