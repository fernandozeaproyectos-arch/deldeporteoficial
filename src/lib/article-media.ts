// Subidas desde el editor de noticias: imágenes al bucket article-images (servidas
// por /api/public/article-image) y vídeos al bucket público article-videos.
import { supabase } from "@/integrations/supabase/client";
import { transfer } from "@/lib/resumable";

const IMAGE_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  avif: "image/avif",
  gif: "image/gif",
};
const VIDEO_TYPES: Record<string, string> = {
  mp4: "video/mp4",
  mov: "video/quicktime",
  webm: "video/webm",
};
export const MAX_IMAGE = 20 * 1024 * 1024;
export const MAX_VIDEO = 1024 * 1024 * 1024;

const extOf = (f: File) => f.name.split(".").pop()?.toLowerCase() ?? "";

export function mediaKind(file: File): "image" | "video" | null {
  if (/^image\/(jpeg|png|webp|avif|gif)$/.test(file.type) || IMAGE_TYPES[extOf(file)])
    return "image";
  if (/^video\/(mp4|quicktime|webm)$/.test(file.type) || VIDEO_TYPES[extOf(file)]) return "video";
  return null;
}

export async function uploadArticleImage(file: File): Promise<string> {
  if (file.size > MAX_IMAGE) throw Error("La imagen supera el límite de 20 MB.");
  const contentType = /^image\/(jpeg|png|webp|avif|gif)$/.test(file.type)
    ? file.type
    : IMAGE_TYPES[extOf(file)];
  if (!contentType) throw Error("Formato no soportado. Usa JPG, PNG, WEBP, AVIF o GIF.");
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user)
    throw Error("Tu sesión venció. Vuelve a iniciar sesión para subir imágenes.");
  const extension = contentType === "image/jpeg" ? "jpg" : contentType.split("/")[1];
  const path = `${auth.user.id}/${Date.now()}-${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage
    .from("article-images")
    .upload(path, file, { contentType, cacheControl: "31536000", upsert: false });
  if (error) throw Error(error.message);
  return `https://www.deldeporte.com/api/public/article-image?path=${encodeURIComponent(path)}`;
}

type Grant = (data: {
  size: number;
  ext: "mp4" | "mov" | "webm";
  path?: string;
}) => Promise<{ signature: string; path: string; endpoint: string; url: string }>;

/** Subida reanudable por partes, con progreso de 0 a 100. Devuelve la URL pública. */
export async function uploadArticleVideo(
  file: File,
  grant: Grant,
  progress: (n: number) => void,
): Promise<string> {
  if (file.size > MAX_VIDEO) throw Error("El vídeo supera el límite de 1 GB.");
  const ext = (
    VIDEO_TYPES[extOf(file)]
      ? extOf(file)
      : file.type === "video/quicktime"
        ? "mov"
        : file.type === "video/webm"
          ? "webm"
          : "mp4"
  ) as "mp4" | "mov" | "webm";
  let path: string | undefined;
  let url = "";
  await transfer(
    file,
    { id: crypto.randomUUID() },
    async () => {
      const g = await grant({ size: file.size, ext, path });
      path = g.path;
      url = g.url;
      return g;
    },
    () => {},
    progress,
    { bucket: "article-videos", type: VIDEO_TYPES[ext] },
  );
  return url;
}
