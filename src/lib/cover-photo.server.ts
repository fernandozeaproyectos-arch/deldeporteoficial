import { imageDimensions } from "./cover-image";
/** Re-encode the same source photo using the image service already used by OG
 * and Instagram. No search, stock photo, cropping or generated illustration. */
export async function verifiablePhoto(
  url: string,
  bytes: Uint8Array,
  contentType: string | null,
  doFetch: typeof fetch = fetch,
  signal?: AbortSignal,
): Promise<Uint8Array> {
  const type = imageDimensions(bytes)?.type;
  if (type === "jpeg" || type === "png") return bytes;
  if (type !== "webp" && !/^image\/(?:webp|avif|heic|heif)/i.test(contentType ?? "")) return bytes;
  const converted = await doFetch(
    `https://wsrv.nl/?url=${encodeURIComponent(url.replace(/^https?:\/\//, ""))}&output=jpg&q=92`,
    {
      headers: { accept: "image/jpeg" },
      signal: signal
        ? AbortSignal.any([signal, AbortSignal.timeout(6000)])
        : AbortSignal.timeout(6000),
    },
  );
  if (!converted.ok)
    throw new Error("No se pudo obtener una versión verificable de la fotografía original.");
  const result = new Uint8Array(await converted.arrayBuffer());
  if (!["jpeg", "png"].includes(imageDimensions(result)?.type ?? ""))
    throw new Error("La conversión no entregó una fotografía verificable.");
  return result;
}
