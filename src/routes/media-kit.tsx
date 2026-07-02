import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Download, Mail, MessageCircle, Trophy, Radio, Users, Zap, ShieldCheck, ChevronRight } from "lucide-react";
import logoAsset from "@/assets/deldeporte-logo.png.asset.json";

export const Route = createFileRoute("/media-kit")({
  component: MediaKitPage,
  head: () => ({
    meta: [
      { title: "Media Kit 2026 | DelDeporte.com" },
      { name: "description", content: "Media Kit oficial de DelDeporte.com — tarifario, formatos publicitarios y oportunidades de patrocinio deportivo para marcas en México." },
      { property: "og:title", content: "Media Kit 2026 — DelDeporte.com" },
      { property: "og:description", content: "Descubre nuestros formatos publicitarios, audiencia y tarifas. Cobertura deportiva 24/7 en México." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

// =====================================================================
// TARIFARIO — fuente única de verdad. Editable sin tocar diseño.
// =====================================================================
const RATE_TABLES: {
  id: string;
  title: string;
  headers: string[];
  rows: string[][];
}[] = [
  {
    id: "contenido",
    title: "A. Contenido patrocinado",
    headers: ["Producto", "Incluye", "Tarifa (USD)"],
    rows: [
      ["Nota / resultado patrocinado", "Redacción + publicación", "$80 – $150"],
      ["Artículo patrocinado / publirreportaje", "Redacción + etiqueta transparente + difusión en redes", "$200 – $400"],
      ["Cobertura de evento en vivo (con chat)", "Cobertura completa + interacción en tiempo real", "$250 – $500"],
      ["Entrevista / perfil de atleta o marca", "Producción, edición y publicación", "$200 – $350"],
    ],
  },
  {
    id: "display",
    title: "B. Publicidad display",
    headers: ["Formato", "Ubicación", "Tarifa (USD)"],
    rows: [
      ["Banner Home", "Página principal", "$250 – $500 /mes"],
      ["Banner de sección", "Fútbol / F1 / NBA / Tenis / NFL / MotoGP", "$130 – $280 /mes"],
      ["Banner en marcador en vivo", "Alta visibilidad durante partidos", "$150 – $350 /mes"],
    ],
  },
  {
    id: "producto",
    title: "C. Patrocinios de producto",
    headers: ["Producto", "Detalle", "Tarifa (USD)"],
    rows: [
      ['"Patrocinado por" en resultados en vivo', "Presencia de marca fija en el módulo de marcador", "$300 – $700 /mes"],
      ["Patrocinio de calendario de eventos", "Logo/mención en el calendario deportivo", "$150 – $300 /mes"],
      ["Mención / spot en podcast", "Lectura de marca en episodio", "$80 – $200 por episodio"],
    ],
  },
  {
    id: "social",
    title: "D. Redes sociales y newsletter",
    headers: ["Producto", "Detalle", "Tarifa (USD)"],
    rows: [
      ["Post patrocinado IG/TikTok", "Publicación única", "$70 – $200"],
      ["Mención en newsletter", "Espacio dedicado en boletín", "$90 – $180"],
    ],
  },
  {
    id: "combo",
    title: "E. Paquetes combo",
    headers: ["Paquete", "Incluye", "Tarifa (USD)"],
    rows: [
      ["Lanzamiento", "Nota + banner 1 mes + 1 post en redes", "$350 – $600"],
      ["Presencia Trimestral", "3 notas + banner sección + newsletter", "$900 – $1,500"],
      ["Alianza Anual", "Cobertura recurrente + patrocinio de marcador en vivo + reportes", "$4,000 – $7,000"],
      ["Paquete a la medida", "Combinación personalizada según objetivos, deporte o presupuesto", "Cotización personalizada"],
    ],
  },
];

const NAVY = "#0F2A4A";
const GREEN = "#2EA84A";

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
  const PAGE_W = 210;
  const PAGE_H = 297;
  const MARGIN = 18;
  const logo = await loadLogoDataURL();

  // ---------- Página helpers ----------
  const drawFooter = (pageNum: number, dark = false) => {
    // Marca de agua discreta
    doc.addImage(logo, "PNG", MARGIN, PAGE_H - 14, 18, 6);
    doc.setFontSize(8);
    doc.setTextColor(dark ? 200 : 120);
    doc.text("deldeporte.com  ·  Media Kit 2026", PAGE_W / 2, PAGE_H - 8, { align: "center" });
    doc.setTextColor(dark ? 255 : 46, dark ? 255 : 168, dark ? 255 : 74);
    doc.setTextColor(46, 168, 74);
    doc.text(String(pageNum), PAGE_W - MARGIN, PAGE_H - 8, { align: "right" });
    doc.setTextColor(0, 0, 0);
  };

  const fillPage = (color: [number, number, number]) => {
    doc.setFillColor(color[0], color[1], color[2]);
    doc.rect(0, 0, PAGE_W, PAGE_H, "F");
  };

  const sectionTitle = (text: string, y: number, dark = false) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(dark ? 255 : 15, dark ? 255 : 42, dark ? 255 : 74);
    doc.text(text, MARGIN, y);
    doc.setDrawColor(46, 168, 74);
    doc.setLineWidth(1.2);
    doc.line(MARGIN, y + 3, MARGIN + 40, y + 3);
    doc.setTextColor(0, 0, 0);
  };

  const body = (text: string, x: number, y: number, opts: { size?: number; maxWidth?: number; color?: [number, number, number]; bold?: boolean } = {}) => {
    doc.setFont("helvetica", opts.bold ? "bold" : "normal");
    doc.setFontSize(opts.size ?? 11);
    const c = opts.color ?? [40, 40, 40];
    doc.setTextColor(c[0], c[1], c[2]);
    const lines = doc.splitTextToSize(text, opts.maxWidth ?? PAGE_W - MARGIN * 2);
    doc.text(lines, x, y);
    return lines.length * ((opts.size ?? 11) * 0.42);
  };

  // ---------- PORTADA (dark) ----------
  fillPage([10, 22, 40]);
  // Diagonal verde
  doc.setFillColor(46, 168, 74);
  doc.triangle(0, PAGE_H, PAGE_W, PAGE_H, PAGE_W, PAGE_H - 45, "F");
  doc.setFillColor(15, 42, 74);
  doc.triangle(0, PAGE_H, PAGE_W * 0.55, PAGE_H, 0, PAGE_H - 30, "F");

  // Logo grande centrado
  doc.addImage(logo, "PNG", (PAGE_W - 110) / 2, 55, 110, 55);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(10);
  doc.setTextColor(46, 168, 74);
  doc.text("V I V E   E L   D E P O R T E   ·   S I E N T E   L A   P A S I Ó N", PAGE_W / 2, 130, { align: "center" });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(42);
  doc.setTextColor(255, 255, 255);
  doc.text("MEDIA KIT", PAGE_W / 2, 170, { align: "center" });
  doc.setFontSize(48);
  doc.setTextColor(46, 168, 74);
  doc.text("2026", PAGE_W / 2, 188, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(11);
  doc.setTextColor(220, 230, 240);
  doc.text("Portal deportivo digital · Cobertura 24/7", PAGE_W / 2, 210, { align: "center" });
  doc.text("Fútbol · F1 · NBA · Tenis · NFL · MotoGP · Historias", PAGE_W / 2, 218, { align: "center" });

  doc.setFontSize(10);
  doc.setTextColor(255, 255, 255);
  doc.text("contacto@deldeporte.com  ·  deldeporte.com", PAGE_W / 2, 268, { align: "center" });

  // ---------- P2: Quiénes somos ----------
  doc.addPage();
  sectionTitle("Quiénes somos", 35);
  let y = 50;
  y += body(
    "DelDeporte.com es un portal deportivo digital con cobertura ininterrumpida 24/7, especializado en las disciplinas de mayor audiencia en México y Latinoamérica. Combinamos velocidad informativa, contenido multimedia y experiencias interactivas en vivo para conectar a marcas con audiencias apasionadas por el deporte.",
    MARGIN, y, { maxWidth: PAGE_W - MARGIN * 2 },
  );
  y += 8;
  body("Pilares de contenido", MARGIN, y, { bold: true, size: 13, color: [15, 42, 74] });
  y += 8;
  const pillars = ["Fútbol", "Fórmula 1", "NBA", "Tenis", "NFL", "MotoGP", "Historias"];
  pillars.forEach((p, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const x = MARGIN + col * 58;
    const py = y + row * 14;
    doc.setFillColor(46, 168, 74);
    doc.roundedRect(x, py, 54, 10, 2, 2, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(10);
    doc.text(p, x + 27, py + 6.5, { align: "center" });
  });
  y += 14 * Math.ceil(pillars.length / 3) + 10;

  body("Sello de calidad y brand safety", MARGIN, y, { bold: true, size: 13, color: [15, 42, 74] });
  y += 8;
  y += body(
    "Contamos con política editorial pública, proceso documentado de verificación de hechos y política de corrección de errores. Esto garantiza a nuestros anunciantes un entorno seguro para su marca, alejado del contenido no verificado que caracteriza a otros portales deportivos.",
    MARGIN, y, { maxWidth: PAGE_W - MARGIN * 2 },
  );
  drawFooter(2);

  // ---------- P3: Diferenciadores ----------
  doc.addPage();
  sectionTitle("Diferenciadores", 35);
  y = 55;
  const diffs = [
    ["Marcador y resultados en vivo", "Actualización en tiempo real de partidos, con calendario integrado de eventos deportivos globales."],
    ["Chat en vivo durante eventos", "Activo de altísimo engagement, poco común en portales deportivos regionales — la audiencia se queda más tiempo."],
    ["Galerías, video y podcasts propios", "Formatos multimedia originales que amplían las oportunidades de patrocinio de marca."],
    ["Cobertura de macro-eventos", "Presencia activa en eventos de gran audiencia (Mundial 2026, Grandes Premios, Playoffs) con formatos dedicados."],
  ];
  diffs.forEach((d) => {
    doc.setFillColor(15, 42, 74);
    doc.circle(MARGIN + 3, y - 2, 2.2, "F");
    body(d[0]!, MARGIN + 10, y, { bold: true, size: 12, color: [15, 42, 74] });
    y += 6;
    y += body(d[1]!, MARGIN + 10, y, { maxWidth: PAGE_W - MARGIN * 2 - 10, size: 10, color: [60, 60, 60] });
    y += 8;
  });
  drawFooter(3);

  // ---------- P4: Audiencia ----------
  doc.addPage();
  sectionTitle("Audiencia y alcance", 35);
  y = 55;
  const stats = [
    ["Visitas mensuales", "100.000 – 120.000"],
    ["Usuarios únicos", "75.000 – 80.000"],
    ["Instagram", "—"],
    ["Promedio diario", "3.000 – 4.000"],
    ["Pico día de partido", "10.000 – 20.000"],
    ["Tiempo promedio", "2:30 – 3:30 minutos"],
  ];
  stats.forEach((s, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = MARGIN + col * ((PAGE_W - MARGIN * 2) / 2 + 2);
    const py = y + row * 32;
    const w = (PAGE_W - MARGIN * 2) / 2 - 2;
    doc.setFillColor(245, 247, 250);
    doc.roundedRect(x, py, w, 28, 3, 3, "F");
    doc.setDrawColor(46, 168, 74);
    doc.setLineWidth(0.6);
    doc.line(x, py, x, py + 28);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    doc.setTextColor(15, 42, 74);
    doc.text(s[1]!, x + 6, py + 14);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    doc.setTextColor(90, 90, 90);
    doc.text(s[0]!, x + 6, py + 22);
  });
  y += 32 * Math.ceil(stats.length / 2) + 10;
  doc.setFillColor(255, 244, 200);
  doc.roundedRect(MARGIN, y, PAGE_W - MARGIN * 2, 16, 2, 2, "F");
  body(
    "Cifras estimadas de posicionamiento — se actualizarán con datos reales de Analytics antes de publicar.",
    MARGIN + 4, y + 10, { size: 9, color: [110, 80, 0] },
  );
  drawFooter(4);

  // ---------- P5-P7: Tarifario ----------
  let currentPage = 5;
  for (let i = 0; i < RATE_TABLES.length; i++) {
    const t = RATE_TABLES[i]!;
    doc.addPage();
    sectionTitle(i === 0 ? "Formatos y tarifas" : t.title, 35);
    if (i === 0) {
      body(t.title, MARGIN, 48, { bold: true, size: 13, color: [46, 168, 74] });
    }
    autoTable(doc, {
      startY: i === 0 ? 55 : 48,
      head: [t.headers],
      body: t.rows,
      margin: { left: MARGIN, right: MARGIN },
      styles: { fontSize: 9.5, cellPadding: 3.5, valign: "middle", textColor: [40, 40, 40] },
      headStyles: { fillColor: [15, 42, 74], textColor: [255, 255, 255], fontStyle: "bold" },
      alternateRowStyles: { fillColor: [245, 249, 246] },
      columnStyles: { 2: { fontStyle: "bold", textColor: [46, 168, 74], halign: "right" } },
      pageBreak: "avoid",
      rowPageBreak: "avoid",
    });
    drawFooter(currentPage++);
  }

  // ---------- Página CTA paquete a la medida ----------
  doc.addPage();
  fillPage([15, 42, 74]);
  doc.setFillColor(46, 168, 74);
  doc.rect(0, 0, PAGE_W, 8, "F");
  doc.rect(0, PAGE_H - 8, PAGE_W, 8, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(28);
  doc.setTextColor(255, 255, 255);
  const ctaLines = doc.splitTextToSize("¿Buscas algo distinto?", PAGE_W - MARGIN * 2);
  doc.text(ctaLines, PAGE_W / 2, 90, { align: "center" });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(13);
  doc.setTextColor(220, 230, 240);
  const desc = doc.splitTextToSize(
    "Diseñamos paquetes a la medida para campañas de temporada, patrocinios de evento o alianzas anuales. Cotiza tu caso con nuestro equipo comercial.",
    PAGE_W - MARGIN * 2 - 20,
  );
  doc.text(desc, PAGE_W / 2, 120, { align: "center" });

  doc.setFillColor(46, 168, 74);
  doc.roundedRect(PAGE_W / 2 - 45, 165, 90, 16, 3, 3, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  doc.setTextColor(255, 255, 255);
  doc.text("COTIZAR CASO ESPECIAL", PAGE_W / 2, 175, { align: "center" });

  doc.setFontSize(11);
  doc.setTextColor(255, 255, 255);
  doc.text("contacto@deldeporte.com", PAGE_W / 2, 205, { align: "center" });
  doc.setFontSize(10);
  doc.setTextColor(200, 210, 220);
  doc.text("Instagram @deldeporte.oficial  ·  TikTok @deldeporte", PAGE_W / 2, 213, { align: "center" });
  drawFooter(currentPage++, true);

  // ---------- Contacto & legal ----------
  doc.addPage();
  sectionTitle("Contacto", 35);
  y = 55;
  body("Departamento comercial DelDeporte.com", MARGIN, y, { bold: true, size: 13, color: [15, 42, 74] });
  y += 10;
  y += body("Email:  contacto@deldeporte.com", MARGIN, y, { size: 11 });
  y += 4;
  y += body("Sitio:  https://deldeporte.com", MARGIN, y, { size: 11 });
  y += 4;
  y += body("País de redacción:  México", MARGIN, y, { size: 11 });
  y += 4;
  y += body("Instagram:  @deldeporte.oficial", MARGIN, y, { size: 11 });
  y += 4;
  y += body("TikTok:  @deldeporte", MARGIN, y, { size: 11 });
  y += 14;

  doc.setDrawColor(220, 220, 220);
  doc.line(MARGIN, y, PAGE_W - MARGIN, y);
  y += 8;
  body("Notas legales", MARGIN, y, { bold: true, size: 11, color: [15, 42, 74] });
  y += 6;
  body(
    "Los precios están expresados en dólares estadounidenses (USD), son referenciales y están sujetos a cambio sin previo aviso. No incluyen IVA. Tipo de cambio referencial al momento de la cotización. Las tarifas finales se confirmarán mediante propuesta comercial firmada por ambas partes.",
    MARGIN, y, { size: 9.5, color: [80, 80, 80], maxWidth: PAGE_W - MARGIN * 2 },
  );
  drawFooter(currentPage);

  doc.save("DelDeporte-MediaKit-2026.pdf");
}

// =====================================================================
// COMPONENTE WEB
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
    <div className="min-h-screen bg-background text-foreground">
      {/* Sticky CTA */}
      <div
        className="sticky top-0 z-40 border-b backdrop-blur"
        style={{ background: "rgba(15, 42, 74, 0.95)", borderColor: GREEN }}
      >
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-center gap-3">
            <img src={logoAsset.url} alt="DelDeporte" className="h-9 w-auto rounded bg-white p-1" />
            <span className="hidden text-sm font-semibold uppercase tracking-widest text-white sm:inline">
              Media Kit 2026
            </span>
          </div>
          <button
            onClick={handleDownload}
            disabled={downloading}
            className="inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-sm font-bold text-white shadow-lg transition hover:scale-[1.02] disabled:opacity-60"
            style={{ background: GREEN }}
          >
            <Download className="h-4 w-4" />
            {downloading ? "Generando PDF…" : "Descargar Media Kit en PDF"}
          </button>
        </div>
      </div>

      {/* HERO */}
      <section
        className="relative overflow-hidden"
        style={{
          background: `linear-gradient(135deg, ${NAVY} 0%, #0a1628 60%, ${NAVY} 100%)`,
        }}
      >
        <div
          className="absolute inset-0 opacity-20"
          style={{
            backgroundImage:
              "repeating-linear-gradient(115deg, transparent 0 40px, rgba(46,168,74,.25) 40px 42px)",
          }}
        />
        <div className="relative mx-auto max-w-6xl px-6 py-24 text-center">
          <img src={logoAsset.url} alt="DelDeporte logotipo" className="mx-auto mb-8 h-40 w-auto rounded-2xl bg-white p-6 shadow-2xl" />
          <p className="mb-3 text-xs font-bold uppercase tracking-[0.4em]" style={{ color: GREEN }}>
            — Vive el deporte · Siente la pasión —
          </p>
          <h1 className="mb-2 text-5xl font-black italic text-white sm:text-7xl">MEDIA KIT</h1>
          <div className="mb-6 text-6xl font-black sm:text-8xl" style={{ color: GREEN }}>2026</div>
          <p className="mx-auto max-w-2xl text-lg text-white/80">
            Portal deportivo digital · Cobertura 24/7 · Fútbol · F1 · NBA · Tenis · NFL · MotoGP · Historias
          </p>
        </div>
      </section>

      {/* Quiénes somos */}
      <Section title="Quiénes somos" kicker="01">
        <p className="mb-6 text-lg leading-relaxed text-muted-foreground">
          DelDeporte.com es un portal deportivo digital con cobertura ininterrumpida <strong>24/7</strong>,
          especializado en las disciplinas de mayor audiencia en México y Latinoamérica. Combinamos velocidad
          informativa, contenido multimedia y experiencias interactivas en vivo para conectar a marcas con audiencias
          apasionadas por el deporte.
        </p>
        <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-7">
          {["Fútbol", "F1", "NBA", "Tenis", "NFL", "MotoGP", "Historias"].map((p) => (
            <div
              key={p}
              className="rounded-xl px-3 py-4 text-center text-sm font-bold text-white shadow-md"
              style={{ background: `linear-gradient(135deg, ${NAVY}, ${GREEN})` }}
            >
              {p}
            </div>
          ))}
        </div>
        <div className="mt-10 flex items-start gap-4 rounded-2xl border-l-4 p-6" style={{ borderColor: GREEN, background: "hsl(var(--card))" }}>
          <ShieldCheck className="mt-1 h-6 w-6 flex-shrink-0" style={{ color: GREEN }} />
          <div>
            <h3 className="mb-1 font-bold" style={{ color: NAVY }}>Sello de calidad y brand safety</h3>
            <p className="text-sm text-muted-foreground">
              Contamos con <strong>política editorial pública</strong>, proceso documentado de verificación de hechos y
              política de corrección de errores. Garantía de entorno seguro para tu marca.
            </p>
          </div>
        </div>
      </Section>

      {/* Diferenciadores */}
      <Section title="Diferenciadores" kicker="02" alt>
        <div className="grid gap-6 md:grid-cols-2">
          <DiffCard icon={<Radio />} title="Marcador en vivo">
            Resultados en tiempo real y calendario integrado de eventos deportivos globales.
          </DiffCard>
          <DiffCard icon={<MessageCircle />} title="Chat en vivo durante eventos">
            Activo de altísimo engagement, poco común en portales deportivos regionales.
          </DiffCard>
          <DiffCard icon={<Users />} title="Multimedia propia">
            Galerías, video y podcasts originales que amplían formatos de patrocinio.
          </DiffCard>
          <DiffCard icon={<Trophy />} title="Cobertura de macro-eventos">
            Presencia activa en Mundial 2026, Grandes Premios y Playoffs con formatos dedicados.
          </DiffCard>
        </div>
      </Section>

      {/* Audiencia */}
      <Section title="Audiencia y alcance" kicker="03">
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {[
            ["Visitas mensuales", "100.000 – 120.000"],
            ["Usuarios únicos", "75.000 – 80.000"],
            ["Instagram", "—"],
            ["Promedio diario", "3.000 – 4.000"],
            ["Pico día de partido", "10.000 – 20.000"],
            ["Tiempo promedio", "2:30 – 3:30 minutos"],
          ].map(([label, value]) => (
            <div
              key={label}
              className="rounded-2xl border-l-4 p-6 shadow-sm"
              style={{ borderColor: GREEN, background: "hsl(var(--card))" }}
            >
              <div className="text-3xl font-black" style={{ color: NAVY }}>{value}</div>
              <div className="mt-1 text-sm text-muted-foreground">{label}</div>
            </div>
          ))}
        </div>
        <p className="mt-6 rounded-lg bg-yellow-500/10 p-4 text-sm text-yellow-700 dark:text-yellow-400">
          <strong>Nota:</strong> cifras estimadas — se actualizarán con datos reales de Analytics antes de publicar.
        </p>
      </Section>

      {/* Tarifario */}
      <Section title="Formatos y tarifas" kicker="04" alt>
        <div className="space-y-10">
          {RATE_TABLES.map((t) => (
            <div key={t.id}>
              <h3 className="mb-4 text-xl font-bold" style={{ color: GREEN }}>{t.title}</h3>
              <div className="overflow-x-auto rounded-xl border">
                <table className="w-full text-sm">
                  <thead style={{ background: NAVY }}>
                    <tr>
                      {t.headers.map((h) => (
                        <th key={h} className="px-4 py-3 text-left font-bold text-white">{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {t.rows.map((r, i) => (
                      <tr key={i} className={i % 2 ? "bg-muted/40" : ""}>
                        {r.map((c, j) => (
                          <td
                            key={j}
                            className={`px-4 py-3 ${j === 2 ? "text-right font-bold" : ""}`}
                            style={j === 2 ? { color: GREEN } : {}}
                          >
                            {c}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ))}
        </div>

        {/* CTA paquete a la medida */}
        <div
          className="mt-12 rounded-3xl p-8 text-center text-white shadow-xl md:p-12"
          style={{ background: `linear-gradient(135deg, ${NAVY}, ${GREEN})` }}
        >
          <Zap className="mx-auto mb-4 h-10 w-10" />
          <h3 className="mb-3 text-2xl font-black md:text-3xl">¿Buscas algo distinto?</h3>
          <p className="mx-auto mb-6 max-w-2xl text-white/90">
            Diseñamos paquetes a la medida para campañas de temporada, patrocinios de evento o alianzas anuales.
          </p>
          <a
            href="mailto:contacto@deldeporte.com?subject=Cotización%20caso%20especial%20-%20Media%20Kit%202026"
            className="inline-flex items-center gap-2 rounded-full bg-white px-8 py-3 text-sm font-bold shadow-lg transition hover:scale-105"
            style={{ color: NAVY }}
          >
            Cotizar caso especial <ChevronRight className="h-4 w-4" />
          </a>
        </div>
      </Section>

      {/* Marcas aliadas */}
      <Section title="Marcas que han confiado en nosotros" kicker="05">
        <div className="grid gap-4 sm:grid-cols-2 md:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="flex h-24 items-center justify-center rounded-xl border-2 border-dashed text-xs text-muted-foreground"
            >
              Logo aliado
            </div>
          ))}
        </div>
      </Section>

      {/* Contacto */}
      <Section title="Contacto comercial" kicker="06" alt>
        <div className="grid gap-6 md:grid-cols-2">
          <a
            href="mailto:contacto@deldeporte.com"
            className="group flex items-center gap-4 rounded-2xl border p-6 transition hover:shadow-lg"
            style={{ borderColor: GREEN }}
          >
            <Mail className="h-8 w-8" style={{ color: GREEN }} />
            <div>
              <div className="text-sm text-muted-foreground">Email</div>
              <div className="font-bold" style={{ color: NAVY }}>contacto@deldeporte.com</div>
            </div>
          </a>
          <a
            href="https://wa.me/5210000000000"
            className="group flex items-center gap-4 rounded-2xl border p-6 transition hover:shadow-lg"
            style={{ borderColor: GREEN }}
          >
            <MessageCircle className="h-8 w-8" style={{ color: GREEN }} />
            <div>
              <div className="text-sm text-muted-foreground">WhatsApp</div>
              <div className="font-bold" style={{ color: NAVY }}>Escríbenos por WhatsApp</div>
            </div>
          </a>
        </div>
        <p className="mt-8 text-xs text-muted-foreground">
          Los precios están en USD, son referenciales y sujetos a cambio. No incluyen IVA. Tipo de cambio referencial
          al momento de la cotización. Las tarifas finales se confirmarán mediante propuesta comercial.
        </p>
      </Section>

      {/* Footer CTA */}
      <div className="border-t py-10 text-center" style={{ background: NAVY }}>
        <button
          onClick={handleDownload}
          disabled={downloading}
          className="inline-flex items-center gap-2 rounded-full px-8 py-3 font-bold text-white shadow-xl transition hover:scale-105 disabled:opacity-60"
          style={{ background: GREEN }}
        >
          <Download className="h-5 w-5" />
          {downloading ? "Generando…" : "Descargar Media Kit en PDF"}
        </button>
      </div>
    </div>
  );
}

function Section({
  title,
  kicker,
  children,
  alt,
}: {
  title: string;
  kicker: string;
  children: React.ReactNode;
  alt?: boolean;
}) {
  return (
    <section className={alt ? "bg-muted/30" : ""}>
      <div className="mx-auto max-w-6xl px-6 py-16">
        <div className="mb-8">
          <div className="text-xs font-bold tracking-widest" style={{ color: GREEN }}>— {kicker} —</div>
          <h2 className="mt-2 text-3xl font-black italic sm:text-4xl" style={{ color: NAVY }}>
            {title}
          </h2>
        </div>
        {children}
      </div>
    </section>
  );
}

function DiffCard({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <div className="group rounded-2xl border p-6 transition hover:-translate-y-1 hover:shadow-xl" style={{ borderColor: `${GREEN}40` }}>
      <div
        className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl text-white shadow-md"
        style={{ background: `linear-gradient(135deg, ${NAVY}, ${GREEN})` }}
      >
        {icon}
      </div>
      <h3 className="mb-2 text-lg font-bold" style={{ color: NAVY }}>{title}</h3>
      <p className="text-sm text-muted-foreground">{children}</p>
    </div>
  );
}
