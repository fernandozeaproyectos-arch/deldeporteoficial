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
};

export function promesaCardSvg(c: PromesaCard, format: "post" | "story", logo: string) {
  const W = 1080, H = format === "post" ? 1350 : 1920;
  const story = format === "story";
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
