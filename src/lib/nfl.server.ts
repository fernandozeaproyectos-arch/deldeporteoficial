// Datos de la NFL (calendario público de ESPN) y portada propia de las notas: escudos y estrellas.
import { commonsThumb, nflLogo, nflTeam, type NflTeam } from "./nfl";

const TTL = 30 * 60_000;
const ESPN = "https://site.api.espn.com/apis/site/v2/sports/football/nfl/teams";
/** ESPN rechaza las peticiones sin un agente de navegador. */
const HEADERS = { "user-agent": "Mozilla/5.0 DelDeporte" };

export type NflFacts = {
  abbr: string;
  name: string;
  logo: string;
  color: string;
  record: string | null;
  wins: number;
  losses: number;
  streak: number;
  standing: string | null;
  next: { opponent: string; home: boolean; kickoff: string } | null;
};

const facts = new Map<string, { at: number; value: Promise<NflFacts | null> }>();
/** Récord, racha y próximo juego del equipo. Null si ESPN no responde: no se inventa nada. */
export function nflTeamFacts(team: NflTeam): Promise<NflFacts | null> {
  const hit = facts.get(team.abbr);
  if (hit && Date.now() - hit.at < TTL) return hit.value;
  const value = fetch(`${ESPN}/${team.abbr.toLowerCase()}`, { headers: HEADERS, signal: AbortSignal.timeout(2500) })
    .then((r) => (r.ok ? r.json() : null))
    .then((json: any) => {
      const t = json?.team;
      if (!t) return null;
      const rec = t.record?.items?.[0];
      const stat = (n: string) => Number(rec?.stats?.find((s: any) => s.name === n)?.value ?? 0);
      const ev = t.nextEvent?.[0];
      const sides = ev?.competitions?.[0]?.competitors ?? [];
      const me = sides.find((c: any) => c.team?.abbreviation === t.abbreviation);
      const rival = sides.find((c: any) => c.team?.abbreviation !== t.abbreviation);
      const upcoming = ev?.competitions?.[0]?.status?.type?.state === "pre" || (ev?.date && Date.parse(ev.date) > Date.now());
      return {
        abbr: team.abbr,
        name: team.name,
        logo: nflLogo(team.abbr),
        color: /^[0-9a-f]{6}$/i.test(t.color ?? "") ? `#${t.color}` : "#0E1217",
        record: typeof rec?.summary === "string" ? rec.summary : null,
        wins: stat("wins"),
        losses: stat("losses"),
        streak: stat("streak"),
        standing: typeof t.standingSummary === "string" ? t.standingSummary : null,
        next:
          upcoming && me && rival
            ? { opponent: nflTeam(rival.team.abbreviation)?.name ?? rival.team.displayName, home: me.homeAway === "home", kickoff: ev.date }
            : null,
      } satisfies NflFacts;
    })
    .catch(() => null);
  facts.set(team.abbr, { at: Date.now(), value });
  value.then((v) => !v && facts.delete(team.abbr));
  return value;
}

const credits = new Map<string, { author: string; license: string } | null>();
/** Autor y licencia de la foto en Wikimedia Commons, para el crédito de la portada. */
export async function commonsCredit(file: string) {
  if (credits.has(file)) return credits.get(file)!;
  const strip = (h?: string) => (h ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
  try {
    const r = await fetch(
      "https://commons.wikimedia.org/w/api.php?" +
        new URLSearchParams({ action: "query", format: "json", formatversion: "2", prop: "imageinfo", iiprop: "extmetadata", titles: "File:" + file.split("/").pop()!.replace(/_/g, " ") }),
      { headers: { "user-agent": "DelDeporte/1.0 (https://deldeporte.com)" }, signal: AbortSignal.timeout(4000) },
    );
    const m = r.ok ? ((await r.json()) as any).query?.pages?.[0]?.imageinfo?.[0]?.extmetadata : null;
    if (!m) return null;
    const v = { author: strip(m.Artist?.value).slice(0, 60) || "Wikimedia Commons", license: strip(m.LicenseShortName?.value) };
    credits.set(file, v);
    return v;
  } catch {
    return null;
  }
}

/** Texto del crédito: fotos de Commons con autor y licencia; escudos de los equipos. */
export async function nflCoverCredit(teams: NflTeam[]) {
  const parts = await Promise.all(
    teams.map(async (t) => {
      const c = await commonsCredit(t.photo);
      return c ? `${t.star}: ${c.author}${c.license ? ` (${c.license})` : ""}` : `${t.star}: Wikimedia Commons`;
    }),
  );
  return `DelDeporte · Fotos vía Wikimedia Commons — ${parts.join("; ")}`;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export type CoverSide = { team: NflTeam; photo: string | null; logo: string | null; color: string; record: string | null };

/**
 * Portada 1200×675: la estrella de cada equipo a sangre en su mitad, con el color del club,
 * y los dos escudos grandes al centro. Con un solo equipo, la foto ocupa el lado derecho.
 */
export function nflCoverSvg(sides: CoverSide[], isotipo: string) {
  const W = 1200, H = 675;
  const two = sides.length > 1;
  const half = two ? W / 2 : W * 0.62;
  const defs: string[] = [];
  const body: string[] = [`<rect width="${W}" height="${H}" fill="#0B1220"/>`];
  sides.forEach((s, i) => {
    const x = two ? i * half : W - half;
    defs.push(
      `<clipPath id="c${i}"><rect x="${x}" y="0" width="${half}" height="${H}"/></clipPath>`,
      // Color del equipo desde el centro hacia afuera: la foto respira hacia el borde exterior.
      `<linearGradient id="g${i}" x1="${two && i === 1 ? 0 : 1}" x2="${two && i === 1 ? 1 : 0}" y1="0" y2="0"><stop offset="0" stop-color="${s.color}" stop-opacity=".92"/><stop offset=".45" stop-color="${s.color}" stop-opacity=".35"/><stop offset="1" stop-color="${s.color}" stop-opacity="0"/></linearGradient>`,
    );
    body.push(`<rect x="${x}" y="0" width="${half}" height="${H}" fill="${s.color}"/>`);
    if (s.photo)
      body.push(`<image href="${s.photo}" x="${x}" y="0" width="${half}" height="${H}" preserveAspectRatio="xMidYMin slice" clip-path="url(#c${i})"/>`);
    body.push(`<rect x="${x}" y="0" width="${half}" height="${H}" fill="url(#g${i})"/>`);
  });
  defs.push(
    `<linearGradient id="floor" x1="0" x2="0" y1="0" y2="1"><stop offset=".55" stop-color="#0B1220" stop-opacity="0"/><stop offset="1" stop-color="#0B1220" stop-opacity=".9"/></linearGradient>`,
    `<filter id="sh" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="10" stdDeviation="14" flood-color="#000" flood-opacity=".55"/></filter>`,
  );
  body.push(`<rect width="${W}" height="${H}" fill="url(#floor)"/>`);
  const crest = (cx: number, cy: number, r: number, s: CoverSide) =>
    `<g filter="url(#sh)"><circle cx="${cx}" cy="${cy}" r="${r + 10}" fill="#DE9300"/><circle cx="${cx}" cy="${cy}" r="${r}" fill="#FFFFFF"/>` +
    (s.logo
      ? `<image href="${s.logo}" x="${cx - r * 0.78}" y="${cy - r * 0.78}" width="${r * 1.56}" height="${r * 1.56}" preserveAspectRatio="xMidYMid meet"/>`
      : `<text x="${cx}" y="${cy + r * 0.2}" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="${r * 0.6}" fill="#0B1220">${esc(s.team.abbr)}</text>`) +
    `</g>` +
    (s.record
      ? `<rect x="${cx - 70}" y="${cy + r + 22}" width="140" height="44" rx="22" fill="#0B1220" fill-opacity=".85"/><text x="${cx}" y="${cy + r + 52}" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" font-size="24" fill="#FFFFFF">${esc(s.record)}</text>`
      : "");
  if (two) {
    // Escudos juntos al centro y algo abajo: las caras de las estrellas quedan libres en cada mitad.
    body.push(crest(W / 2 - 128, 400, 104, sides[0]!), crest(W / 2 + 128, 400, 104, sides[1]!));
    body.push(`<g filter="url(#sh)"><circle cx="${W / 2}" cy="400" r="40" fill="#0B1220"/><text x="${W / 2}" y="415" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="34" fill="#DE9300">VS</text></g>`);
  } else {
    body.push(crest(W * 0.2, 320, 150, sides[0]!));
  }
  body.push(
    `<rect x="28" y="28" width="56" height="56" rx="10" fill="#FFFFFF"/><image href="${isotipo}" x="32" y="32" width="48" height="48"/>`,
    `<text x="98" y="66" font-family="Arial,sans-serif" font-weight="800" font-size="24" letter-spacing="2" fill="#FFFFFF">DELDEPORTE.COM</text>`,
    `<rect x="${W - 132}" y="32" width="100" height="44" rx="8" fill="#013369"/><text x="${W - 82}" y="63" text-anchor="middle" font-family="Arial Black,Arial,sans-serif" font-weight="900" font-size="26" fill="#FFFFFF">NFL</text>`,
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs.join("")}</defs>${body.join("")}</svg>`;
}

/** Imágenes incrustadas: el conversor a JPEG no descarga recursos externos de un SVG. */
export async function nflCoverSides(teams: NflTeam[]): Promise<CoverSide[]> {
  const { fetchAsDataUrl } = await import("./ig-cover.server");
  const two = teams.length > 1;
  return Promise.all(
    teams.map(async (team) => {
      const [photo, logo, f] = await Promise.all([
        fetchAsDataUrl(commonsThumb(team.photo, 1280), "cover", two ? 600 : 744, 675, 0.25).catch(() => null),
        fetch(`https://wsrv.nl/?url=${encodeURIComponent(nflLogo(team.abbr))}&w=300&h=300&fit=contain&output=png`, { signal: AbortSignal.timeout(10_000) })
          .then(async (r) => (r.ok ? `data:image/png;base64,${Buffer.from(await r.arrayBuffer()).toString("base64")}` : null))
          .catch(() => null),
        nflTeamFacts(team),
      ]);
      return { team, photo, logo, color: f?.color ?? "#0E1217", record: f?.record ?? null };
    }),
  );
}
