// Miniatura de un vídeo del cuerpo de la nota: un fotograma en JPG, sacado en el navegador.
/** Segundo del que se toma el fotograma: 1 s, o el 10 % si el vídeo es muy corto. */
export function posterTime(duration: number): number {
  if (!Number.isFinite(duration) || duration <= 0) return 0.5;
  return Math.min(1, Math.max(0.1, duration * 0.1));
}

export async function videoFrameFile(file: File, max = 1280): Promise<File | null> {
  if (typeof document === "undefined") return null;
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  video.src = url;
  try {
    await new Promise<void>((ok, fail) => {
      video.onloadedmetadata = () => ok();
      video.onerror = () => fail(new Error("vídeo ilegible"));
      setTimeout(() => fail(new Error("tiempo agotado")), 15000);
    });
    await new Promise<void>((ok, fail) => {
      video.onseeked = () => ok();
      video.onerror = () => fail(new Error("vídeo ilegible"));
      setTimeout(() => fail(new Error("tiempo agotado")), 15000);
      video.currentTime = posterTime(video.duration);
    });
    const k = Math.min(1, max / Math.max(video.videoWidth, video.videoHeight));
    const w = Math.max(1, Math.round(video.videoWidth * k));
    const h = Math.max(1, Math.round(video.videoHeight * k));
    if (!w || !h) return null;
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    canvas.getContext("2d")?.drawImage(video, 0, 0, w, h);
    const blob: Blob | null = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return blob ? new File([blob], "miniatura.jpg", { type: "image/jpeg" }) : null;
  } catch {
    return null;
  } finally {
    video.removeAttribute("src");
    URL.revokeObjectURL(url);
  }
}
