import { decode, encode } from "jpeg-js";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";

type Db = SupabaseClient<Database>;
export const PHOTO_LIMIT = 5 * 1024 * 1024;

export function cleanPhoto(base64: string) {
  const raw = Buffer.from(base64, "base64");
  if (raw.length < 4 || raw.length > PHOTO_LIMIT || raw.toString("base64") !== base64 ||
      raw.readUInt16BE(0) !== 0xffd8 || raw.readUInt16BE(raw.length - 2) !== 0xffd9) {
    throw new Error("Se requiere una imagen JPEG de hasta 5 MiB");
  }
  try {
    const { width, height, data } = decode(raw, {
      useTArray: true, tolerantDecoding: false, maxResolutionInMP: 4, maxMemoryUsageInMB: 48,
    });
    if (!width || !height || width > 4096 || height > 4096) throw new Error();
    // Encode pixels only, without client metadata, comments or filenames.
    const result = encode({ width, height, data }, 88).data;
    if (result.length <= PHOTO_LIMIT) return result;
  } catch { /* Report no internal decoder information. */ }
  throw new Error("JPEG inválido o superior a 4 megapíxeles");
}

export async function savePrivatePhoto(user: Db, admin: Db, userId: string, article: string | null, base64: string) {
  const bytes = cleanPhoto(base64);
  const id = crypto.randomUUID();
  const path = userId + "/" + id + ".jpg";
  const bucket = admin.storage.from("editorial-private");
  const { error } = await bucket.upload(path, bytes, { contentType: "image/jpeg", upsert: false });
  if (error) throw new Error("La foto no pudo guardarse");
  const linked = await user.rpc("change_editorial_photo", { p_article: article as string, p_photo: id, p_remove: false });
  if (linked.error) {
    await bucket.remove([path]);
    throw new Error("Sin permiso, borrador cerrado o límite alcanzado");
  }
  return { id };
}
