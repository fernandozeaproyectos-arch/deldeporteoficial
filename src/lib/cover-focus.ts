// Punto de interés de la portada. Se guarda en `cover_fit` como "focus:X,Y" (porcentajes),
// así no hace falta migración: los demás valores ("cover", "blur-frame") siguen igual.
export const DEFAULT_COVER_POSITION = "50% 35%";

export type Focus = { x: number; y: number };

const clampPct = (n: number) => Math.max(0, Math.min(100, Math.round(n)));

export function formatFocus(f: Focus): string {
  return `focus:${clampPct(f.x)},${clampPct(f.y)}`;
}

export function parseFocus(fit?: string | null): Focus | null {
  const m = /^focus:(\d{1,3}),(\d{1,3})$/.exec(String(fit ?? "").trim());
  if (!m) return null;
  return { x: clampPct(Number(m[1])), y: clampPct(Number(m[2])) };
}

/** object-position para cualquier recorte (16:9, vertical, cuadrado): el punto siempre queda a la vista. */
export function coverPosition(fit?: string | null): string {
  const f = parseFocus(fit);
  return f ? `${f.x}% ${f.y}%` : DEFAULT_COVER_POSITION;
}

/**
 * Detecta el punto de interés sobre píxeles RGBA reducidos (≈128 px).
 * Prioriza caras y piel (deportistas), y si no hay, las zonas con más detalle,
 * ignorando bordes y la franja inferior donde suelen ir marcas de agua o rótulos.
 */
export function detectFocusFromPixels(data: Uint8ClampedArray | number[], w: number, h: number): Focus {
  const n = w * h;
  if (!w || !h || data.length < n * 4) return { x: 50, y: 35 };
  const luma = new Float32Array(n);
  const skin = new Uint8Array(n);
  const plain = new Float32Array(n); // césped, follaje o cielo: textura que no es el protagonista
  for (let i = 0; i < n; i++) {
    const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
    const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
    luma[i] = y;
    plain[i] = (g > r + 12 && g > b + 4) || (b > r + 25 && b > g && y > 110) ? 0.25 : 1;
    skin[i] = y > 45 && cb >= 77 && cb <= 127 && cr >= 137 && cr <= 173 && r > g && r > b ? 1 : 0;
  }
  // Suavizado 3x3 para que hojas y ruido fino no parezcan detalle importante.
  const soft = new Float32Array(n);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let t = 0, c = 0;
    for (let j = -1; j <= 1; j++) for (let k = -1; k <= 1; k++) {
      const yy = y + j, xx = x + k;
      if (yy >= 0 && yy < h && xx >= 0 && xx < w) { t += luma[yy * w + xx]; c++; }
    }
    soft[y * w + x] = t / c;
  }
  const bx = Math.max(1, Math.round(w * 0.03)), by = Math.max(1, Math.round(h * 0.03));
  const bottom = Math.round(h * 0.88);
  const score = new Float32Array(n);
  let skinCount = 0;
  for (let y = by; y < h - by; y++) {
    for (let x = bx; x < w - bx; x++) {
      const i = y * w + x;
      const gx = soft[i + 1] - soft[i - 1];
      const gy = soft[i + w] - soft[i - w];
      const edge = Math.min(255, Math.abs(gx) + Math.abs(gy));
      const dx = x / w - 0.5, dy = y / h - 0.42;
      const prior = 1 - 0.9 * (dx * dx + dy * dy);
      const low = y >= bottom ? 0.35 : 1;
      if (skin[i]) skinCount++;
      score[i] = (edge * 2 * plain[i] + skin[i] * 160) * prior * low;
    }
  }
  // Umbral: el 15 % de píxeles con más puntuación.
  const sorted = Array.from(score).filter((s) => s > 0).sort((a, b) => b - a);
  if (!sorted.length) return { x: 50, y: 35 };
  const cut = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.15))];
  let sx = 0, sy = 0, sw = 0;
  const useSkin = skinCount > n * 0.004;
  for (let y = by; y < h - by; y++) {
    for (let x = bx; x < w - bx; x++) {
      const i = y * w + x;
      const s = score[i];
      if (s < cut) continue;
      const wgt = useSkin && skin[i] ? s * 3 : s;
      sx += x * wgt; sy += y * wgt; sw += wgt;
    }
  }
  if (!sw) return { x: 50, y: 35 };
  let fx = (sx / sw / w) * 100;
  let fy = (sy / sw / h) * 100;
  if (useSkin) fy -= 6; // aire sobre la cabeza
  return { x: clampPct(fx), y: clampPct(fy) };
}

/** En el navegador: lee la imagen (archivo local u otra del mismo origen) y calcula el punto. */
export async function detectFocus(src: string): Promise<Focus | null> {
  if (typeof document === "undefined") return null;
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    await img.decode();
    const max = 128;
    const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(8, Math.round(img.naturalWidth * k));
    const h = Math.max(8, Math.round(img.naturalHeight * k));
    const canvas = document.createElement("canvas");
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    return detectFocusFromPixels(ctx.getImageData(0, 0, w, h).data, w, h);
  } catch {
    return null;
  }
}
