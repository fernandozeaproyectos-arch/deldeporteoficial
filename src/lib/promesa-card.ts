// Pieza de Instagram de la promesa de Kelbys (post 4:5 e historia 9:16), solo vectores y texto.
// Colores de la identidad DelDeporte: verde, azul marino y blanco, con dorado para el objetivo.

const F = "DejaVu Sans, Liberation Sans, Arial, sans-serif";
const NAVY = "#022B63";
const GREEN = "#098926";
const GOLD = "#E0A526";
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const num = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");

export type PromesaCard = {
  n: number;
  goal: number;
  opponent: string | null;
  competition: string | null;
  minute: number | null;
  penalty: boolean;
  photo: string | null; // data URL
  cr7?: string | null; // data URL, foto grande de Cristiano (historia)
  kelbys?: string | null; // data URL, cara de Kelbys (historia)
  credit?: string | null;
};

/** Historia 9:16: Cristiano a sangre arriba, el contador abajo y Kelbys pequeño junto a lo que falta. */
function storySvg(c: PromesaCard, logo: string) {
  const W = 1080, H = 1920, cx = W / 2;
  const left = Math.max(0, c.goal - c.n);
  const done = left === 0;
  const pct = Math.min(1, c.n / c.goal);
  const PH = 1260; // alto de la foto
  const detail = [
    c.opponent ? "vs " + c.opponent : null,
    c.minute != null ? c.minute + "'" + (c.penalty ? " (penalti)" : "") : null,
    c.competition,
  ].filter(Boolean).join("  ·  ");
  const barW = W - 200, barX = 100, barY = 1525;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${NAVY}"/><stop offset="1" stop-color="#01142f"/></linearGradient>
<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#01142f" stop-opacity="0.55"/><stop offset="0.18" stop-color="#01142f" stop-opacity="0"/><stop offset="0.55" stop-color="#01142f" stop-opacity="0"/><stop offset="1" stop-color="#011a3d" stop-opacity="1"/></linearGradient>
<linearGradient id="bar" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#16b34a"/><stop offset="1" stop-color="${done ? GOLD : "#4ade80"}"/></linearGradient>
<linearGradient id="gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff1b8"/><stop offset="1" stop-color="${GOLD}"/></linearGradient>
<clipPath id="kc"><circle cx="190" cy="${1730}" r="78"/></clipPath>
</defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>
${c.cr7 ? `<image href="${c.cr7}" x="0" y="0" width="${W}" height="${PH}" preserveAspectRatio="xMidYMin slice"/>` : ""}
<rect width="${W}" height="${PH + 2}" fill="url(#fade)"/>
<image href="${logo}" x="60" y="70" width="96" height="96"/>
<text x="180" y="112" font-family="${F}" font-size="34" font-weight="800" fill="${GOLD}" letter-spacing="5">LA PROMESA</text>
<text x="180" y="156" font-family="${F}" font-size="34" font-weight="800" fill="#ffffff" letter-spacing="5">DE KELBYS</text>
<text x="${W - 60}" y="${PH - 330}" text-anchor="end" font-family="${F}" font-size="46" font-weight="800" fill="#ffffff">CRISTIANO RONALDO</text>
<text x="${W - 60}" y="${PH - 278}" text-anchor="end" font-family="${F}" font-size="34" font-weight="700" fill="${GOLD}" letter-spacing="2">RUMBO A LOS ${num(c.goal)} GOLES</text>
${c.credit ? `<text x="${W - 30}" y="${PH - 236}" text-anchor="end" font-family="${F}" font-size="18" fill="#ffffff" fill-opacity="0.6">${esc(c.credit)}</text>` : ""}
<text x="${cx}" y="1110" text-anchor="middle" font-family="${F}" font-size="48" font-weight="800" fill="${GOLD}" letter-spacing="4">${done ? "¡LLEGÓ AL 1.000!" : "¡GOL DE CRISTIANO!"}</text>
<text x="${cx}" y="1390" text-anchor="middle" font-family="${F}" font-size="300" font-weight="800" fill="#ffffff">${num(c.n)}</text>
<text x="${cx}" y="1462" text-anchor="middle" font-family="${F}" font-size="44" font-weight="700" fill="#ffffff" fill-opacity="0.8">GOLES DE ${num(c.goal)}</text>
<rect x="${barX}" y="${barY}" width="${barW}" height="26" rx="13" fill="#ffffff" fill-opacity="0.15"/>
<rect x="${barX}" y="${barY}" width="${(barW * pct).toFixed(1)}" height="26" rx="13" fill="url(#bar)"/>
${detail ? `<text x="${cx}" y="${barY + 80}" text-anchor="middle" font-family="${F}" font-size="34" fill="#ffffff" fill-opacity="0.85">${esc(detail)}</text>` : ""}
<circle cx="190" cy="1730" r="86" fill="${GOLD}"/>
${c.kelbys ? `<image href="${c.kelbys}" x="112" y="1652" width="156" height="156" clip-path="url(#kc)" preserveAspectRatio="xMidYMid slice"/>` : `<circle cx="190" cy="1730" r="78" fill="${NAVY}"/><text x="190" y="1745" text-anchor="middle" font-family="${F}" font-size="40" font-weight="800" fill="#fff">K</text>`}
<circle cx="252" cy="1792" r="30" fill="${GOLD}"/>
<text x="252" y="1804" text-anchor="middle" font-family="${F}" font-size="34">✂</text>
${done
    ? `<text x="320" y="1720" font-family="${F}" font-size="64" font-weight="800" fill="url(#gold)">KELBYS SE CORTA</text><text x="320" y="1780" font-family="${F}" font-size="40" font-weight="700" fill="#ffffff">EL PELO</text>`
    : `<text x="320" y="1745" font-family="${F}" font-size="150" font-weight="800" fill="url(#gold)">${num(left)}</text>
<text x="${320 + 95 * String(left).length}" y="1705" font-family="${F}" font-size="44" font-weight="800" fill="${GOLD}">${left === 1 ? "FALTA" : "FALTAN"}</text>
<text x="${320 + 95 * String(left).length}" y="1755" font-family="${F}" font-size="36" font-weight="700" fill="#ffffff">para que Kelbys</text>
<text x="${320 + 95 * String(left).length}" y="1800" font-family="${F}" font-size="36" font-weight="700" fill="#ffffff">se corte el pelo</text>`}
<text x="${cx}" y="${H - 50}" text-anchor="middle" font-family="${F}" font-size="30" font-weight="700" fill="#ffffff" fill-opacity="0.9">deldeporte.com</text>
</svg>`;
}

export function promesaCardSvg(c: PromesaCard, format: "post" | "story", logo: string) {
  if (format === "story") return storySvg(c, logo);
  const W = 1080, H = 1350;
  const story = false as boolean; // el diseño de historia vive en storySvg
  const left = Math.max(0, c.goal - c.n);
  const done = left === 0;
  const pct = Math.min(1, c.n / c.goal);
  const cx = W / 2, cy = story ? 860 : 640, r = story ? 330 : 300;
  const circ = 2 * Math.PI * r;
  const detail = [
    c.opponent ? "vs " + c.opponent : null,
    c.minute != null ? c.minute + "'" + (c.penalty ? " (penalti)" : "") : null,
    c.competition,
  ].filter(Boolean).join("  ·  ");
  const photo = c.photo
    ? `<image href="${c.photo}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid slice" opacity="0.28"/>`
    : "";
  const bottom = story ? 1420 : H - 250;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${NAVY}"/><stop offset="1" stop-color="#01142f"/></linearGradient></defs>
<rect width="${W}" height="${H}" fill="url(#bg)"/>${photo}
<rect width="${W}" height="${H}" fill="${NAVY}" opacity="0.35"/>
<image href="${logo}" x="${cx - 60}" y="${story ? 120 : 60}" width="120" height="120"/>
<text x="${cx}" y="${story ? 320 : 240}" text-anchor="middle" font-family="${F}" font-size="44" font-weight="700" fill="${GOLD}" letter-spacing="6">LA PROMESA DE KELBYS</text>
<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#ffffff" stroke-opacity="0.15" stroke-width="34"/>
<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="${done ? GOLD : GREEN}" stroke-width="34" stroke-linecap="round" stroke-dasharray="${(circ * pct).toFixed(1)} ${circ.toFixed(1)}" transform="rotate(-90 ${cx} ${cy})"/>
<text x="${cx}" y="${cy - 120}" text-anchor="middle" font-family="${F}" font-size="40" font-weight="700" fill="#ffffff">${done ? "¡LLEGÓ!" : "¡GOL DE CRISTIANO!"}</text>
<text x="${cx}" y="${cy + 70}" text-anchor="middle" font-family="${F}" font-size="230" font-weight="800" fill="#ffffff">${num(c.n)}</text>
<text x="${cx}" y="${cy + 150}" text-anchor="middle" font-family="${F}" font-size="48" font-weight="700" fill="${GOLD}">de ${num(c.goal)}</text>
${detail ? `<text x="${cx}" y="${cy + r + 110}" text-anchor="middle" font-family="${F}" font-size="36" fill="#ffffff" fill-opacity="0.85">${esc(detail)}</text>` : ""}
<rect x="80" y="${bottom}" width="${W - 160}" height="${story ? 190 : 150}" rx="28" fill="${done ? GOLD : GREEN}"/>
<text x="${cx}" y="${bottom + (story ? 85 : 70)}" text-anchor="middle" font-family="${F}" font-size="${done ? 50 : 54}" font-weight="800" fill="#ffffff">${done ? "KELBYS SE CORTA EL PELO" : "FALTAN " + num(left) + " GOLES"}</text>
<text x="${cx}" y="${bottom + (story ? 145 : 118)}" text-anchor="middle" font-family="${F}" font-size="32" fill="#ffffff">${done ? "La promesa está cumplida" : "para que Kelbys se corte el pelo"}</text>
<text x="${cx}" y="${H - (story ? 90 : 50)}" text-anchor="middle" font-family="${F}" font-size="30" font-weight="700" fill="#ffffff" fill-opacity="0.9">deldeporte.com</text>
</svg>`;
}
