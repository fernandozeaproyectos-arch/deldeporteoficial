import { lp } from "@/lib/i18n/paths";
import { pageLinks } from "@/lib/i18n/seo";
import { tr } from "@/lib/i18n/core";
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
import logoAsset from "@/assets/deldeporte-logo-horizontal.png.asset.json";
import logoVerticalAsset from "@/assets/deldeporte-logo-vertical.png.asset.json";

export const Route = createFileRoute("/mediakit")({
  component: MediaKitPage,
  head: () => ({
    links: pageLinks("https://deldeporte.com/mediakit"),
    meta: [
      { title: tr("Media Kit 2026 | DelDeporte.com") },
      {
        name: "description",
        content:
          tr("Media Kit oficial de DelDeporte.com — audiencia, formatos publicitarios y tarifario premium para marcas deportivas en México y LATAM."),
      },
      { property: "og:title", content: tr("Media Kit 2026 — DelDeporte.com") },
      {
        property: "og:description",
        content:
          tr("Portal deportivo 24/7. Cobertura de fútbol, F1, NBA, tenis, NFL y MotoGP. Descarga el Media Kit en PDF."),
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
      ["Nota / resultado patrocinado", "Redacción + publicación", "$145 – $270"],
      ["Artículo / publirreportaje", "Redacción + etiqueta transparente + difusión", "$360 – $720"],
      ["Cobertura de evento en vivo", "Cobertura completa + chat en tiempo real", "$450 – $900"],
      ["Entrevista / perfil", "Producción, edición y publicación", "$360 – $630"],
    ],
  },
  {
    id: "display",
    kicker: "B",
    title: "Publicidad display",
    headers: ["Formato", "Ubicación", "Tarifa (USD)"],
    rows: [
      ["Banner Home", "Página principal", "$450 – $900 /mes"],
      ["Banner de sección", "Fútbol / F1 / NBA / Tenis / NFL / MotoGP", "$235 – $505 /mes"],
      ["Banner en marcador en vivo", "Alta visibilidad durante partidos", "$270 – $630 /mes"],
    ],
  },
  {
    id: "producto",
    kicker: "C",
    title: "Patrocinios de producto",
    headers: ["Producto", "Detalle", "Tarifa (USD)"],
    rows: [
      ['"Patrocinado por" en resultados en vivo', "Presencia fija en el módulo de marcador", "$540 – $1,260 /mes"],
      ["Patrocinio de calendario", "Logo / mención en el calendario deportivo", "$270 – $540 /mes"],
      ["Mención / spot en podcast", "Lectura de marca en episodio", "$145 – $360 por episodio"],
    ],
  },
  {
    id: "social",
    kicker: "D",
    title: "Redes y newsletter",
    headers: ["Producto", "Detalle", "Tarifa (USD)"],
    rows: [
      ["Post patrocinado IG / TikTok", "Publicación única", "$125 – $360"],
      ["Mención en newsletter", "Espacio dedicado en boletín", "$160 – $325"],
    ],
  },
  {
    id: "combo",
    kicker: "E",
    title: "Paquetes combo",
    headers: ["Paquete", "Incluye", "Tarifa (USD)"],
    rows: [
      ["Lanzamiento", "Nota + banner 1 mes + 1 post en redes", "$630 – $1,080"],
      ["Presencia Trimestral", "3 notas + banner sección + newsletter", "$1,620 – $2,700"],
      ["Alianza Anual", "Cobertura recurrente + marcador en vivo + reportes", "$7,200 – $12,600"],
      ["Paquete a la medida", "Combinación personalizada según objetivos", "Cotización personalizada"],
    ],
  },
];

const AUDIENCE = [
  { label: "Métricas de audiencia", value: "Disponibles bajo solicitud" },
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
    body: "Grandes torneos, Grandes Premios, Playoffs — presencia con formatos dedicados.",
  },
];

// =====================================================================
// PDF — estilo editorial premium, minimal, con jerarquía tipográfica
// =====================================================================
async function loadDataURL(url: string): Promise<string> {
  const res = await fetch(url);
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
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const W = 210;
  const H = 297;
  const M = 18;
  const logoWhite = await loadDataURL(logoVerticalAsset.url);

  // ---- palette ----
  const C = {
    navy: [15, 42, 74] as [number, number, number],
    navyDeep: [10, 26, 50] as [number, number, number],
    navyOverlay: [20, 55, 100] as [number, number, number],
    white: [255, 255, 255] as [number, number, number],
    inkSoft: [80, 90, 110] as [number, number, number],
    muted: [155, 165, 180] as [number, number, number],
    line: [220, 226, 235] as [number, number, number],
    green: [31, 140, 66] as [number, number, number],
    greenDeep: [12, 90, 40] as [number, number, number],
    greenOverlay: [45, 170, 85] as [number, number, number],
    cyan: [125, 235, 200] as [number, number, number],
    amber: [255, 200, 90] as [number, number, number],
    softWhite: [225, 235, 245] as [number, number, number],
  };

  const set = (kind: "fill" | "text" | "draw", c: [number, number, number]) => {
    if (kind === "fill") doc.setFillColor(c[0], c[1], c[2]);
    if (kind === "text") doc.setTextColor(c[0], c[1], c[2]);
    if (kind === "draw") doc.setDrawColor(c[0], c[1], c[2]);
  };

  const TOTAL = 10;

  // Alternating background per page (page number → bg)
  const pageBg = (n: number): [number, number, number] =>
    n % 2 === 1 ? C.navy : C.green;
  const pageOverlay = (n: number): [number, number, number] =>
    n % 2 === 1 ? C.navyOverlay : C.greenOverlay;
  const pageDeep = (n: number): [number, number, number] =>
    n % 2 === 1 ? C.navyDeep : C.greenDeep;

  const interiorFooter = (n: number) => {
    set("draw", C.softWhite);
    doc.setLineWidth(0.2);
    doc.line(M, H - 16, W - M, H - 16);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    set("text", C.softWhite);
    doc.text(tr("DELDEPORTE.COM  ·  MEDIA KIT 2026"), M, H - 10);
    doc.text(`${String(n).padStart(2, "0")} / ${String(TOTAL).padStart(2, "0")}`, W - M, H - 10, { align: "right" });
  };

  const interiorHeader = (leftKicker: string, n: number) => {
    set("fill", pageBg(n));
    doc.rect(0, 0, W, H, "F");
    // subtle decorative circle
    set("fill", pageOverlay(n));
    doc.circle(W + 15, 30, 55, "F");
    set("fill", pageDeep(n));
    doc.circle(-20, H - 60, 70, "F");
    // top rule + kickers
    set("draw", C.softWhite);
    doc.setLineWidth(0.2);
    doc.line(M, 22, W - M, 22);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    set("text", C.softWhite);
    doc.text(leftKicker.toUpperCase(), M, 17);
    doc.text(tr("DELDEPORTE.COM"), W - M, 17, { align: "right" });
  };

  const kicker = (num: string, label: string, y: number, n: number) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    set("text", n % 2 === 1 ? C.cyan : C.amber);
    doc.text(`${num} — ${label.toUpperCase()}`, M, y);
  };

  const displayH = (text: string, y: number, maxLines = 3, startSize = 34) => {
    let size = startSize;
    doc.setFont("helvetica", "bold");
    set("text", C.white);
    for (; size >= 20; size -= 1) {
      doc.setFontSize(size);
      const lines = doc.splitTextToSize(text, W - M * 2);
      if (lines.length <= maxLines) {
        const lh = size * 0.36;
        lines.forEach((ln: string, i: number) => doc.text(ln, M, y + i * lh));
        return y + lines.length * lh;
      }
    }
    return y;
  };

  const lead = (text: string, y: number, maxWidth = W - M * 2) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    set("text", C.softWhite);
    const lines = doc.splitTextToSize(text, maxWidth);
    doc.text(lines, M, y);
    return y + lines.length * 5;
  };

  // =====================================================================
  // PÁGINA 1 — PORTADA (NAVY)
  // =====================================================================
  set("fill", C.navy);
  doc.rect(0, 0, W, H, "F");
  set("fill", C.navyOverlay);
  doc.circle(W + 20, 60, 90, "F");
  set("fill", C.navyDeep);
  doc.circle(W - 30, 90, 65, "F");
  set("fill", C.navyDeep);
  doc.circle(-15, H - 40, 80, "F");

  // Top-left kicker
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  set("text", C.white);
  doc.text(tr("MEDIA KIT  ·  EDICIÓN 2026"), M, 22);

  // Centered logo (large)
  const logoW = 130;
  const logoH = logoW * 0.25; // aspect 400x100
  doc.addImage(logoWhite, "PNG", (W - logoW) / 2, 55, logoW, logoH);

  // Massive headline
  doc.setFont("helvetica", "bold");
  set("text", C.white);
  const heroLines = [tr("Cobertura deportiva"), tr("en tiempo real"), tr("para marcas que"), tr("juegan en serio.")];
  const heroSize = 32;
  doc.setFontSize(heroSize);
  heroLines.forEach((ln, i) => doc.text(ln, M, 120 + i * 14));

  // Subtitle
  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  set("text", C.softWhite);
  const sub = doc.splitTextToSize(
    tr("Portal deportivo digital 24/7 — fútbol, F1, NBA, tenis y más. México y LATAM."),
    W - M * 2 - 30,
  );
  doc.text(sub, M, 195);

  // Three info cards at bottom
  const cardY = 225;
  const cardH = 42;
  const cardW = (W - M * 2 - 8) / 3;
  const cards: [string, string][] = [
    ["AUDIENCIA", tr("Hinchas y aficionados en México y LATAM")],
    ["FORMATO", tr("Editorial, en vivo, video y podcast")],
    ["PRESENCIA", tr("Web, redes, newsletter y eventos")],
  ];
  cards.forEach((c, i) => {
    const x = M + i * (cardW + 4);
    set("fill", C.navyOverlay);
    doc.roundedRect(x, cardY, cardW, cardH, 3, 3, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    set("text", C.cyan);
    doc.text(c[0]!, x + 6, cardY + 10);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    set("text", C.white);
    const lns = doc.splitTextToSize(c[1]!, cardW - 12);
    doc.text(lns, x + 6, cardY + 20);
  });

  // Bottom rule + contact
  set("fill", C.cyan);
  doc.rect(M, H - 22, 10, 0.8, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  set("text", C.white);
  doc.text("deldeporte.com  ·  contacto@deldeporte.com", M, H - 14);

  // Helper: draw a white card with dot + title + body
  const drawWhiteCard = (
    x: number,
    y: number,
    w: number,
    h: number,
    dot: [number, number, number],
    title: string,
    body: string,
  ) => {
    set("fill", C.white);
    doc.roundedRect(x, y, w, h, 3, 3, "F");
    set("fill", dot);
    doc.circle(x + 10, y + 12, 2.4, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    set("text", C.navy);
    doc.text(title, x + 10, y + 24);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    set("text", C.inkSoft);
    const lns = doc.splitTextToSize(body, w - 20);
    doc.text(lns, x + 10, y + 32);
  };

  // =====================================================================
  // PÁGINA 2 — QUIÉNES SOMOS (GREEN)
  // =====================================================================
  doc.addPage();
  interiorHeader(tr("Manifiesto  ·  DelDeporte.com"), 2);
  kicker("01", tr("Quiénes somos"), 45, 2);
  const y2 = displayH(tr("Cobertura deportiva hecha con criterio editorial."), 58, 3, 30);
  let y = lead(
    tr("DelDeporte.com es un portal deportivo digital con cobertura ininterrumpida 24/7, especializado en las disciplinas de mayor audiencia en México y LATAM. Combinamos velocidad informativa, contenido multimedia y experiencias interactivas en vivo para conectar a marcas con audiencias que viven el deporte en tiempo real."),
    y2 + 12,
    W - M * 2,
  );

  y += 12;
  const pillars: [string, string, [number, number, number]][] = [
    [tr("Editorial"), tr("Estándar profesional. Sin clickbait."), C.navy],
    [tr("Verificación"), tr("Política de fact-checking y correcciones pública."), C.green],
    [tr("Transparencia"), tr("Contenido patrocinado siempre etiquetado."), C.amber],
    [tr("Enfoque"), tr("Historias útiles para audiencias apasionadas."), C.navyDeep],
  ];
  const pW = (W - M * 2 - 6) / 2;
  const pH = 44;
  pillars.forEach((p, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    drawWhiteCard(M + col * (pW + 6), y + row * (pH + 6), pW, pH, p[2], p[0], p[1]);
  });
  interiorFooter(2);

  // =====================================================================
  // PÁGINA 3 — AUDIENCIA (NAVY)
  // =====================================================================
  doc.addPage();
  interiorHeader(tr("Audiencia  ·  DelDeporte.com"), 3);
  kicker("02", tr("A quién llegamos"), 45, 3);
  const y3 = displayH(tr("Una audiencia que vive el deporte."), 58, 2, 30);
  lead(tr("Hinchas, aficionados y compradores deportivos en México y LATAM."), y3 + 10);

  const stats: [string, string, [number, number, number]][] = [
    [tr("Bajo solicitud"), tr("métricas de audiencia"), C.navy],
    [tr("Bajo solicitud"), tr("usuarios únicos"), C.green],
    ["10K – 20K", tr("pico día de partido"), C.amber],
    ["3K – 4K", "promedio diario", C.navy],
    ["2:30 – 3:30", "min. tiempo promedio", C.green],
    ["Instagram", "@deldeporte.oficial", C.amber],
  ];
  const sW = (W - M * 2 - 8) / 3;
  const sH = 46;
  const sy0 = y3 + 22;
  stats.forEach((s, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = M + col * (sW + 4);
    const py = sy0 + row * (sH + 4);
    set("fill", C.white);
    doc.roundedRect(x, py, sW, sH, 3, 3, "F");
    set("fill", s[2]);
    doc.circle(x + 8, py + 10, 2.2, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(s[0].length > 10 ? 15 : 20);
    set("text", C.navy);
    doc.text(s[0], x + 8, py + 28);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    set("text", C.inkSoft);
    doc.text(s[1], x + 8, py + 38);
  });

  // Demographic strip
  const dy = sy0 + 2 * (sH + 4) + 12;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  set("text", C.white);
  doc.text(tr("Perfil de audiencia"), M, dy);
  set("draw", C.softWhite);
  doc.setLineWidth(0.2);
  doc.line(M, dy + 4, W - M, dy + 4);
  const demo: [string, string][] = [
    ["EDAD", tr("18 – 55 años")],
    [tr("GÉNERO"), "72% H · 28% M"],
    [tr("INTERÉS"), tr("Fútbol, F1, NBA")],
    [tr("PAÍS"), tr("MX · LATAM")],
  ];
  const dW = (W - M * 2) / demo.length;
  demo.forEach((d, i) => {
    const x = M + i * dW;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    set("text", C.cyan);
    doc.text(d[0], x, dy + 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    set("text", C.white);
    doc.text(d[1], x, dy + 20);
  });

  interiorFooter(3);

  // =====================================================================
  // PÁGINA 4 — DIFERENCIADORES (GREEN)
  // =====================================================================
  doc.addPage();
  interiorHeader(tr("Por qué elegirnos  ·  DelDeporte.com"), 4);
  kicker("03", tr("Diferenciadores"), 45, 4);
  const y4 = displayH(tr("Cuatro razones por las que las marcas invierten con nosotros."), 58, 3, 28);

  const diffs: [string, string, [number, number, number]][] = [
    [tr("Marcador en vivo"), tr("Resultados en tiempo real y calendario integrado de eventos globales."), C.green],
    [tr("Chat en vivo"), tr("Engagement altísimo durante partidos — la audiencia permanece más tiempo."), C.navy],
    [tr("Multimedia propio"), tr("Galerías, video y podcasts originales que amplían el patrocinio de marca."), C.amber],
    ["Macro-eventos", tr("Grandes torneos, GP de F1, Playoffs — cobertura con formatos dedicados."), C.navyDeep],
  ];
  const dCardW = (W - M * 2 - 6) / 2;
  const dCardH = 52;
  const dy0 = y4 + 14;
  diffs.forEach((d, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    drawWhiteCard(M + col * (dCardW + 6), dy0 + row * (dCardH + 6), dCardW, dCardH, d[2], d[0], d[1]);
  });
  interiorFooter(4);

  // =====================================================================
  // PÁGINAS 5–9 — TARIFARIO (alternando)
  // =====================================================================
  RATE_TABLES.forEach((t, idx) => {
    const pageNum = 5 + idx;
    doc.addPage();
    interiorHeader(tr("Tarifario {0}  ·  DelDeporte.com", [t.kicker]), pageNum);
    kicker(`04.${t.kicker}`, t.title, 45, pageNum);
    const yT = displayH(`${t.title}.`, 58, 2, 30);
    lead(
      idx === 0
        ? tr("Formatos, precios de referencia y detalle de inclusiones. Todo en USD, sin IVA.")
        : tr("Precios de referencia en USD. Tarifa final vía propuesta comercial firmada."),
      yT + 10,
    );

    const rowY0 = yT + 26;
    const rowH = 16;
    const colProd = M + 4;
    const colDet = M + 68;
    const colPrice = W - M - 4;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    set("text", C.softWhite);
    doc.text(t.headers[0]!.toUpperCase(), colProd, rowY0);
    doc.text(t.headers[1]!.toUpperCase(), colDet, rowY0);
    doc.text(t.headers[2]!.toUpperCase(), colPrice, rowY0, { align: "right" });

    t.rows.forEach((r, i) => {
      const ry = rowY0 + 6 + i * (rowH + 4);
      if (ry + rowH > H - 22) return;
      set("fill", C.white);
      doc.roundedRect(M, ry, W - M * 2, rowH, 3, 3, "F");
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      set("text", C.navy);
      const p = doc.splitTextToSize(r[0]!, 60);
      doc.text(p[0], colProd, ry + 10);
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      set("text", C.inkSoft);
      const d = doc.splitTextToSize(r[1]!, W - M * 2 - 68 - 40);
      doc.text(d[0], colDet, ry + 10);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      set("text", C.greenDeep);
      doc.text(r[2]!, colPrice, ry + 10, { align: "right" });
    });

    const legalY = rowY0 + 6 + t.rows.length * (rowH + 4) + 8;
    if (legalY < H - 24) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      set("text", C.softWhite);
      doc.text(
        tr("Precios en USD. IVA no incluido. Descuentos por compromisos trimestrales y anuales."),
        M,
        legalY,
      );
      if (idx === RATE_TABLES.length - 1 && legalY + 6 < H - 20) {
        doc.text(tr("Tarifas actualizadas — vigentes desde 2026."), M, legalY + 6);
      }
    }
    interiorFooter(pageNum);
  });

  // =====================================================================
  // PÁGINA 10 — CONVERSEMOS (GREEN top + NAVY bottom)
  // =====================================================================
  doc.addPage();
  set("fill", C.green);
  doc.rect(0, 0, W, H, "F");
  set("fill", C.greenOverlay);
  doc.circle(W + 15, 30, 55, "F");

  set("draw", C.softWhite);
  doc.setLineWidth(0.2);
  doc.line(M, 22, W - M, 22);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  set("text", C.softWhite);
  doc.text(tr("CONVERSEMOS  ·  DELDEPORTE.COM"), M, 17);
  doc.text(tr("DELDEPORTE.COM"), W - M, 17, { align: "right" });

  kicker("05", tr("Contacto"), 45, 2);
  const y10 = displayH(tr("Construyamos una campaña que valga la pena ver."), 58, 3, 30);
  lead(
    tr("Diseñamos paquetes a la medida para campañas de temporada, patrocinios de evento y alianzas anuales. Cuéntanos tu objetivo — te enviamos una propuesta."),
    y10 + 12,
  );

  // Bottom navy section
  const navyTop = 170;
  set("fill", C.navy);
  doc.rect(0, navyTop, W, H - navyTop, "F");
  set("fill", C.navyOverlay);
  doc.circle(W + 10, navyTop + 40, 60, "F");

  const ccW = (W - M * 2 - 8) / 2;
  const ccH = 72;
  const ccY = navyTop + 22;
  const contactCards: [string, string, string][] = [
    [tr("Comercial"), tr("Ventas, patrocinios y publicidad"), "contacto@deldeporte.com"],
    [tr("Redacción"), tr("México · Cobertura 24/7"), "deldeporte.com"],
  ];
  contactCards.forEach((c, i) => {
    const x = M + i * (ccW + 8);
    set("fill", C.white);
    doc.roundedRect(x, ccY, ccW, ccH, 4, 4, "F");
    set("fill", C.cyan);
    doc.rect(x + 10, ccY + 12, 8, 1, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    set("text", C.navy);
    doc.text(c[0], x + 10, ccY + 30);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    set("text", C.inkSoft);
    doc.text(c[1], x + 10, ccY + 40);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    set("text", C.navy);
    doc.text(c[2], x + 10, ccY + 60);
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  set("text", C.white);
  doc.text(tr("DELDEPORTE.COM"), M, H - 12);
  doc.setFont("helvetica", "normal");
  set("text", C.softWhite);
  doc.text(tr("Ciudad de México  ·  LATAM  ·  2026"), W - M, H - 12, { align: "right" });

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
      alert(tr("No se pudo generar el PDF. Intenta de nuevo."));
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div style={{ background: PAPER, color: INK }} className="theme-light min-h-screen antialiased">
      {/* ============ STICKY NAV ============ */}
      <header
        className="sticky top-0 z-50 border-b backdrop-blur-xl"
        style={{ background: "rgba(250,250,247,0.85)", borderColor: LINE }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex min-w-0 items-center gap-3">
            <img src={logoAsset.url} alt="DelDeporte.com" className="h-8 w-auto shrink-0 object-contain sm:h-9" />
            <span
              className="hidden truncate text-[11px] font-bold uppercase tracking-[0.2em] sm:inline"
              style={{ color: MUTED }}
            >{tr("Media Kit · 2026")}</span>
          </div>
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="group inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold text-white transition-all hover:opacity-90 disabled:opacity-60 sm:px-5 sm:py-2.5 sm:text-sm"
            style={{ background: INK }}
          >
            <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
            <span className="hidden sm:inline">{downloading ? "Generando…" : tr("Descargar PDF")}</span>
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
                <span className="inline-block h-1.5 w-1.5 rounded-full" style={{ background: GREEN }} />{tr("Media Kit — MMXXVI")}</div>
              <h1
                className="text-[44px] font-black leading-[0.95] tracking-tight sm:text-6xl lg:text-[84px]"
                style={{ color: INK, letterSpacing: "-0.03em" }}
              >{tr("Media Kit.")}<br />
                <span style={{ color: GREEN }}>{tr("Deporte 24/7.")}</span>
              </h1>
              <p
                className="mt-8 max-w-xl text-base leading-relaxed sm:text-lg"
                style={{ color: INK_SOFT }}
              >{tr("Portal deportivo digital con cobertura ininterrumpida. Fútbol, Fórmula 1, NBA, tenis, NFL y MotoGP — donde tu marca se encuentra con audiencias que viven el deporte en tiempo real.")}</p>
              <div className="mt-10 flex flex-wrap items-center gap-3">
                <button
                  onClick={handleDownload}
                  disabled={downloading}
                  className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-white transition hover:opacity-90 disabled:opacity-60"
                  style={{ background: INK }}
                >
                  <Download className="h-4 w-4" />
                  {downloading ? tr("Generando PDF…") : tr("Descargar Media Kit")}
                </button>
                <a
                  href="mailto:contacto@deldeporte.com"
                  className="inline-flex items-center gap-2 rounded-full border px-6 py-3 text-sm font-semibold transition hover:bg-white"
                  style={{ borderColor: LINE, color: INK }}
                >{tr("Hablemos ")}<ArrowUpRight className="h-4 w-4" />
                </a>
              </div>
            </div>

            {/* Right side — logo mark */}
            <div className="hidden lg:block">
              <div
                className="flex aspect-square items-center justify-center rounded-3xl border p-10"
                style={{ borderColor: LINE, background: "#fff" }}
              >
                <img src={logoVerticalAsset.url} alt="DelDeporte.com" className="h-full w-full object-contain" />
              </div>
            </div>
          </div>

          {/* Bottom meta strip */}
          <div
            className="mt-16 grid grid-cols-2 gap-6 border-t pt-8 sm:grid-cols-4 sm:gap-8"
            style={{ borderColor: LINE }}
          >
            {[
              [tr("Cobertura"), "24 / 7"],
              [tr("Deportes"), "7 pilares"],
              [tr("País"), tr("México")],
              [tr("Idioma"), tr("Español")],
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
      <Section kicker={tr("01 — Introducción")} title={tr("Cobertura que no descansa.")}>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_1fr]">
          <p className="text-lg leading-relaxed sm:text-xl" style={{ color: INK_SOFT }}>{tr("DelDeporte.com combina velocidad informativa, contenido multimedia y experiencias interactivas en vivo para conectar marcas con audiencias apasionadas por el deporte en México y Latinoamérica.")}</p>
          <div>
            <div className="mb-4 text-[10px] font-bold uppercase tracking-[0.18em]" style={{ color: MUTED }}>{tr("Pilares")}</div>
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
            <h3 className="text-xl font-bold sm:text-2xl" style={{ color: INK }}>{tr("Brand safety verificable")}</h3>
            <p className="mt-2 text-base leading-relaxed" style={{ color: INK_SOFT }}>{tr("Política editorial pública, proceso documentado de verificación de hechos y política de corrección de errores. Un entorno seguro para tu marca — sin el ruido de portales no verificados.")}</p>
          </div>
        </div>
      </Section>

      {/* ============ DIFERENCIADORES ============ */}
      <Section kicker={tr("02 — Diferenciadores")} title={tr("Por qué elegirnos.")} dark>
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
      <Section kicker={tr("03 — Audiencia")} title={tr("Números que importan.")}>
        <p className="mb-12 max-w-2xl text-lg leading-relaxed" style={{ color: INK_SOFT }}>{tr("Métricas de tráfico y consumo — cifras estimadas actualizadas periódicamente con datos reales de Analytics.")}</p>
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
      <Section kicker={tr("04 — Tarifario")} title={tr("Formatos y precios.")}>
        <p className="mb-12 max-w-2xl text-lg leading-relaxed" style={{ color: INK_SOFT }}>{tr("Precios de referencia en USD, sin IVA. Todos los paquetes se cierran mediante propuesta comercial firmada.")}</p>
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
        >{tr("Precios expresados en dólares estadounidenses (USD), referenciales y sujetos a cambio sin previo aviso. No incluyen IVA. Las tarifas finales se confirmarán mediante propuesta comercial firmada por ambas partes.")}</div>
        <p className="mt-4 text-[11px] italic" style={{ color: MUTED }}>{tr("Tarifas actualizadas — vigentes desde 2026.")}</p>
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
          <div className="mb-4 text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: GREEN }}>{tr("05 — Contacto")}</div>
          <h2
            className="text-5xl font-black leading-[0.95] tracking-tight text-white sm:text-6xl lg:text-7xl"
            style={{ letterSpacing: "-0.03em" }}
          >{tr("Hablemos.")}</h2>
          <p className="mt-6 max-w-xl text-base leading-relaxed sm:text-lg" style={{ color: "#B8C0D0" }}>{tr("Diseñamos paquetes a la medida para campañas de temporada, patrocinios de evento y alianzas anuales. Cuéntanos tu objetivo — te enviamos una propuesta.")}</p>

          <div className="mt-10 flex flex-wrap gap-3">
            <a
              href="mailto:contacto@deldeporte.com"
              className="inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-semibold text-black transition hover:opacity-90"
              style={{ background: GREEN }}
            >
              <Mail className="h-4 w-4" />{tr("contacto@deldeporte.com")}</a>
            <button
              onClick={handleDownload}
              disabled={downloading}
              className="inline-flex items-center gap-2 rounded-full border border-white/20 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/5 disabled:opacity-60"
            >
              <Download className="h-4 w-4" />
              {downloading ? tr("Generando PDF…") : tr("Descargar Media Kit")}
            </button>
          </div>

          {/* Contact grid */}
          <div className="mt-16 grid gap-x-8 gap-y-8 border-t border-white/10 pt-10 sm:grid-cols-2 lg:grid-cols-4">
            {[
              [tr("Email"), "contacto@deldeporte.com"],
              [tr("Sitio"), "deldeporte.com"],
              ["Instagram", "@deldeporte.oficial"],
              [tr("Redacción"), tr("Ciudad de México, MX")],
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
            <img src={logoAsset.url} alt="DelDeporte.com" className="h-7 w-auto object-contain" />
            <span className="text-xs" style={{ color: MUTED }}>{tr("© {0} DelDeporte.com — Media Kit MMXXVI", [new Date().getFullYear()])}</span>
          </div>
          <div className="flex items-center gap-4 text-xs" style={{ color: MUTED }}>
            <a href="https://www.instagram.com/deldeporte.oficial/" className="inline-flex items-center gap-1 hover:opacity-70">
              <Instagram className="h-3.5 w-3.5" />{tr(" Instagram")}</a>
            <a href={lp("/politica-editorial")} className="hover:opacity-70">{tr("Política editorial")}</a>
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
        <div className="mb-3 text-[10px] font-bold uppercase tracking-[0.2em]" style={{ color: dark ? GREEN : GREEN_DEEP }}>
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
