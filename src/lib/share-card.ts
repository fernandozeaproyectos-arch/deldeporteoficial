import officialLogo from "@/assets/deldeporte-logo-oficial.webp";
import { crestUrl } from "@/lib/analytics/crests";

/** What a shared picture says. The brand frame around it is always the same. */
export type ShareCard = {
  kicker: string;
  title: string[];
  crests?: string[];
  /** Shirt number, for players. */
  number?: number | null;
  columns?: string[];
  rows: { label: string; values: string[]; bar?: number }[];
  note: string;
  source?: string;
};
export const CARD = { width: 1080, height: 1350 };

async function bitmap(url: string | null) {
  if (!url) return null;
  try {
    const r = await fetch(url);
    return r.ok ? await createImageBitmap(await r.blob()) : null;
  } catch {
    return null;
  }
}
/** Drawn in the visitor's own device: nothing is uploaded. */
export async function drawShareCard(card: ShareCard): Promise<Blob | null> {
  const crests = card.crests?.slice(0, 2) ?? [];
  const [logo, ...images] = await Promise.all([
    bitmap(officialLogo),
    ...crests.map((n) => bitmap(crestUrl(n)?.replace("w=96&h=96", "w=240&h=240") ?? null)),
    document.fonts.load("80px 'Bebas Neue'"), document.fonts.load("600 30px 'Inter Variable'"),
  ]).then((all) => all.slice(0, 1 + crests.length) as (ImageBitmap | null)[]);
  const { width: W, height: H } = CARD, L = 70, R = W - 70;
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d")!;
  const title = "'Bebas Neue', sans-serif", body = "'Inter Variable', sans-serif";
  const put = (text: string, x: number, y: number, size: number, color: string, { max = R - L, align = "left", weight = "", face = body }: { max?: number; align?: CanvasTextAlign; weight?: string; face?: string } = {}) => {
    // Smaller letters instead of squeezed ones.
    let s = size;
    do c.font = `${weight} ${s}px ${face}`; while (c.measureText(text).width > max && (s -= 2) > 18);
    c.fillStyle = color; c.textAlign = align; c.fillText(text, x, y, max);
  };
  const wrap = (text: string, y: number, size: number, color: string) => {
    c.font = `500 ${size}px ${body}`;
    let line = "";
    for (const word of text.split(" ")) {
      if (line && c.measureText(line + " " + word).width > R - L) { put(line, L, y, size, color, { weight: "500" }); y += size * 1.35; line = word; }
      else line = line ? line + " " + word : word;
    }
    put(line, L, y, size, color, { weight: "500" });
    return y + size * 1.35;
  };
  c.fillStyle = "#0E1217"; c.fillRect(0, 0, W, H);
  c.strokeStyle = "rgba(44,53,63,.55)"; c.lineWidth = 1;
  for (let i = 90; i < W; i += 90) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, H); c.stroke(); }
  for (let i = 90; i < H; i += 90) { c.beginPath(); c.moveTo(0, i); c.lineTo(W, i); c.stroke(); }
  c.fillStyle = "#098926"; c.fillRect(0, 0, W, 14);
  // The official logo keeps its own colours, so it always sits on white; its empty margins are left out.
  c.fillStyle = "#FFFFFF"; c.fillRect(0, 14, W, 138);
  if (logo) c.drawImage(logo, 25, 168, 1872, 316, L, 39, 522, 88);
  else put("DELDEPORTE.COM", L, 106, 64, "#098926", { face: title });
  put("ANALYTICS", R, 104, 58, "#098926", { align: "right", face: title });

  const side = images.length ? 170 * images.length + 20 * (images.length - 1) : card.number ? 230 : 0;
  put(card.kicker, L, 209, 32, "#B4BDC6", { weight: "600" });
  card.title.slice(0, 2).forEach((t, i) => {
    put(t, L, 305 + i * 114, 104, "#FFFFFF", { face: title, max: R - L - (side ? side + 30 : 0) });
    if (card.title.length > 1) { c.fillStyle = i ? "#DE9300" : "#098926"; c.fillRect(L, 320 + i * 114, 90, 6); }
  });
  images.forEach((image, i) => {
    const x = R - side + i * 190, y = 232;
    c.fillStyle = "#FFFFFF"; c.beginPath(); c.roundRect(x, y, 170, 170, 22); c.fill();
    if (!image) return put(card.crests![i]!.slice(0, 3).toUpperCase(), x + 85, y + 110, 70, "#0E1217", { align: "center", face: title });
    const k = 138 / Math.max(image.width, image.height);
    c.drawImage(image, x + 85 - (image.width * k) / 2, y + 85 - (image.height * k) / 2, image.width * k, image.height * k);
  });
  if (!images.length && card.number) put(String(card.number), R, 395, 260, "#098926", { align: "right", face: title });

  const top = 480, rows = card.rows.slice(0, 7), n = card.columns?.length ?? 1;
  const center = (i: number) => (n === 1 ? R - 35 : R - 110 - (n - 1 - i) * 230);
  card.columns?.forEach((t, i) => put(t, center(i), top - 18, 26, "#B4BDC6", { align: "center", weight: "700", max: 215 }));
  const step = Math.min(118, (1140 - top) / Math.max(rows.length, 1));
  rows.forEach((r, i) => {
    const y = top + i * step, h = step - 12;
    c.fillStyle = "#171D24"; c.beginPath(); c.roundRect(L, y, R - L, h, 14); c.fill();
    const base = y + h / 2 + (r.bar === undefined ? 12 : 2), room = n === 1 ? 560 : 420;
    put(r.label, L + 30, base, 34, "#FFFFFF", { weight: "650", max: room });
    r.values.forEach((v, k) => put(v, center(k), y + h / 2 + 20, 58, "#FFFFFF", { align: n === 1 ? "right" : "center", face: title, max: n === 1 ? 340 : 215 }));
    if (r.bar !== undefined) {
      const w = 560;
      c.fillStyle = "#2C353F"; c.beginPath(); c.roundRect(L + 30, y + h - 26, w, 10, 5); c.fill();
      c.fillStyle = "#098926"; c.beginPath(); c.roundRect(L + 30, y + h - 26, Math.max(10, (w * Math.min(100, r.bar)) / 100), 10, 5); c.fill();
    }
  });
  let y = wrap(card.note, 1172, 23, "#B4BDC6");
  if (card.source) y = wrap(card.source, y, 20, "#8A929B");
  c.fillStyle = "#098926"; c.fillRect(0, 1254, W, H - 1254);
  put("DELDEPORTE.COM", L, 1324, 62, "#FFFFFF", { face: title });
  put("Descúbrelo gratis", R, 1318, 30, "#FFFFFF", { align: "right", weight: "700" });
  return new Promise((ok) => canvas.toBlob(ok, "image/png"));
}
/** Our own address, marked so the visits it brings can be counted. */
export function shareUrl(path: string, from: string) {
  const url = new URL(path, "https://deldeporte.com");
  url.searchParams.set("utm_source", from);
  url.searchParams.set("utm_medium", "compartir");
  return url.href;
}
