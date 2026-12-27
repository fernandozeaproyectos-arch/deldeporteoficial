import { decode as decodeJpeg } from "jpeg-js";
import { decode as decodePng, convertIndexedToRgb } from "fast-png";
import { imageHash, imageDimensions } from "./cover-image";

export interface CoverFingerprint {
  sha256: string;
  visual: string[];
}
export function visualDistance(a: string, b: string): number {
  if (!/^[0-9a-f]{16}$/.test(a) || !/^[0-9a-f]{16}$/.test(b)) return 64;
  return (
    differentBits(parseInt(a.slice(0, 8), 16) ^ parseInt(b.slice(0, 8), 16)) +
    differentBits(parseInt(a.slice(8), 16) ^ parseInt(b.slice(8), 16))
  );
}
/** Bits set in a 32-bit number, without walking them one by one. */
function differentBits(n: number): number {
  n -= (n >>> 1) & 0x55555555;
  n = (n & 0x33333333) + ((n >>> 2) & 0x33333333);
  return Math.imul((n + (n >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24;
}
export function visuallyRepeated(a: CoverFingerprint, b: CoverFingerprint): boolean {
  return (
    a.sha256 === b.sha256 || a.visual.some((x) => b.visual.some((y) => visualDistance(x, y) <= 6))
  );
}
/** Decode pixels instead of comparing filenames. Mirror and modest crop variants
 * also share a visual signature; metadata and JPEG quality are not identities. */
export async function coverFingerprint(bytes: Uint8Array): Promise<CoverFingerprint> {
  const dimensions = imageDimensions(bytes);
  if (
    !dimensions ||
    dimensions.width * dimensions.height > 12_000_000 ||
    bytes.length > 12 * 1024 * 1024
  )
    throw new Error("Fotografía demasiado grande para verificar sus píxeles.");
  let width: number,
    height: number,
    channels: number,
    depth = 8;
  let pixels: Uint8Array | Uint8ClampedArray | Uint16Array;
  if (dimensions.type === "jpeg") {
    const decoded = decodeJpeg(bytes, {
      useTArray: true,
      formatAsRGBA: true,
      maxResolutionInMP: 12,
      maxMemoryUsageInMB: 96,
    });
    ({ width, height } = decoded);
    channels = 4;
    pixels = decoded.data;
  } else if (dimensions.type === "png") {
    const decoded = decodePng(bytes);
    ({ width, height, channels, depth } = decoded);
    pixels = decoded.data;
    if (decoded.palette) {
      pixels = convertIndexedToRgb(decoded);
      channels = decoded.palette[0]!.length;
      depth = 8;
    }
  } else
    throw new Error(
      "Se necesita una versión JPEG o PNG para verificar la exclusividad visual de esta fotografía.",
    );
  const data = new Uint8Array(96 * 64);
  const scale = depth === 16 ? 257 : 1;
  for (let y = 0; y < 64; y++)
    for (let x = 0; x < 96; x++) {
      const sx = Math.min(width - 1, Math.floor(((x + 0.5) * width) / 96));
      const sy = Math.min(height - 1, Math.floor(((y + 0.5) * height) / 64));
      if (depth < 8) {
        const stride = Math.ceil((width * depth) / 8);
        const shift = 8 - depth - ((sx * depth) % 8);
        data[y * 96 + x] =
          (((pixels[sy * stride + Math.floor((sx * depth) / 8)]! >> shift) & ((1 << depth) - 1)) *
            255) /
          ((1 << depth) - 1);
        continue;
      }
      const offset = (sy * width + sx) * channels;
      const red = pixels[offset]! / scale;
      const green = channels < 3 ? red : pixels[offset + 1]! / scale;
      const blue = channels < 3 ? red : pixels[offset + 2]! / scale;
      const alpha =
        channels === 2 || channels === 4 ? pixels[offset + channels - 1]! / scale / 255 : 1;
      data[y * 96 + x] = (red * 0.299 + green * 0.587 + blue * 0.114) * alpha + 255 * (1 - alpha);
    }
  const info = { width: 96, height: 64, channels: 1 };
  let min = 255,
    max = 0;
  for (const v of data) {
    min = Math.min(min, v);
    max = Math.max(max, v);
  }
  if (max - min < 16) throw new Error("Imagen plana sin detalle fotográfico suficiente.");
  const visual: string[] = [];
  for (const crop of [1, 0.9, 0.8]) {
    const width = info.width * crop,
      height = info.height * crop;
    const left = (info.width - width) / 2,
      top = (info.height - height) / 2;
    const rows: number[][] = [];
    for (let y = 0; y < 8; y++) {
      const row: number[] = [];
      for (let x = 0; x < 9; x++) {
        let sum = 0,
          pixels = 0;
        for (
          let py = Math.floor(top + (y * height) / 8);
          py < Math.floor(top + ((y + 1) * height) / 8);
          py++
        ) {
          for (
            let px = Math.floor(left + (x * width) / 9);
            px < Math.floor(left + ((x + 1) * width) / 9);
            px++
          ) {
            sum += data[(py * info.width + px) * info.channels]!;
            pixels++;
          }
        }
        row.push(sum / Math.max(1, pixels));
      }
      rows.push(row);
    }
    const hash = (mirror: boolean) => {
      let bits = 0n;
      for (const original of rows) {
        const row = mirror ? [...original].reverse() : original;
        for (let i = 0; i < 8; i++) bits = (bits << 1n) | (row[i]! > row[i + 1]! ? 1n : 0n);
      }
      return bits.toString(16).padStart(16, "0");
    };
    visual.push([hash(false), hash(true)].sort()[0]!);
  }
  return { sha256: await imageHash(bytes), visual: [...new Set(visual)] };
}
export function fingerprintFromUrl(url: string): CoverFingerprint | null {
  let path: string;
  try {
    const u = new URL(url);
    path = u.searchParams.get("path") ?? u.pathname;
  } catch {
    return null;
  }
  const sha256 = path.match(/-s([a-f0-9]{64})-/)?.[1];
  const visual = [...path.matchAll(/-p([a-f0-9]{16})(?=[-.])/g)].map((m) => m[1]!);
  return sha256 && visual.length ? { sha256, visual } : null;
}
export function fingerprintSuffix(fingerprint: CoverFingerprint) {
  return `s${fingerprint.sha256}${fingerprint.visual.map((hash) => `-p${hash}`).join("")}`;
}
