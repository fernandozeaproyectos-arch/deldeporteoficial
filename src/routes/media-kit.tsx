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
import logoWhiteAsset from "@/assets/deldeporte-logo-white.png.asset.json";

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
  const logoWhite = await loadDataURL(logoWhiteAsset.url);

  // ---- palette (Sinergia-style, adapted to DelDeporte green) ----
  const C = {
    navy: [15, 42, 74] as [number, number, number],
    navyDeep: [10, 26, 50] as [number, number, number],
    navyOverlay: [20, 55, 100] as [number, number, number],
    paper: [245, 247, 250] as [number, number, number],
    white: [255, 255, 255] as [number, number, number],
    ink: [15, 42, 74] as [number, number, number],
    inkSoft: [80, 90, 110] as [number, number, number],
    muted: [155, 165, 180] as [number, number, number],
    line: [220, 226, 235] as [number, number, number],
    green: [31, 162, 74] as [number, number, number],
    greenDeep: [15, 107, 46] as [number, number, number],
    cyan: [56, 189, 248] as [number, number, number],
    amber: [245, 158, 11] as [number, number, number],
  };

  const set = (kind: "fill" | "text" | "draw", c: [number, number, number]) => {
    if (kind === "fill") doc.setFillColor(c[0], c[1], c[2]);
    if (kind === "text") doc.setTextColor(c[0], c[1], c[2]);
    if (kind === "draw") doc.setDrawColor(c[0], c[1], c[2]);
  };

  const TOTAL = 10;

  const interiorFooter = (n: number) => {
    // top rule + top kickers
    // (drawn per-page in the header helper)
    set("draw", C.line);
    doc.setLineWidth(0.2);
    doc.line(M, H - 16, W - M, H - 16);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    set("text", C.muted);
    doc.text("DELDEPORTE.COM  ·  MEDIA KIT 2026", M, H - 10);
    doc.text(`${String(n).padStart(2, "0")} / ${String(TOTAL).padStart(2, "0")}`, W - M, H - 10, { align: "right" });
  };

  const interiorHeader = (leftKicker: string) => {
    // paper bg
    set("fill", C.paper);
    doc.rect(0, 0, W, H, "F");
    // top rule + top kickers
    set("draw", C.line);
    doc.setLineWidth(0.2);
    doc.line(M, 22, W - M, 22);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    set("text", C.muted);
    doc.text(leftKicker.toUpperCase(), M, 17);
    doc.text("DELDEPORTE.COM", W - M, 17, { align: "right" });
  };

  const kicker = (n: string, label: string, y: number) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(9);
    set("text", C.green);
    doc.text(`${n} — ${label.toUpperCase()}`, M, y);
  };

  // Auto-scaling display headline (huge, tight leading)
  const displayH = (text: string, y: number, maxLines = 3, startSize = 34) => {
    let size = startSize;
    doc.setFont("helvetica", "bold");
    set("text", C.navy);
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
    set("text", C.inkSoft);
    const lines = doc.splitTextToSize(text, maxWidth);
    doc.text(lines, M, y);
    return y + lines.length * 5;
  };

  // =====================================================================
  // PÁGINA 1 — PORTADA
  // =====================================================================
  set("fill", C.navy);
  doc.rect(0, 0, W, H, "F");
  // Decorative overlapping circles (Sinergia-style)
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
  doc.text("MEDIA KIT  ·  EDICIÓN 2026", M, 22);

  // Top-right logo
  doc.addImage(logo, "PNG", W - M - 45, 12, 45, 18);

  // Massive headline
  doc.setFont("helvetica", "bold");
  set("text", C.white);
  const heroLines = ["Cobertura deportiva", "en tiempo real", "para marcas que", "juegan en serio."];
  const heroSize = 34;
  doc.setFontSize(heroSize);
  heroLines.forEach((ln, i) => doc.text(ln, M, 85 + i * 15));

  // Subtitle
  doc.setFont("helvetica", "normal");
  doc.setFontSize(12);
  set("text", [200, 215, 235]);
  const sub = doc.splitTextToSize(
    "Portal deportivo digital 24/7 — Mundial 2026, F1, NBA, tenis y más. México y LATAM.",
    W - M * 2 - 30,
  );
  doc.text(sub, M, 160);

  // Three info cards at bottom
  const cardY = 220;
  const cardH = 42;
  const cardW = (W - M * 2 - 8) / 3;
  const cards: [string, string][] = [
    ["AUDIENCIA", "Hinchas y aficionados en México y LATAM"],
    ["FORMATO", "Editorial, en vivo, video y podcast"],
    ["PRESENCIA", "Web, redes, newsletter y eventos"],
  ];
  cards.forEach((c, i) => {
    const x = M + i * (cardW + 4);
    // subtle translucent card (simulate with lighter navy)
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

  // =====================================================================
  // PÁGINA 2 — QUIÉNES SOMOS
  // =====================================================================
  doc.addPage();
  interiorHeader("Manifiesto  ·  DelDeporte.com");
  kicker("01", "Quiénes somos", 45);
  const y2 = displayH("Cobertura deportiva hecha con criterio editorial.", 58, 3, 30);
  let y = lead(
    "DelDeporte.com es un portal deportivo digital con cobertura ininterrumpida 24/7, especializado en las disciplinas de mayor audiencia en México y LATAM. Combinamos velocidad informativa, contenido multimedia y experiencias interactivas en vivo para conectar a marcas con audiencias que viven el deporte en tiempo real.",
    y2 + 12,
    W - M * 2,
  );

  // 4 pillar cards (2x2)
  y += 12;
  const pillars: [string, string, [number, number, number]][] = [
    ["Editorial", "Estándar profesional. Sin clickbait.", C.navy],
    ["Verificación", "Política de fact-checking y correcciones pública.", C.cyan],
    ["Transparencia", "Contenido patrocinado siempre etiquetado.", C.green],
    ["Enfoque", "Historias útiles para audiencias apasionadas.", C.amber],
  ];
  const pW = (W - M * 2 - 6) / 2;
  const pH = 44;
  pillars.forEach((p, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const px = M + col * (pW + 6);
    const py = y + row * (pH + 6);
    set("fill", C.white);
    doc.roundedRect(px, py, pW, pH, 3, 3, "F");
    // colored dot
    set("fill", p[2]);
    doc.circle(px + 10, py + 12, 2.4, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    set("text", C.navy);
    doc.text(p[0], px + 10, py + 24);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    set("text", C.inkSoft);
    const lns = doc.splitTextToSize(p[1], pW - 20);
    doc.text(lns, px + 10, py + 32);
  });
  interiorFooter(2);

  // =====================================================================
  // PÁGINA 3 — AUDIENCIA
  // =====================================================================
  doc.addPage();
  interiorHeader("Audiencia  ·  DelDeporte.com");
  kicker("02", "A quién llegamos", 45);
  const y3 = displayH("Una audiencia que vive el deporte.", 58, 2, 30);
  lead("Hinchas, aficionados y compradores deportivos en México y LATAM.", y3 + 10);

  // 6 big stat cards (3x2) with colored dots
  const stats: [string, string, [number, number, number]][] = [
    ["100K – 120K", "visitas mensuales", C.navy],
    ["75K – 80K", "usuarios únicos", C.cyan],
    ["10K – 20K", "pico día de partido", C.green],
    ["3K – 4K", "promedio diario", C.amber],
    ["2:30 – 3:30", "min. tiempo promedio", C.navy],
    ["Instagram", "@deldeporte.oficial", C.cyan],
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
  const dy = sy0 + 2 * (sH + 4) + 10;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  set("text", C.navy);
  doc.text("Perfil de audiencia", M, dy);
  set("draw", C.line);
  doc.setLineWidth(0.2);
  doc.line(M, dy + 4, W - M, dy + 4);
  const demo: [string, string][] = [
    ["EDAD", "18 – 55 años"],
    ["GÉNERO", "72% H · 28% M"],
    ["INTERÉS", "Fútbol, F1, NBA"],
    ["PAÍS", "MX · LATAM"],
  ];
  const dW = (W - M * 2) / demo.length;
  demo.forEach((d, i) => {
    const x = M + i * dW;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    set("text", C.muted);
    doc.text(d[0], x, dy + 12);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    set("text", C.navy);
    doc.text(d[1], x, dy + 20);
  });

  interiorFooter(3);

  // =====================================================================
  // PÁGINA 4 — DIFERENCIADORES
  // =====================================================================
  doc.addPage();
  interiorHeader("Por qué elegirnos  ·  DelDeporte.com");
  kicker("03", "Diferenciadores", 45);
  const y4 = displayH("Cuatro razones por las que las marcas invierten con nosotros.", 58, 3, 28);

  const diffs: [string, string, [number, number, number]][] = [
    ["Marcador en vivo", "Resultados en tiempo real y calendario integrado de eventos globales.", C.green],
    ["Chat en vivo", "Engagement altísimo durante partidos — la audiencia permanece más tiempo.", C.cyan],
    ["Multimedia propio", "Galerías, video y podcasts originales que amplían el patrocinio de marca.", C.amber],
    ["Macro-eventos", "Mundial 2026, GP de F1, Playoffs — cobertura con formatos dedicados.", C.navy],
  ];
  const dCardW = (W - M * 2 - 6) / 2;
  const dCardH = 52;
  const dy0 = y4 + 14;
  diffs.forEach((d, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = M + col * (dCardW + 6);
    const py = dy0 + row * (dCardH + 6);
    set("fill", C.white);
    doc.roundedRect(x, py, dCardW, dCardH, 3, 3, "F");
    set("fill", d[2]);
    doc.circle(x + 10, py + 12, 2.6, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    set("text", C.navy);
    doc.text(d[0], x + 10, py + 26);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(10);
    set("text", C.inkSoft);
    const lns = doc.splitTextToSize(d[1], dCardW - 20);
    doc.text(lns, x + 10, py + 36);
  });
  interiorFooter(4);

  // =====================================================================
  // PÁGINAS 5–9 — TARIFARIO (una tabla por página, filas como pill cards)
  // =====================================================================
  RATE_TABLES.forEach((t, idx) => {
    doc.addPage();
    interiorHeader(`Tarifario ${t.kicker}  ·  DelDeporte.com`);
    kicker(`04.${t.kicker}`, t.title, 45);
    const yT = displayH(`${t.title}.`, 58, 2, 30);
    lead(
      idx === 0
        ? "Formatos, precios de referencia y detalle de inclusiones. Todo en USD, sin IVA."
        : "Precios de referencia en USD. Tarifa final vía propuesta comercial firmada.",
      yT + 10,
    );

    // Column header (tiny uppercase, no fill)
    const rowY0 = yT + 26;
    const rowH = 16;
    const colProd = M + 4;
    const colDet = M + 68;
    const colPrice = W - M - 4;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    set("text", C.muted);
    doc.text(t.headers[0]!.toUpperCase(), colProd, rowY0);
    doc.text(t.headers[1]!.toUpperCase(), colDet, rowY0);
    doc.text(t.headers[2]!.toUpperCase(), colPrice, rowY0, { align: "right" });

    // Rows as separate white pill cards
    t.rows.forEach((r, i) => {
      const ry = rowY0 + 6 + i * (rowH + 4);
      if (ry + rowH > H - 22) return;
      set("fill", C.white);
      doc.roundedRect(M, ry, W - M * 2, rowH, 3, 3, "F");
      // Product (bold navy)
      doc.setFont("helvetica", "bold");
      doc.setFontSize(11);
      set("text", C.navy);
      const p = doc.splitTextToSize(r[0]!, 60);
      doc.text(p[0], colProd, ry + 10);
      // Detail
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      set("text", C.inkSoft);
      const d = doc.splitTextToSize(r[1]!, W - M * 2 - 68 - 40);
      doc.text(d[0], colDet, ry + 10);
      // Price
      doc.setFont("helvetica", "bold");
      doc.setFontSize(12);
      set("text", C.greenDeep);
      doc.text(r[2]!, colPrice, ry + 10, { align: "right" });
    });

    // Legal footnote
    const legalY = rowY0 + 6 + t.rows.length * (rowH + 4) + 8;
    if (legalY < H - 24) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(8);
      set("text", C.muted);
      doc.text(
        "Precios en USD. IVA no incluido. Descuentos por compromisos trimestrales y anuales.",
        M,
        legalY,
      );
    }
    interiorFooter(5 + idx);
  });

  // =====================================================================
  // PÁGINA 10 — CONVERSEMOS (mitad paper + mitad navy con cards)
  // =====================================================================
  doc.addPage();
  // Top half (paper)
  set("fill", C.paper);
  doc.rect(0, 0, W, H, "F");
  // Top rule
  set("draw", C.line);
  doc.setLineWidth(0.2);
  doc.line(M, 22, W - M, 22);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  set("text", C.muted);
  doc.text("CONVERSEMOS  ·  DELDEPORTE.COM", M, 17);

  kicker("05", "Contacto", 45);
  const y10 = displayH("Construyamos una campaña que valga la pena ver.", 58, 3, 30);
  lead(
    "Diseñamos paquetes a la medida para campañas de temporada, patrocinios de evento y alianzas anuales. Cuéntanos tu objetivo — te enviamos una propuesta.",
    y10 + 12,
  );

  // Bottom navy section with white contact cards
  const navyTop = 170;
  set("fill", C.navy);
  doc.rect(0, navyTop, W, H - navyTop, "F");
  // Decorative circle
  set("fill", C.navyOverlay);
  doc.circle(W + 10, navyTop + 40, 60, "F");

  const ccW = (W - M * 2 - 8) / 2;
  const ccH = 72;
  const ccY = navyTop + 22;
  const contactCards: [string, string, string][] = [
    ["Comercial", "Ventas, patrocinios y publicidad", "contacto@deldeporte.com"],
    ["Redacción", "México · Cobertura 24/7", "deldeporte.com"],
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

  // Footer inside navy
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8);
  set("text", C.white);
  doc.text("DELDEPORTE.COM", M, H - 12);
  doc.setFont("helvetica", "normal");
  set("text", [180, 200, 220]);
  doc.text("Ciudad de México  ·  LATAM  ·  2026", W - M, H - 12, { align: "right" });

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
