import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Download,
  ArrowUpRight,
  Radio,
  Users,
  Zap,
  ShieldCheck,
  Trophy,
  Sparkles,
  Mail,
  Instagram,
  Check,
} from "lucide-react";
import logoAsset from "@/assets/deldeporte-logo.png.asset.json";

export const Route = createFileRoute("/media-kit")({
  component: MediaKitPage,
  head: () => ({
    meta: [
      { title: "Media Kit 2026 | DelDeporte.com" },
      {
        name: "description",
        content:
          "Media Kit oficial de DelDeporte.com — audiencia, formatos publicitarios y tarifario premium para marcas deportivas en México y LATAM.",
      },
      { property: "og:title", content: "Media Kit 2026 — DelDeporte.com" },
      {
        property: "og:description",
        content:
          "Portal deportivo 24/7. Cobertura del Mundial 2026, F1, NBA, tenis, NFL y MotoGP. Descarga el Media Kit en PDF.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

// =====================================================================
// PALETA — Stripe / Apple minimal · signature green DelDeporte
// =====================================================================
const INK = "#0A0F1C";
const INK_SOFT = "#3C4356";
const MUTED = "#6B7280";
const LINE = "#E5E7EB";
const PAPER = "#FAFAF7";
const GREEN = "#1FA24A";
const GREEN_DEEP = "#0F6B2E";

// =====================================================================
// TARIFARIO — fuente única de verdad
// =====================================================================
const RATE_TABLES: {
  id: string;
  title: string;
  kicker: string;
  headers: string[];
  rows: string[][];
}[] = [
  {
    id: "contenido",
    kicker: "A",
    title: "Contenido patrocinado",
    headers: ["Producto", "Incluye", "Tarifa (USD)"],
    rows: [
      ["Nota / resultado patrocinado", "Redacción + publicación", "$80 – $150"],
      ["Artículo / publirreportaje", "Redacción + etiqueta transparente + difusión", "$200 – $400"],
      ["Cobertura de evento en vivo", "Cobertura completa + chat en tiempo real", "$250 – $500"],
      ["Entrevista / perfil", "Producción, edición y publicación", "$200 – $350"],
    ],
  },
  {
    id: "display",
    kicker: "B",
    title: "Publicidad display",
    headers: ["Formato", "Ubicación", "Tarifa (USD)"],
    rows: [
      ["Banner Home", "Página principal", "$250 – $500 /mes"],
      ["Banner de sección", "Fútbol / F1 / NBA / Tenis / NFL / MotoGP", "$130 – $280 /mes"],
      ["Banner en marcador en vivo", "Alta visibilidad durante partidos", "$150 – $350 /mes"],
    ],
  },
  {
    id: "producto",
    kicker: "C",
    title: "Patrocinios de producto",
    headers: ["Producto", "Detalle", "Tarifa (USD)"],
    rows: [
      ['"Patrocinado por" en resultados en vivo', "Presencia fija en el módulo de marcador", "$300 – $700 /mes"],
      ["Patrocinio de calendario", "Logo / mención en el calendario deportivo", "$150 – $300 /mes"],
      ["Mención / spot en podcast", "Lectura de marca en episodio", "$80 – $200 por episodio"],
    ],
  },
  {
    id: "social",
    kicker: "D",
    title: "Redes y newsletter",
    headers: ["Producto", "Detalle", "Tarifa (USD)"],
    rows: [
      ["Post patrocinado IG / TikTok", "Publicación única", "$70 – $200"],
      ["Mención en newsletter", "Espacio dedicado en boletín", "$90 – $180"],
    ],
  },
  {
    id: "combo",
    kicker: "E",
    title: "Paquetes combo",
    headers: ["Paquete", "Incluye", "Tarifa (USD)"],
    rows: [
      ["Lanzamiento", "Nota + banner 1 mes + 1 post en redes", "$350 – $600"],
      ["Presencia Trimestral", "3 notas + banner sección + newsletter", "$900 – $1,500"],
      ["Alianza Anual", "Cobertura recurrente + marcador en vivo + reportes", "$4,000 – $7,000"],
      ["Paquete a la medida", "Combinación personalizada según objetivos", "Cotización personalizada"],
    ],
  },
];

const AUDIENCE = [
  { label: "Visitas mensuales", value: "100K – 120K" },
  { label: "Usuarios únicos", value: "75K – 80K" },
  { label: "Instagram", value: "@deldeporte.oficial" },
  { label: "Promedio diario", value: "3K – 4K" },
  { label: "Pico día de partido", value: "10K – 20K" },
  { label: "Tiempo promedio", value: "2:30 – 3:30 min" },
];

const PILLARS = ["Fútbol", "Fórmula 1", "NBA", "Tenis", "NFL", "MotoGP", "Historias"];

const DIFFS = [
  {
    icon: Radio,
    title: "Marcador y resultados en vivo",
    body: "Actualización en tiempo real de partidos, con calendario integrado de eventos globales.",
  },
  {
    icon: Users,
    title: "Chat en vivo durante eventos",
    body: "Engagement altísimo, poco común en portales regionales — la audiencia permanece más tiempo.",
  },
  {
    icon: Sparkles,
    title: "Multimedia original",
    body: "Galerías, video y podcasts propios que amplían las oportunidades de patrocinio de marca.",
  },
  {
    icon: Trophy,
    title: "Cobertura de macro-eventos",
    body: "Mundial 2026, Grandes Premios, Playoffs — presencia con formatos dedicados.",
  },
];

// =====================================================================
// PDF — estilo editorial premium, minimal, con jerarquía tipográfica
// =====================================================================
async function loadLogoDataURL(): Promise<string> {
  const res = await fetch(logoAsset.url);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onloadend = () => resolve(String(r.result));
    r.onerror = reject;
    r.readAsDataURL(blob);
  });
}

async function generatePdf() {
  const { jsPDF } = await import("jspdf");
  const autoTable = (await import("jspdf-autotable")).default;
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const W = 210;
  const H = 297;
  const M = 20;
  const logo = await loadLogoDataURL();

  // ---- helpers ----
  const setColor = (hex: string, kind: "fill" | "text" | "draw") => {
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    if (kind === "fill") doc.setFillColor(r, g, b);
    if (kind === "text") doc.setTextColor(r, g, b);
    if (kind === "draw") doc.setDrawColor(r, g, b);
  };

  const drawFooter = (n: number, total: number, dark = false) => {
    setColor(dark ? "#8B95A8" : "#9CA3AF", "draw");
    doc.setLineWidth(0.15);
    doc.line(M, H - 14, W - M, H - 14);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    setColor(dark ? "#B8C0D0" : "#6B7280", "text");
    doc.text("DELDEPORTE.COM", M, H - 9);
    doc.text("MEDIA KIT — 2026", W / 2, H - 9, { align: "center" });
    doc.text(`${String(n).padStart(2, "0")} / ${String(total).padStart(2, "0")}`, W - M, H - 9, {
      align: "right",
    });
  };

  const kicker = (label: string, y: number, color = GREEN) => {
    setColor(color, "text");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.text(label.toUpperCase(), M, y);
  };

  const h1 = (text: string, y: number, color = INK, size = 30) => {
    setColor(color, "text");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(size);
    doc.text(text, M, y);
  };

  const lead = (text: string, y: number, color = INK_SOFT, maxWidth = W - M * 2) => {
    setColor(color, "text");
    doc.setFont("helvetica", "normal");
    doc.setFontSize(12);
    const lines = doc.splitTextToSize(text, maxWidth);
    doc.text(lines, M, y);
    return lines.length * 5.2;
  };

  const body = (
    text: string,
    x: number,
    y: number,
    opts: { size?: number; maxWidth?: number; color?: string; bold?: boolean } = {},
  ) => {
    doc.setFont("helvetica", opts.bold ? "bold" : "normal");
    doc.setFontSize(opts.size ?? 10);
    setColor(opts.color ?? INK_SOFT, "text");
    const lines = doc.splitTextToSize(text, opts.maxWidth ?? W - M * 2);
    doc.text(lines, x, y);
    return lines.length * ((opts.size ?? 10) * 0.42);
  };

  // Total pages: cover + about + diff + audience + 5 rate pages + closing = 10
  const TOTAL = 10;

  // ========== 01 — PORTADA (paper, minimal, apple-like) ==========
  setColor(PAPER, "fill");
  doc.rect(0, 0, W, H, "F");

  // Top-left mark
  doc.addImage(logo, "PNG", M, M, 34, 13);
  setColor(INK, "text");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  doc.text("MMXXVI", W - M, M + 8, { align: "right" });

  // Colossal typographic hero
  setColor(INK, "text");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(72);
  doc.text("Media", M, 130);
  doc.text("Kit.", M, 160);

  setColor(GREEN, "text");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(72);
  doc.text("2026", M, 190);

  // Subtitle line
  setColor(INK, "draw");
  doc.setLineWidth(0.3);
  doc.line(M, 210, M + 40, 210);

  setColor(INK_SOFT, "text");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.text("Portal deportivo digital · Cobertura 24/7", M, 220);
  doc.text("Mundial · Fútbol · F1 · NBA · Tenis · NFL · MotoGP", M, 227);

  // Bottom meta row
  setColor(LINE, "draw");
  doc.setLineWidth(0.2);
  doc.line(M, H - 32, W - M, H - 32);

  setColor(MUTED, "text");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7);
  doc.text("PARA MARCAS", M, H - 26);
  doc.text("CONTACTO", 80, H - 26);
  doc.text("EDICIÓN", W - M, H - 26, { align: "right" });

  setColor(INK, "text");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.text("Deportivas & lifestyle", M, H - 20);
  doc.text("contacto@deldeporte.com", 80, H - 20);
  doc.text("México, 2026", W - M, H - 20, { align: "right" });

  // ========== 02 — QUIÉNES SOMOS ==========
  doc.addPage();
  setColor(PAPER, "fill");
  doc.rect(0, 0, W, H, "F");
  kicker("01 — Introducción", 30);
  h1("Cobertura", 55);
  h1("que no descansa.", 70);

  let y = 90;
  y += lead(
    "DelDeporte.com es un portal deportivo digital con cobertura ininterrumpida 24/7, especializado en las disciplinas de mayor audiencia en México y Latinoamérica.",
    y,
  );
  y += 6;
  y += lead(
    "Combinamos velocidad informativa, contenido multimedia y experiencias interactivas en vivo para conectar marcas con audiencias apasionadas por el deporte.",
    y,
  );

  // Pillars — pill chips
  y += 14;
  kicker("Pilares de contenido", y, INK);
  y += 8;
  let px = M;
  PILLARS.forEach((p) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    const tw = doc.getTextWidth(p) + 10;
    if (px + tw > W - M) {
      px = M;
      y += 10;
    }
    setColor("#FFFFFF", "fill");
    setColor(INK, "draw");
    doc.setLineWidth(0.3);
    doc.roundedRect(px, y, tw, 8, 4, 4, "FD");
    setColor(INK, "text");
    doc.text(p, px + 5, y + 5.6);
    px += tw + 4;
  });
  y += 22;

  // Brand safety card
  setColor("#FFFFFF", "fill");
  setColor(LINE, "draw");
  doc.setLineWidth(0.3);
  doc.roundedRect(M, y, W - M * 2, 40, 3, 3, "FD");
  setColor(GREEN, "fill");
  doc.rect(M, y, 1.5, 40, "F");
  body("Brand safety verificable", M + 8, y + 10, { bold: true, size: 12, color: INK });
  body(
    "Política editorial pública, proceso documentado de verificación de hechos y política de corrección de errores. Un entorno seguro para tu marca — sin el ruido de portales no verificados.",
    M + 8,
    y + 18,
    { size: 10, color: INK_SOFT, maxWidth: W - M * 2 - 16 },
  );
  drawFooter(2, TOTAL);

  // ========== 03 — DIFERENCIADORES ==========
  doc.addPage();
  setColor(PAPER, "fill");
  doc.rect(0, 0, W, H, "F");
  kicker("02 — Diferenciadores", 30);
  h1("Por qué", 55);
  h1("elegirnos.", 70);
  lead("Cuatro razones concretas por las que las marcas invierten con nosotros.", 88);

  y = 110;
  const cardW = (W - M * 2 - 6) / 2;
  DIFFS.forEach((d, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = M + col * (cardW + 6);
    const cy = y + row * 62;
    setColor("#FFFFFF", "fill");
    setColor(LINE, "draw");
    doc.setLineWidth(0.3);
    doc.roundedRect(cx, cy, cardW, 56, 3, 3, "FD");
    setColor(GREEN, "fill");
    doc.circle(cx + 8, cy + 10, 3, "F");
    body(d.title, cx + 16, cy + 12, { bold: true, size: 11, color: INK });
    body(d.body, cx + 8, cy + 24, { size: 9.5, color: INK_SOFT, maxWidth: cardW - 16 });
  });
  drawFooter(3, TOTAL);

  // ========== 04 — AUDIENCIA ==========
  doc.addPage();
  setColor(PAPER, "fill");
  doc.rect(0, 0, W, H, "F");
  kicker("03 — Audiencia", 30);
  h1("Números", 55);
  h1("que importan.", 70);
  lead("Métricas de tráfico y consumo — cifras estimadas actualizadas periódicamente.", 88);

  y = 108;
  const statW = (W - M * 2 - 8) / 3;
  AUDIENCE.forEach((s, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const cx = M + col * (statW + 4);
    const cy = y + row * 44;
    setColor("#FFFFFF", "fill");
    setColor(LINE, "draw");
    doc.setLineWidth(0.3);
    doc.roundedRect(cx, cy, statW, 40, 3, 3, "FD");
    setColor(MUTED, "text");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.text(s.label.toUpperCase(), cx + 6, cy + 9);
    setColor(INK, "text");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(s.value.length > 14 ? 11 : 15);
    doc.text(s.value, cx + 6, cy + 26);
    setColor(GREEN, "fill");
    doc.rect(cx + 6, cy + 32, 8, 0.8, "F");
  });

  y += Math.ceil(AUDIENCE.length / 3) * 44 + 8;
  setColor("#F5F0E1", "fill");
  doc.roundedRect(M, y, W - M * 2, 14, 2, 2, "F");
  body(
    "Cifras referenciales — actualizadas con datos reales de Analytics antes de cada campaña.",
    M + 5,
    y + 9,
    { size: 9, color: "#7A5B00" },
  );
  drawFooter(4, TOTAL);

  // ========== 05-09 — TARIFARIO ==========
  RATE_TABLES.forEach((t, i) => {
    doc.addPage();
    setColor(PAPER, "fill");
    doc.rect(0, 0, W, H, "F");
    kicker(`04.${t.kicker} — Tarifario`, 30);
    h1(t.title, 55);
    lead(
      i === 0
        ? "Formatos, precios de referencia y detalle de inclusiones. Todo en USD, sin IVA."
        : "Precios de referencia en USD. Tarifa final vía propuesta comercial.",
      75,
    );

    autoTable(doc, {
      startY: 90,
      head: [t.headers],
      body: t.rows,
      margin: { left: M, right: M },
      theme: "plain",
      styles: {
        fontSize: 9.5,
        cellPadding: 4,
        valign: "middle",
        textColor: [60, 67, 86],
        lineColor: [229, 231, 235],
        lineWidth: 0.15,
      },
      headStyles: {
        fillColor: [10, 15, 28],
        textColor: [255, 255, 255],
        fontStyle: "bold",
        fontSize: 8,
        cellPadding: 5,
      },
      columnStyles: {
        0: { fontStyle: "bold", textColor: [10, 15, 28] },
        2: { fontStyle: "bold", textColor: [31, 162, 74], halign: "right" },
      },
      didDrawCell: (data) => {
        if (data.section === "body") {
          doc.setDrawColor(229, 231, 235);
          doc.setLineWidth(0.15);
          doc.line(data.cell.x, data.cell.y + data.cell.height, data.cell.x + data.cell.width, data.cell.y + data.cell.height);
        }
      },
      pageBreak: "avoid",
      rowPageBreak: "avoid",
    });
    drawFooter(5 + i, TOTAL);
  });

  // ========== 10 — CIERRE / CONTACTO ==========
  doc.addPage();
  setColor(INK, "fill");
  doc.rect(0, 0, W, H, "F");

  // Green corner mark
  setColor(GREEN, "fill");
  doc.rect(0, 0, 60, 1.5, "F");
  doc.rect(M, M - 4, 8, 8, "F");

  kicker("05 — Contacto", 40, GREEN);

  setColor("#FFFFFF", "text");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(46);
  doc.text("Hablemos.", M, 80);

  setColor("#B8C0D0", "text");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(13);
  const cta = doc.splitTextToSize(
    "Diseñamos paquetes a la medida para campañas de temporada, patrocinios de evento y alianzas anuales. Cuéntanos tu objetivo y te enviamos una propuesta.",
    W - M * 2 - 40,
  );
  doc.text(cta, M, 100);

  // Contact grid
  const items = [
    ["EMAIL", "contacto@deldeporte.com"],
    ["SITIO WEB", "deldeporte.com"],
    ["INSTAGRAM", "@deldeporte.oficial"],
    ["TIKTOK", "@deldeporte"],
    ["REDACCIÓN", "Ciudad de México, MX"],
    ["EDICIÓN", "Media Kit 2026"],
  ];
  y = 140;
  items.forEach((it, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const cx = M + col * ((W - M * 2) / 2);
    const cy = y + row * 22;
    setColor(GREEN, "text");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7);
    doc.text(it[0]!, cx, cy);
    setColor("#FFFFFF", "text");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.text(it[1]!, cx, cy + 8);
    setColor("#2A3245", "draw");
    doc.setLineWidth(0.2);
    doc.line(cx, cy + 14, cx + (W - M * 2) / 2 - 6, cy + 14);
  });

  // Legal
  setColor("#6B7488", "text");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(8);
  const legal = doc.splitTextToSize(
    "Precios expresados en dólares estadounidenses (USD), referenciales y sujetos a cambio sin previo aviso. No incluyen IVA. Las tarifas finales se confirmarán mediante propuesta comercial firmada por ambas partes.",
    W - M * 2,
  );
  doc.text(legal, M, H - 30);

  drawFooter(10, TOTAL, true);

  doc.save("DelDeporte-MediaKit-2026.pdf");
}

// =====================================================================
// COMPONENTE WEB — Stripe / Apple minimal, fully responsive
// =====================================================================
function MediaKitPage() {
  const [downloading, setDownloading] = useState(false);
  const handleDownload = async () => {
    setDownloading(true);
    try {
      await generatePdf();
    } catch (e) {
      console.error(e);
      alert("No se pudo generar el PDF. Intenta de nuevo.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div style={{ background: PAPER, color: INK }} className="min-h-screen antialiased">
      {/* ============ STICKY NAV ============ */}
      <header
        className="sticky top-0 z-50 border-b backdrop-blur-xl"
        style={{ background: "rgba(250,250,247,0.85)", borderColor: LINE }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <img src={logoAsset.url} alt="DelDeporte" className="h-8 w-auto shrink-0 sm:h-9" />
            <span
              className="hidden truncate text-[11px] font-bold uppercase tracking-[0.2em] sm:inline"
              style={{ color: MUTED }}
            >
              Media Kit · 2026
            </span>
          </div>
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="group inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white transition-all hover:opacity-90 disabled:opacity-60 sm:px-5 sm:py-2.5 sm:text-sm"
            style={{ background: INK }}
          >
            <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">{downloading ? "Generando…" : "Descargar PDF"}</span>
            <span className="sm:hidden">{downloading ? "…" : "PDF"}</span>
          </button>
        </div>
      </header>

      {/* ============ HERO ============ */}
      <section className="relative overflow-hidden border-b" style={{ borderColor: LINE }}>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-[0.04]"
          style={{
            backgroundImage:
              "radial-gradient(circle at 20% 20%, #000 1px, transparent 1px)",
            backgroundSize: "22px 22px",
          }}
        />
        <div className="relative mx-auto max-w-6xl px-4 py-16 sm:px-6 sm:py-24 lg:py-32">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-end">
            <div className="min-w-0">
              <div
                className="mb-6 inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[10px] font-bold uppercase tracking-[0.18em]"
                style={{ borderColor: LINE, color: GREEN_DEEP, background: "#fff" }}
              >
                <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: GREEN }} />
                Media Kit — MMXXVI
              </div>
              <h1
                className="text-[44px] font-black leading-[0.95] tracking-tight sm:text-6xl lg:text-[84px]"
                style={{ color: INK, letterSpacing: "-0.03em" }}
              >
                Media Kit.
                <br />
                <span style={{ color: GREEN }}>Deporte 24/7.</span>
              </h1>
              <p
                className="mt-8 max-w-xl text-base leading-relaxed sm:text-lg"
                style={{ color: INK_SOFT }}
              >
                Portal deportivo digital con cobertura ininterrumpida. Mundial 2026, Fórmula 1, NBA, tenis, NFL y MotoGP —
                donde tu marca se encuentra con audiencias que viven el deporte en tiempo real.
              </p>
              <div className="mt-10 flex flex-wrap items-center gap-3">
                <button
                  onClick={handleDownload}
                  disabled={downloading}
                  className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                  style={{ background: INK }}
                >
                  <Download className="h-4 w-4" />
                  {downloading ? "Generando PDF…" : "Descargar Media Kit"}
                </button>
                <a
                  href="mailto:contacto@deldeporte.com"
                  className="inline-flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-semibold transition hover:bg-white"
                  style={{ borderColor: LINE, color: INK }}
                >
                  Hablemos <ArrowUpRight className="h-4 w-4" />
                </a>
              </div>
            </div>

            {/* Right side — logo mark */}
            <div className="hidden lg:block">
              <div
                className="flex aspect-square items-center justify-center rounded-3xl border p-10"
                style={{ borderColor: LINE, background: "#fff" }}
              >
                <img src={logoAsset.url} alt="" className="h-full w-full object-contain" />
              </div>
            </div>
          </div>

          {/* Bottom meta strip */}
          <div
            className="mt-16 grid grid-cols-2 gap-6 border-t pt-8 sm:grid-cols-4 sm:gap-8"
            style={{ borderColor: LINE }}
          >
            {[
              ["Cobertura", "24 / 7"],
              ["Deportes", "7 pilares"],
              ["País", "México"],
              ["Idioma", "Español"],
            ].map(([k, v]) => (
              <div key={k}>
                <div className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: MUTED }}>
                  {k}
                </div>
                <div className="mt-1 text-lg font-bold sm:text-xl" style={{ color: INK }}>
                  {v}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ QUIÉNES SOMOS ============ */}
      <Section kicker="01 — Introducción" title="Cobertura que no descansa.">
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_1fr]">
          <p className="text-lg leading-relaxed sm:text-xl" style={{ color: INK_SOFT }}>
            DelDeporte.com combina velocidad informativa, contenido multimedia y experiencias interactivas en vivo para
            conectar marcas con audiencias apasionadas por el deporte en México y Latinoamérica.
          </p>
          <div>
            <div className="mb-4 text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: MUTED }}>
              Pilares
            </div>
            <div className="flex flex-wrap gap-2">
              {PILLARS.map((p) => (
                <span
                  key={p}
                  className="rounded-full border px-3 py-1.5 text-sm font-semibold"
                  style={{ borderColor: INK, color: INK, background: "#fff" }}
                >
                  {p}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Brand safety card */}
        <div
          className="mt-16 grid gap-6 rounded-2xl border p-6 sm:grid-cols-[auto_1fr] sm:p-10"
          style={{ borderColor: LINE, background: "#fff" }}
        >
          <div
            className="grid h-12 w-12 shrink-0 place-items-center rounded-xl"
            style={{ background: `${GREEN}15`, color: GREEN_DEEP }}
          >
            <ShieldCheck className="h-6 w-6" />
          </div>
          <div className="min-w-0">
            <h3 className="text-xl font-bold sm:text-2xl" style={{ color: INK }}>
              Brand safety verificable
            </h3>
            <p className="mt-2 text-base leading-relaxed" style={{ color: INK_SOFT }}>
              Política editorial pública, proceso documentado de verificación de hechos y política de corrección de
              errores. Un entorno seguro para tu marca — sin el ruido de portales no verificados.
            </p>
          </div>
        </div>
      </Section>

      {/* ============ DIFERENCIADORES ============ */}
      <Section kicker="02 — Diferenciadores" title="Por qué elegirnos." dark>
        <div className="grid gap-4 sm:grid-cols-2">
          {DIFFS.map(({ icon: Icon, title, body }) => (
            <div
              key={title}
              className="group rounded-2xl border p-6 transition hover:-translate-y-0.5 sm:p-8"
              style={{ borderColor: "#1E2536", background: "#0F1626" }}
            >
              <div
                className="mb-5 grid h-11 w-11 place-items-center rounded-xl"
                style={{ background: `${GREEN}20`, color: GREEN }}
              >
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="text-lg font-bold text-white sm:text-xl">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed sm:text-base" style={{ color: "#B8C0D0" }}>
                {body}
              </p>
            </div>
          ))}
        </div>
      </Section>

      {/* ============ AUDIENCIA ============ */}
      <Section kicker="03 — Audiencia" title="Números que importan.">
        <p className="mb-12 max-w-2xl text-lg leading-relaxed" style={{ color: INK_SOFT }}>
          Métricas de tráfico y consumo — cifras estimadas actualizadas periódicamente con datos reales de Analytics.
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {AUDIENCE.map((s) => (
            <div
              key={s.label}
              className="rounded-2xl border p-6 transition hover:border-neutral-400"
              style={{ borderColor: LINE, background: "#fff" }}
            >
              <div className="text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: MUTED }}>
                {s.label}
              </div>
              <div className="mt-3 text-2xl font-bold leading-tight sm:text-3xl" style={{ color: INK }}>
                {s.value}
              </div>
              <div className="mt-4 h-0.5 w-8 rounded-full" style={{ background: GREEN }} />
            </div>
          ))}
        </div>
      </Section>

      {/* ============ TARIFARIO ============ */}
      <Section kicker="04 — Tarifario" title="Formatos y precios.">
        <p className="mb-12 max-w-2xl text-lg leading-relaxed" style={{ color: INK_SOFT }}>
          Precios de referencia en USD, sin IVA. Todos los paquetes se cierran mediante propuesta comercial firmada.
        </p>
        <div className="space-y-14">
          {RATE_TABLES.map((t) => (
            <div key={t.id}>
              <div className="mb-5 flex items-baseline gap-4">
                <span
                  className="font-black leading-none"
                  style={{ color: GREEN, fontSize: "2.5rem", letterSpacing: "-0.02em" }}
                >
                  {t.kicker}
                </span>
                <h3 className="text-xl font-bold sm:text-2xl" style={{ color: INK }}>
                  {t.title}
                </h3>
              </div>

              {/* Desktop table */}
              <div
                className="hidden overflow-hidden rounded-2xl border sm:block"
                style={{ borderColor: LINE, background: "#fff" }}
              >
                <table className="w-full text-left text-sm">
                  <thead style={{ background: INK, color: "#fff" }}>
                    <tr>
                      {t.headers.map((h) => (
                        <th key={h} className="px-6 py-3 text-[10px] font-bold uppercase tracking-[0.15em]">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {t.rows.map((r, i) => (
                      <tr key={i} className="border-t" style={{ borderColor: LINE }}>
                        <td className="px-6 py-4 font-semibold" style={{ color: INK }}>
                          {r[0]}
                        </td>
                        <td className="px-6 py-4" style={{ color: INK_SOFT }}>
                          {r[1]}
                        </td>
                        <td className="px-6 py-4 text-right font-bold" style={{ color: GREEN_DEEP }}>
                          {r[2]}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile stacked cards */}
              <div className="grid gap-3 sm:hidden">
                {t.rows.map((r, i) => (
                  <div
                    key={i}
                    className="rounded-xl border p-4"
                    style={{ borderColor: LINE, background: "#fff" }}
                  >
                    <div className="text-base font-bold" style={{ color: INK }}>
                      {r[0]}
                    </div>
                    <div className="mt-1 text-sm" style={{ color: INK_SOFT }}>
                      {r[1]}
                    </div>
                    <div className="mt-3 text-sm font-bold" style={{ color: GREEN_DEEP }}>
                      {r[2]}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>

        {/* Legal note */}
        <div
          className="mt-14 rounded-xl border p-5 text-xs leading-relaxed"
          style={{ borderColor: LINE, background: "#fff", color: MUTED }}
        >
          Precios expresados en dólares estadounidenses (USD), referenciales y sujetos a cambio sin previo aviso. No
          incluyen IVA. Las tarifas finales se confirmarán mediante propuesta comercial firmada por ambas partes.
        </div>
      </Section>

      {/* ============ CTA CIERRE ============ */}
      <section className="relative overflow-hidden" style={{ background: INK }}>
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            background: `radial-gradient(600px circle at 80% 20%, ${GREEN}25, transparent 60%)`,
          }}
        />
        <div className="relative mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
          <div className="mb-4 text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: GREEN }}>
            05 — Contacto
          </div>
          <h2
            className="text-5xl font-black leading-[0.95] tracking-tight text-white sm:text-6xl lg:text-7xl"
            style={{ letterSpacing: "-0.03em" }}
          >
            Hablemos.
          </h2>
          <p className="mt-6 max-w-xl text-base leading-relaxed sm:text-lg" style={{ color: "#B8C0D0" }}>
            Diseñamos paquetes a la medida para campañas de temporada, patrocinios de evento y alianzas anuales. Cuéntanos
            tu objetivo — te enviamos una propuesta.
          </p>

          <div className="mt-10 flex flex-wrap gap-3">
            <a
              href="mailto:contacto@deldeporte.com"
              className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-black transition hover:opacity-90"
              style={{ background: GREEN }}
            >
              <Mail className="h-4 w-4" />
              contacto@deldeporte.com
            </a>
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex items-center gap-2 rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/5 disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {downloading ? "Generando PDF…" : "Descargar Media Kit"}
            </button>
          </div>

          {/* Contact grid */}
          <div className="mt-16 grid gap-x-8 gap-y-8 border-t border-white/10 pt-10 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Email", "contacto@deldeporte.com"],
              ["Sitio", "deldeporte.com"],
              ["Instagram", "@deldeporte.oficial"],
              ["Redacción", "Ciudad de México, MX"],
            ].map(([k, v]) => (
              <div key={k}>
                <div className="text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: GREEN }}>
                  {k}
                </div>
                <div className="mt-2 text-base font-bold text-white sm:text-lg break-words">{v}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============ FOOTER ============ */}
      <footer className="border-t" style={{ borderColor: LINE, background: PAPER }}>
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-4 px-4 py-8 sm:flex-row sm:items-center sm:px-6">
          <div className="flex items-center gap-3">
            <img src={logoAsset.url} alt="DelDeporte" className="h-7 w-auto" />
            <span className="text-xs" style={{ color: MUTED }}>
              © {new Date().getFullYear()} DelDeporte.com — Media Kit MMXXVI
            </span>
          </div>
          <div className="flex items-center gap-4 text-xs" style={{ color: MUTED }}>
            <a href="https://www.instagram.com/deldeporte.oficial/" className="inline-flex items-center gap-1 hover:opacity-70">
              <Instagram className="h-3.5 w-3.5" /> Instagram
            </a>
            <a href="/politica-editorial" className="hover:opacity-70">
              Política editorial
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

function Section({
  kicker,
  title,
  children,
  dark = false,
}: {
  kicker: string;
  title: string;
  children: React.ReactNode;
  dark?: boolean;
}) {
  return (
    <section
      className="border-b"
      style={{
        borderColor: dark ? "#1E2536" : LINE,
        background: dark ? INK : PAPER,
        color: dark ? "#fff" : INK,
      }}
    >
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 sm:py-28">
        <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: GREEN }}>
          {kicker}
        </div>
        <h2
          className="mb-12 text-4xl font-black leading-[0.95] tracking-tight sm:text-5xl lg:text-6xl"
          style={{ letterSpacing: "-0.03em", color: dark ? "#fff" : INK }}
        >
          {title}
        </h2>
        {children}
      </div>
    </section>
  );
}
