import { useState } from "react";
import { LEAGUE_SLUGS } from "@/lib/analytics/leagues";
import { Calculator, Download, Link2, Share2 } from "lucide-react";
import type { Analysis } from "@/lib/analytics/football";
import type { Market, MarketGroup } from "@/lib/analytics/markets";
import { day, fmt, heat } from "@/lib/analytics/format";
import { crestUrl } from "@/lib/analytics/crests";
import { Club, TeamCrest } from "./Club";
import { impliedProbability } from "@/lib/analytics/odds";

const field =
  "mt-1.5 w-full min-w-0 rounded-xl border border-analytics-line bg-analytics-panel-strong px-3 py-3 text-base font-semibold text-analytics-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-gold sm:text-sm";
const GROUPS: MarketGroup[] = ["Goles", "Resultado", "Equipo", "Descanso"];
const pct = (value: number | null) => (value === null ? "—" : `${fmt(value)}%`);
type Sides = { data: Analysis; nameA: string; nameB: string };

export function MarketTable({ data, nameA, nameB }: Sides) {
  const [group, setGroup] = useState<MarketGroup>("Goles");
  if (!data.markets?.length || !data.a?.summary.sample || !data.b?.summary.sample) return null;
  const rows = data.markets.filter((m) => m.group === group);
  const sample = Math.min(data.a.summary.sample, data.b.summary.sample);
  return (
    <section className="mt-6" aria-labelledby="lines-title">
      <h3 id="lines-title" className="font-display text-2xl font-normal tracking-wide">
        Mercados
      </h3>
      <p className="text-xs text-analytics-muted">
        En cuántos partidos ya jugados se cumplió cada mercado, comparado con el promedio de la
        competición.
      </p>
      <div
        className="mt-3 grid grid-cols-4 gap-1 rounded-xl border border-analytics-line p-1"
        role="group"
        aria-label="Tipo de mercado"
      >
        {GROUPS.map((g) => (
          <button
            key={g}
            type="button"
            aria-pressed={group === g}
            onClick={() => setGroup(g)}
            className={`min-h-10 rounded-lg px-1 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-analytics-gold sm:text-sm ${group === g ? "bg-analytics-signal text-analytics-signal-ink" : "text-analytics-muted hover:bg-analytics-panel-strong"}`}
          >
            {g}
          </button>
        ))}
      </div>
      <table className="mt-3 w-full table-fixed border-separate border-spacing-1 text-center text-xs tabular-nums sm:text-sm">
        <thead>
          <tr className="align-bottom">
            <th scope="col" className="w-[29%] text-left font-semibold text-analytics-muted">
              Mercado
            </th>
            {[nameA, nameB].map((name, i) => (
              <th
                key={i}
                scope="col"
                className={`break-words border-b-4 px-1 pb-1 font-bold ${i ? "border-analytics-gold" : "border-analytics-signal"}`}
              >
                <TeamCrest name={name} className="mx-auto mb-1 size-8" />
                {name}
              </th>
            ))}
            <th scope="col" className="w-[19%] border-b-4 border-analytics-line pb-1 font-bold">
              Liga
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((m) => (
            <tr key={m.id}>
              <th scope="row" className="py-2 text-left font-semibold">
                {m.label}
              </th>
              {[m.a, m.b].map((t, i) => (
                <td key={i} className="analytics-cell rounded-md py-2" style={heat(t.rate ?? 0)}>
                  <strong>{pct(t.rate)}</strong>{" "}
                  <span className="block text-[11px] sm:inline">
                    {t.of ? `${t.hits} de ${t.of}` : "sin dato"}
                  </span>
                </td>
              ))}
              <td className="rounded-md bg-analytics-panel-strong py-2 font-semibold">
                {m.leagueA === m.leagueB ? (
                  pct(m.leagueA)
                ) : (
                  <>
                    A {pct(m.leagueA)}
                    <span className="block">B {pct(m.leagueB)}</span>
                  </>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-analytics-muted">
        {group === "Descanso" && "Solo cuentan partidos con marcador al descanso confirmado. "}
        Con {sample} partidos, uno solo mueve {fmt(100 / sample)} puntos porcentuales. Son conteos
        del pasado, no la probabilidad de que vuelva a ocurrir.
      </p>
    </section>
  );
}

export function OddsCalculator({ data, nameA, nameB }: Sides) {
  const [id, setId] = useState("over25");
  const [odds, setOdds] = useState("");
  const market: Market | undefined = data.markets?.find((m) => m.id === id) ?? data.markets?.[0];
  if (!market || !data.a?.summary.sample || !data.b?.summary.sample) return null;
  const implied = impliedProbability(odds);
  const league = market.leagueA === market.leagueB;
  const bars: [string, number | null, string, string][] = [
    [
      "Implícita en la cuota",
      implied === null ? null : implied * 100,
      "bg-white",
      "incluye el margen de la casa",
    ],
    [nameA, market.a.rate, "bg-analytics-signal", `${market.a.hits} de ${market.a.of} partidos`],
    [nameB, market.b.rate, "bg-analytics-gold", `${market.b.hits} de ${market.b.of} partidos`],
    ...(league
      ? ([["Promedio de la liga", market.leagueA, "bg-analytics-draw", "partidos analizados"]] as [
          string,
          number | null,
          string,
          string,
        ][])
      : ([
          ["Liga, condición de A", market.leagueA, "bg-analytics-draw", "partidos analizados"],
          ["Liga, condición de B", market.leagueB, "bg-analytics-draw", "partidos analizados"],
        ] as [string, number | null, string, string][])),
  ];
  return (
    <section
      className="analytics-console relative mt-6 min-w-0 overflow-hidden rounded-2xl border border-analytics-line p-4 sm:p-6"
      aria-labelledby="odds-title"
    >
      <div>
        <h3
          id="odds-title"
          className="flex items-center gap-2 font-display text-3xl font-normal tracking-wide"
        >
          <Calculator className="size-6 text-analytics-gold" aria-hidden="true" /> Calculadora de
          cuotas
        </h3>
        <p className="mt-1 max-w-3xl text-sm text-analytics-muted">
          Escribe la cuota de tu casa y mira qué probabilidad lleva implícita junto a lo que ocurrió
          en los partidos analizados.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <label className="text-xs font-semibold text-analytics-muted">
            Mercado
            <select className={field} value={market.id} onChange={(e) => setId(e.target.value)}>
              {GROUPS.map((g) => (
                <optgroup key={g} label={g}>
                  {data.markets
                    .filter((m) => m.group === g)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.label}
                      </option>
                    ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="text-xs font-semibold text-analytics-muted">
            Tu cuota (decimal o americana)
            <input
              className={field + " placeholder:text-analytics-muted"}
              value={odds}
              onChange={(e) => setOdds(e.target.value)}
              placeholder="1.85, +150 o -118"
              autoComplete="off"
              maxLength={9}
              aria-describedby="odds-help"
            />
          </label>
        </div>
        <p id="odds-help" aria-live="polite" className="mt-2 min-h-4 text-xs text-analytics-gold">
          {odds.trim() && implied === null
            ? "Cuota no válida. En formato americano escribe el signo: +150 o -118."
            : ""}
        </p>
        <dl className="mt-2 space-y-3">
          {bars.map(([label, value, color, note]) => (
            <div key={label}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <dt className="min-w-0 break-words font-semibold">
                  {label === nameA || label === nameB ? <Club name={label} /> : label}{" "}
                  <span className="font-normal text-xs text-analytics-muted">· {note}</span>
                </dt>
                <dd className="shrink-0 font-display text-2xl leading-none tabular-nums">
                  {pct(value)}
                </dd>
              </div>
              <div
                aria-hidden="true"
                className="mt-1 h-2 overflow-hidden rounded-full bg-analytics-line"
              >
                <span
                  className={`block h-full rounded-full transition-[width] duration-500 motion-reduce:transition-none ${color}`}
                  style={{ width: `${value ?? 0}%` }}
                />
              </div>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-xs leading-relaxed text-analytics-muted">
          Las cifras de los equipos son frecuencias pasadas, no su probabilidad real en el próximo
          partido: que superen a la implícita no significa que la apuesta convenga. No guardamos tu
          cuota. +18, juega con responsabilidad.
        </p>
      </div>
    </section>
  );
}

function shareText({ data, nameA, nameB }: Sides) {
  const m = (id: string) => data.markets.find((x) => x.id === id)!;
  const line = (id: string) =>
    `${m(id).label}: ${m(id).a.hits} de ${m(id).a.of} vs. ${m(id).b.hits} de ${m(id).b.of}`;
  return `${nameA} vs. ${nameB} (${data.league.name})\n${line("win")}\n${line("over25")}\n${line("btts")}\nHistórico hasta ${day(data.coverage.last)}, no es pronóstico.`;
}

/** Bitmap for the shared image; the card is still produced when a crest cannot be read. */
async function crestBitmap(name: string) {
  const url = crestUrl(name);
  if (!url) return null;
  try {
    const res = await fetch(url.replace("w=96&h=96", "w=240&h=240"));
    return res.ok ? await createImageBitmap(await res.blob()) : null;
  } catch {
    return null;
  }
}

async function drawCard({ data, nameA, nameB }: Sides): Promise<Blob | null> {
  const crests = await Promise.all([crestBitmap(nameA), crestBitmap(nameB)]);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1080;
  const c = canvas.getContext("2d")!;
  const text = (
    value: string,
    x: number,
    y: number,
    font: string,
    color: string,
    align: CanvasTextAlign = "left",
    max = 940,
  ) => {
    c.font = font;
    c.fillStyle = color;
    c.textAlign = align;
    c.fillText(value, x, y, max);
  };
  const title = "'Bebas Neue', sans-serif",
    body = "'Inter Variable', sans-serif";
  c.fillStyle = "#0E1217";
  c.fillRect(0, 0, 1080, 1080);
  const glow = c.createRadialGradient(1000, 0, 0, 1000, 0, 700);
  glow.addColorStop(0, "rgba(9,137,38,.6)");
  glow.addColorStop(1, "rgba(9,137,38,0)");
  c.fillStyle = glow;
  c.fillRect(0, 0, 1080, 1080);
  text("DELDEPORTE ANALYTICS", 70, 110, `46px ${title}`, "#DE9300");
  text(data.league.name, 70, 160, `600 30px ${body}`, "#B4BDC6");
  text(nameA, 70, 270, `84px ${title}`, "#FFFFFF", "left", 600);
  text(`vs. ${nameB}`, 70, 360, `84px ${title}`, "#FFFFFF", "left", 600);
  crests.forEach((image, i) => {
    if (!image) return;
    const x = 700 + i * 165;
    c.fillStyle = "#FFFFFF";
    c.beginPath();
    c.roundRect(x, 215, 145, 145, 20);
    c.fill();
    const k = 121 / Math.max(image.width, image.height);
    c.drawImage(
      image,
      x + 72.5 - (image.width * k) / 2,
      287.5 - (image.height * k) / 2,
      image.width * k,
      image.height * k,
    );
  });
  c.fillStyle = "#098926";
  c.fillRect(70, 285, 90, 6);
  c.fillStyle = "#DE9300";
  c.fillRect(70, 375, 90, 6);
  text(nameA, 690, 450, `700 24px ${body}`, "#B4BDC6", "center", 220);
  text(nameB, 920, 450, `700 24px ${body}`, "#B4BDC6", "center", 220);
  ["win", "winDraw", "over25", "btts", "clean"].forEach((id, i) => {
    const m = data.markets.find((x) => x.id === id)!;
    const y = 475 + i * 92;
    c.fillStyle = "#171D24";
    c.fillRect(70, y, 940, 80);
    text(m.label, 100, y + 51, `600 32px ${body}`, "#FFFFFF", "left", 440);
    text(`${m.a.hits} de ${m.a.of}`, 690, y + 56, `48px ${title}`, "#FFFFFF", "center");
    text(`${m.b.hits} de ${m.b.of}`, 920, y + 56, `48px ${title}`, "#FFFFFF", "center");
  });
  text(
    `Conteos de partidos ya jugados hasta ${day(data.coverage.last)}. No es un pronóstico.`,
    70,
    985,
    `500 24px ${body}`,
    "#B4BDC6",
  );
  text(
    `Datos: ${!data.archive ? "API-Sports" : data.archive.license === "CC0-1.0" ? "OpenFootball (CC0)" : "OpenFootball (CC0) y Jingbifen, jingbifen.net (CC BY 4.0)"} · +18 · deldeporte.com/analytics`,
    70,
    1025,
    `500 22px ${body}`,
    "#B4BDC6",
  );
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

export function ShareComparison(props: Sides) {
  const { data } = props;
  const [status, setStatus] = useState("");
  if (!data.markets?.length || !data.a?.summary.sample || !data.b?.summary.sample) return null;
  const url = () => {
    const q = new URLSearchParams({
      window: String(data.filters.window),
      venue: data.filters.venue,
      teamA: String(data.a!.team.id),
      teamB: String(data.b!.team.id),
    });
    if (data.filters.season) q.set("season", String(data.filters.season));
    return `${window.location.origin}/analytics/${LEAGUE_SLUGS[data.league.id]}?${q}`;
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url());
      setStatus("Enlace copiado.");
    } catch {
      setStatus("No se pudo copiar el enlace.");
    }
  };
  const image = async () => {
    const blob = await drawCard(props);
    if (!blob) return setStatus("No se pudo crear la imagen.");
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = "deldeporte-analytics.png";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    setStatus("Imagen descargada.");
  };
  const button =
    "inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-analytics-line px-4 text-sm font-bold transition-colors hover:border-analytics-signal focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-analytics-gold sm:flex-none";
  return (
    <div
      className="mt-6 flex flex-wrap items-center gap-2"
      role="group"
      aria-label="Compartir comparación"
    >
      <button
        type="button"
        className={
          button + " border-analytics-signal bg-analytics-signal text-analytics-signal-ink"
        }
        onClick={() =>
          window.open(
            `https://wa.me/?text=${encodeURIComponent(`${shareText(props)}\n${url()}`)}`,
            "_blank",
            "noopener",
          )
        }
      >
        <Share2 className="size-4" aria-hidden="true" /> WhatsApp
      </button>
      <button type="button" className={button} onClick={image}>
        <Download className="size-4" aria-hidden="true" /> Imagen
      </button>
      <button type="button" className={button} onClick={copy}>
        <Link2 className="size-4" aria-hidden="true" /> Enlace
      </button>
      <span role="status" className="text-xs text-analytics-muted">
        {status}
      </span>
    </div>
  );
}
