import { tr } from "@/lib/i18n/core";
import { lp } from "@/lib/i18n/paths";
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
/** A story of the portal: its photograph, headline and signature. */
export type StoryCard = {
  /** Right side of the header, such as "FÚTBOL". */
  section: string;
  label?: string | null;
  headline: string;
  photo: string | null;
  credit?: string;
  author: string;
  date: string;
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
const TITLE = "'Bebas Neue', sans-serif", BODY = "'Inter Variable', sans-serif";
const { width: W, height: H } = CARD, L = 70, R = W - 70;
type PutOptions = { max?: number; align?: CanvasTextAlign; weight?: string; face?: string };

/** Same frame for every picture: official logo, dark grid and green foot with our address. */
async function frame(section: string, invitation: string) {
  const [logo] = await Promise.all([
    bitmap(officialLogo), document.fonts.load("80px 'Bebas Neue'"), document.fonts.load("600 30px 'Inter Variable'"),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext("2d")!;
  const put = (text: string, x: number, y: number, size: number, color: string, { max = R - L, align = "left", weight = "", face = BODY }: PutOptions = {}) => {
    // Smaller letters instead of squeezed ones.
    let s = size;
    do c.font = `${weight} ${s}px ${face}`; while (c.measureText(text).width > max && (s -= 2) > 18);
    c.fillStyle = color; c.textAlign = align; c.fillText(text, x, y, max);
  };
  const lines = (text: string, font: string, max = R - L) => {
    c.font = font;
    const out: string[] = [];
    for (const word of text.split(/\s+/).filter(Boolean)) {
      const last = out.at(-1);
      if (last !== undefined && c.measureText(last + " " + word).width <= max) out[out.length - 1] = last + " " + word;
      else out.push(word);
    }
    return out;
  };
  const wrap = (text: string, y: number, size: number, color: string) => {
    for (const line of lines(text, `500 ${size}px ${BODY}`)) { put(line, L, y, size, color, { weight: "500" }); y += size * 1.35; }
    return y;
  };
  c.fillStyle = "#0E1217"; c.fillRect(0, 0, W, H);
  c.strokeStyle = "rgba(44,53,63,.55)"; c.lineWidth = 1;
  for (let i = 90; i < W; i += 90) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, H); c.stroke(); }
  for (let i = 90; i < H; i += 90) { c.beginPath(); c.moveTo(0, i); c.lineTo(W, i); c.stroke(); }
  c.fillStyle = "#098926"; c.fillRect(0, 0, W, 14);
  // The official logo keeps its own colours, so it always sits on white; its empty margins are left out.
  c.fillStyle = "#FFFFFF"; c.fillRect(0, 14, W, 138);
  if (logo) c.drawImage(logo, 25, 168, 1872, 316, L, 39, 522, 88);
  else put("DELDEPORTE.COM", L, 106, 64, "#098926", { face: TITLE });
  put(section, R, 104, 58, "#098926", { align: "right", face: TITLE, max: 380 });
  c.fillStyle = "#098926"; c.fillRect(0, 1254, W, H - 1254);
  put("DELDEPORTE.COM", L, 1324, 62, "#FFFFFF", { face: TITLE });
  put(invitation, R, 1318, 30, "#FFFFFF", { align: "right", weight: "700" });
  return { c, put, lines, wrap, blob: () => new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/png")) };
}

/** Headline that fills its space: the largest letters that fit, never cut. */
async function drawStoryCard(card: StoryCard): Promise<Blob | null> {
  const [{ c, put, lines, blob }, photo] = await Promise.all([frame(tr(card.section), tr("Lee la nota completa")), bitmap(card.photo)]);
  let top = 152;
  if (photo) {
    const h = 608, k = Math.max(W / photo.width, h / photo.height), w = W / k, cut = h / k;
    c.drawImage(photo, (photo.width - w) / 2, (photo.height - cut) * 0.35, w, cut, 0, top, W, h);
    top += h;
    if (card.credit) {
      c.font = `500 20px ${BODY}`;
      const text = `Foto: ${card.credit}`, width = Math.min(c.measureText(text).width, 700);
      c.fillStyle = "rgba(14,18,23,.78)"; c.fillRect(W - width - 32, top - 40, width + 32, 40);
      put(text, W - 16, top - 13, 20, "#FFFFFF", { align: "right", weight: "500", max: 700 });
    }
  }
  c.fillStyle = "#DE9300"; c.fillRect(0, top, W, 8);
  top += 8;
  if (card.label) {
    c.font = `700 26px ${BODY}`;
    const width = c.measureText(card.label).width + 36;
    c.fillStyle = "#098926"; c.fillRect(L, top + 32, width, 48);
    put(card.label, L + 18, top + 65, 26, "#FFFFFF", { weight: "700" });
    top += 80;
  }
  const bottom = 1186, room = bottom - 56 - (top + 24);
  let size = photo ? 104 : 150, text: string[];
  do text = lines(card.headline, `${size}px ${TITLE}`); while ((text.length * size * 1.02 > room || text.some((line) => c.measureText(line).width > R - L)) && (size -= 2) > 30);
  let y = top + 24 + Math.max(0, (room - text.length * size * 1.02) / 2) + size * 0.86;
  for (const line of text) { put(line, L, y, size, "#FFFFFF", { face: TITLE }); y += size * 1.02; }
  put(tr("Por {0}", [card.author]), L, bottom + 22, 32, "#FFFFFF", { weight: "700", max: 600 });
  put(card.date, R, bottom + 22, 28, "#B4BDC6", { align: "right", weight: "500", max: 320 });
  return blob();
}

/** Drawn in the visitor's own device: nothing is uploaded. */
export async function drawShareCard(card: ShareCard | StoryCard): Promise<Blob | null> {
  if ("headline" in card) return drawStoryCard(card);
  const crests = card.crests?.slice(0, 2) ?? [];
  const [{ c, put, wrap, blob }, ...images] = await Promise.all([
    frame("ANALYTICS", tr("Descúbrelo gratis")),
    ...crests.map((n) => bitmap(crestUrl(n)?.replace("w=96&h=96", "w=240&h=240") ?? null)),
  ]);

  const side = images.length ? 170 * images.length + 20 * (images.length - 1) : card.number ? 230 : 0;
  put(card.kicker, L, 209, 32, "#B4BDC6", { weight: "600" });
  card.title.slice(0, 2).forEach((t, i) => {
    put(t, L, 305 + i * 114, 104, "#FFFFFF", { face: TITLE, max: R - L - (side ? side + 30 : 0) });
    if (card.title.length > 1) { c.fillStyle = i ? "#DE9300" : "#098926"; c.fillRect(L, 320 + i * 114, 90, 6); }
  });
  images.forEach((image, i) => {
    const x = R - side + i * 190, y = 232;
    c.fillStyle = "#FFFFFF"; c.beginPath(); c.roundRect(x, y, 170, 170, 22); c.fill();
    if (!image) return put(card.crests![i]!.slice(0, 3).toUpperCase(), x + 85, y + 110, 70, "#0E1217", { align: "center", face: TITLE });
    const k = 138 / Math.max(image.width, image.height);
    c.drawImage(image, x + 85 - (image.width * k) / 2, y + 85 - (image.height * k) / 2, image.width * k, image.height * k);
  });
  if (!images.length && card.number) put(String(card.number), R, 395, 260, "#098926", { align: "right", face: TITLE });

  const top = 480, rows = card.rows.slice(0, 7), n = card.columns?.length ?? 1;
  const center = (i: number) => (n === 1 ? R - 35 : R - 110 - (n - 1 - i) * 230);
  card.columns?.forEach((t, i) => put(t, center(i), top - 18, 26, "#B4BDC6", { align: "center", weight: "700", max: 215 }));
  // Few rows grow to use the whole picture instead of leaving it half empty.
  const step = Math.min(165, (1140 - top) / Math.max(rows.length, 1)), big = Math.min(1.35, Math.max(1, step / 118));
  rows.forEach((r, i) => {
    const y = top + i * step, h = step - 12;
    c.fillStyle = "#171D24"; c.beginPath(); c.roundRect(L, y, R - L, h, 14); c.fill();
    const base = y + h / 2 + (r.bar === undefined ? 12 : 2), room = n === 1 ? 560 : 420;
    put(r.label, L + 30, base, 34 * big, "#FFFFFF", { weight: "650", max: room });
    r.values.forEach((v, k) => put(v, center(k), y + h / 2 + 20 * big, 58 * big, "#FFFFFF", { align: n === 1 ? "right" : "center", face: TITLE, max: n === 1 ? 340 : 215 }));
    if (r.bar !== undefined) {
      const w = 560;
      c.fillStyle = "#2C353F"; c.beginPath(); c.roundRect(L + 30, y + h - 26, w, 10, 5); c.fill();
      c.fillStyle = "#098926"; c.beginPath(); c.roundRect(L + 30, y + h - 26, Math.max(10, (w * Math.min(100, r.bar)) / 100), 10, 5); c.fill();
    }
  });
  let y = wrap(card.note, 1172, 23, "#B4BDC6");
  if (card.source) y = wrap(card.source, y, 20, "#8A929B");
  return blob();
}
/** Our own address, marked so the visits it brings can be counted. */
export function shareUrl(path: string, from: string) {
  const url = new URL(lp(path), "https://deldeporte.com");
  url.searchParams.set("utm_source", from);
  url.searchParams.set("utm_medium", "compartir");
  return url.href;
}
