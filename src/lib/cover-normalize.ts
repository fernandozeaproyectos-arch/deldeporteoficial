// Prepara la portada en el navegador antes de subirla: JPG de 2400 px como máximo.
// Así el servidor siempre puede leerla y compararla (las fotos de móvil de 12 MP o más,
// WEBP o AVIF fallaban al verificarse). Los GIF se suben tal cual.
export const COVER_MAX_SIDE = 2400;

export function coverTargetSize(width: number, height: number, max = COVER_MAX_SIDE) {
  const k = Math.min(1, max / Math.max(width, height));
  return { width: Math.max(1, Math.round(width * k)), height: Math.max(1, Math.round(height * k)) };
}

export async function normalizeCoverFile(file: File): Promise<File> {
  if (typeof document === "undefined" || file.type === "image/gif") return file;
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const { width, height } = coverTargetSize(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = width; canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#ffffff"; // PNG con transparencia: fondo blanco en lugar de negro
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    const blob: Blob | null = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file; // formato que el navegador no abre: se sube el original
  } finally {
    URL.revokeObjectURL(url);
  }
}
