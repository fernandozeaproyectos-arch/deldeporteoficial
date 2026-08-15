import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Download, ArrowRight, Loader2, Quote, Flame, Trophy, Timer, Star } from "lucide-react";
import coverImg from "@/assets/revista-portada.jpg";
import f1Img from "@/assets/revista-f1.jpg";
import nbaImg from "@/assets/revista-nba.jpg";
import logoWhiteAsset from "@/assets/deldeporte-logo-white.png.asset.json";

export const Route = createFileRoute("/revista")({
  component: RevistaPage,
  head: () => ({
    meta: [
      { title: "Revista DelDeporte — Edición Digital 2026" },
      {
        name: "description",
        content:
          "La revista digital de DelDeporte.com: portada de lujo, reportajes de fútbol, F1, NBA y tenis, cifras del mes y descarga en PDF.",
      },
      { property: "og:title", content: "Revista DelDeporte — Edición Digital 2026" },
      {
        property: "og:description",
        content:
          "Portada espectacular, reportajes premium y cifras del deporte. Léela en línea o descárgala en PDF.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

// ── Identidad editorial ────────────────────────────────────────────────
const EDITION = "EDICIÓN 01 · 2026";
const COVER_STAR = "El nueve eterno";
const COVER_KICKER = "PERSONAJE DE PORTADA";
const COVER_SUB =
  "El delantero que convirtió la longevidad en disciplina: 40 goles, 3 títulos y una obsesión que no envejece.";

const INDEX: { n: string; title: string; desc: string }[] = [
  { n: "01", title: "Editorial", desc: "Por qué el deporte se cuenta con datos, no con adjetivos." },
  { n: "02", title: "Personaje de portada", desc: "Perfil del futbolista que redefinió su propia carrera." },
  { n: "03", title: "Fórmula 1", desc: "La temporada más cerrada de la década, curva por curva." },
  { n: "04", title: "NBA", desc: "El nuevo ritmo: menos posesiones, más eficiencia." },
  { n: "05", title: "Cifras del mes", desc: "Los números que explican lo que pasó en la cancha." },
  { n: "06", title: "Agenda", desc: "Lo que viene y por qué debería importarte." },
];

const STATS: { value: string; label: string }[] = [
  { value: "40", label: "Goles en la temporada" },
  { value: "0.7", label: "Segundos de diferencia en el podio" },
  { value: "118.4", label: "Ritmo ofensivo promedio NBA" },
  { value: "24/7", label: "Cobertura en vivo" },
];

const FEATURES: { tag: string; title: string; body: string; img: string }[] = [
  {
    tag: "FÓRMULA 1",
    title: "Siete décimas separan una temporada entera",
    body: "El campeonato se define en la ventana de neumáticos, no en la recta. Los equipos que dominaron el desgaste sumaron más puntos que los que dominaron la vuelta rápida: 62% de las victorias llegaron desde la segunda fila de la parrilla.",
    img: f1Img,
  },
  {
    tag: "NBA",
    title: "El juego cambió de velocidad, no de altura",
    body: "Las posesiones bajaron, la eficiencia subió. Los equipos con mejor porcentaje de tiro esperado ganaron 7 de cada 10 series. El triple dejó de ser recurso y pasó a ser estructura ofensiva.",
    img: nbaImg,
  },
];

const AGENDA: { date: string; event: string; where: string }[] = [
  { date: "Sáb 22", event: "Clásico de liga · Jornada 6", where: "Fútbol" },
  { date: "Dom 23", event: "Gran Premio nocturno", where: "Fórmula 1" },
  { date: "Mar 25", event: "Semifinal de conferencia", where: "NBA" },
  { date: "Jue 27", event: "Cuartos de final · Masters", where: "Tenis" },
];

// ── PDF ────────────────────────────────────────────────────────────────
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

async function generateMagazinePdf() {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const W = 210;
  const H = 297;
  const M = 18;

  const [cover, logo, f1, nba] = await Promise.all([
    loadDataURL(coverImg),
    loadDataURL(logoWhiteAsset.url),
    loadDataURL(f1Img),
    loadDataURL(nbaImg),
  ]);

  const C = {
    navy: [10, 15, 28] as [number, number, number],
    navySoft: [18, 28, 48] as [number, number, number],
    white: [255, 255, 255] as [number, number, number],
    soft: [214, 224, 233] as [number, number, number],
    muted: [140, 152, 168] as [number, number, number],
    green: [31, 162, 74] as [number, number, number],
    gold: [214, 168, 78] as [number, number, number],
    line: [58, 70, 90] as [number, number, number],
  };
  const fill = (c: [number, number, number]) => doc.setFillColor(c[0], c[1], c[2]);
  const text = (c: [number, number, number]) => doc.setTextColor(c[0], c[1], c[2]);
  const draw = (c: [number, number, number]) => doc.setDrawColor(c[0], c[1], c[2]);

  const TOTAL = 7;
  const page = (n: number, kicker: string) => {
    fill(C.navy);
    doc.rect(0, 0, W, H, "F");
    draw(C.line);
    doc.setLineWidth(0.2);
    doc.line(M, 20, W - M, 20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    text(C.gold);
    doc.text(kicker.toUpperCase(), M, 15);
    text(C.muted);
    doc.text("REVISTA DELDEPORTE.COM", W - M, 15, { align: "right" });
    // footer
    draw(C.line);
    doc.line(M, H - 16, W - M, H - 16);
    doc.setFontSize(7.5);
    text(C.muted);
    doc.text(EDITION, M, H - 10);
    doc.text(`${String(n).padStart(2, "0")} / ${String(TOTAL).padStart(2, "0")}`, W - M, H - 10, {
      align: "right",
    });
  };

  const heading = (t: string, y: number, size = 30) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(size);
    text(C.white);
    const lines = doc.splitTextToSize(t, W - M * 2);
    lines.forEach((ln: string, i: number) => doc.text(ln, M, y + i * size * 0.38));
    return y + lines.length * size * 0.38;
  };

  const body = (t: string, y: number, width = W - M * 2, size = 10.5) => {
    doc.setFont("helvetica", "normal");
    doc.setFontSize(size);
    text(C.soft);
    const lines = doc.splitTextToSize(t, width);
    doc.text(lines, M, y);
    return y + lines.length * size * 0.5;
  };

  // ── P1 PORTADA ───────────────────────────────────────────────────────
  fill(C.navy);
  doc.rect(0, 0, W, H, "F");
  doc.addImage(cover, "JPEG", 0, 0, W, H);
  // degradados simulados con bandas
  for (let i = 0; i < 40; i++) {
    doc.setFillColor(10, 15, 28);
    doc.setGState(doc.GState({ opacity: 0.03 + i * 0.014 }));
    doc.rect(0, H - 120 + i * 3, W, 3.2, "F");
  }
  for (let i = 0; i < 24; i++) {
    doc.setFillColor(10, 15, 28);
    doc.setGState(doc.GState({ opacity: 0.05 + (24 - i) * 0.02 }));
    doc.rect(0, i * 2.6, W, 2.8, "F");
  }
  doc.setGState(doc.GState({ opacity: 1 }));

  // Cabecera
  doc.addImage(logo, "PNG", M, 16, 68, 17);
  fill(C.green);
  doc.rect(M, 40, 44, 6.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  text(C.white);
  doc.text(EDITION, M + 3, 44.5);

  // Titular de portada
  doc.setFontSize(9);
  text(C.gold);
  doc.text(COVER_KICKER, M, H - 92);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(52);
  text(C.white);
  doc.text(COVER_STAR.toUpperCase(), M, H - 68);
  fill(C.green);
  doc.rect(M, H - 60, 26, 1.6, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(11.5);
  text(C.soft);
  doc.text(doc.splitTextToSize(COVER_SUB, W - M * 2 - 20), M, H - 50);

  // Líneas de portada
  doc.setFont("helvetica", "bold");
  doc.setFontSize(8.5);
  text(C.white);
  ["F1 · LA TEMPORADA MÁS CERRADA", "NBA · EL NUEVO RITMO", "AGENDA · LO QUE VIENE"].forEach((l, i) => {
    fill(C.gold);
    doc.rect(M, H - 30 + i * 7 - 2.4, 2, 2.4, "F");
    doc.text(l, M + 5, H - 30 + i * 7);
  });

  // ── P2 ÍNDICE ────────────────────────────────────────────────────────
  doc.addPage();
  page(2, "Índice");
  heading("En esta edición", 42, 34);
  let y = 74;
  INDEX.forEach((it) => {
    doc.setFont("helvetica", "bold");
    doc.setFontSize(16);
    text(C.green);
    doc.text(it.n, M, y);
    doc.setFontSize(13);
    text(C.white);
    doc.text(it.title, M + 16, y);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9.5);
    text(C.muted);
    doc.text(doc.splitTextToSize(it.desc, W - M * 2 - 20), M + 16, y + 5.5);
    draw(C.line);
    doc.line(M, y + 12, W - M, y + 12);
    y += 22;
  });

  // ── P3 EDITORIAL ─────────────────────────────────────────────────────
  doc.addPage();
  page(3, "01 · Editorial");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  text(C.gold);
  doc.text("CARTA EDITORIAL", M, 40);
  let ey = heading("El dato manda,\nel resto es ruido", 56, 32);
  ey += 8;
  ey = body(
    "El deporte no necesita adjetivos para emocionar. Necesita precisión. En esta edición contamos la temporada como se juega: con marcadores, minutos, cifras y decisiones verificadas por más de una fuente.",
    ey,
    (W - M * 2) * 0.86,
  );
  ey += 6;
  ey = body(
    "Elegimos historias que resisten la lectura de mañana. Un perfil de portada que explica una carrera desde el trabajo, no desde el mito. Una temporada de Fórmula 1 medida en décimas. Una NBA que cambió de velocidad. Y una agenda que dice, sin rodeos, qué vale la pena ver.",
    ey,
    (W - M * 2) * 0.86,
  );
  ey += 14;
  fill(C.navySoft);
  doc.rect(M, ey, W - M * 2, 42, "F");
  fill(C.green);
  doc.rect(M, ey, 2, 42, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(13);
  text(C.white);
  doc.text(
    doc.splitTextToSize(
      "\u201CSi el dato no está confirmado por más de una fuente, no se publica.\u201D",
      W - M * 2 - 16,
    ),
    M + 10,
    ey + 15,
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  text(C.muted);
  doc.text("Redacción DelDeporte.com", M + 10, ey + 34);

  // ── P4 PORTADA / PERFIL ──────────────────────────────────────────────
  doc.addPage();
  page(4, "02 · Personaje de portada");
  doc.addImage(cover, "JPEG", M, 32, W - M * 2, 92);
  let py = 138;
  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  text(C.gold);
  doc.text("PERFIL", M, py);
  py = heading(COVER_STAR, py + 14, 30);
  py += 8;
  py = body(
    "La carrera se sostiene sobre una rutina que no aparece en los resúmenes: sesiones dobles, control de carga, y una lectura del área que se afinó cuando la explosividad empezó a costar más. El resultado son 40 goles en la temporada y una media de un tanto cada 96 minutos.",
    py,
  );
  py += 6;
  py = body(
    "Tres títulos, dos finales y un rol que cambió de referencia a organizador del último tercio. Sus números de asistencia esperada subieron 31% respecto al ciclo anterior: menos remates, mejores remates.",
    py,
  );
  py += 12;
  const cols: [string, string][] = [
    ["40", "GOLES"],
    ["96'", "MINUTOS POR GOL"],
    ["+31%", "ASISTENCIA ESPERADA"],
  ];
  const cw = (W - M * 2 - 8) / 3;
  cols.forEach(([v, l], i) => {
    const x = M + i * (cw + 4);
    fill(C.navySoft);
    doc.rect(x, py, cw, 26, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(20);
    text(C.green);
    doc.text(v, x + 6, py + 13);
    doc.setFontSize(7.5);
    text(C.muted);
    doc.text(l, x + 6, py + 21);
  });

  // ── P5 REPORTAJES ────────────────────────────────────────────────────
  doc.addPage();
  page(5, "03 · Reportajes");
  let ry = 36;
  [
    { ...FEATURES[0]!, data: f1 },
    { ...FEATURES[1]!, data: nba },
  ].forEach((f) => {
    doc.addImage(f.data, "JPEG", M, ry, W - M * 2, 55);
    ry += 62;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    text(C.gold);
    doc.text(f.tag, M, ry);
    ry += 8;
    doc.setFontSize(17);
    text(C.white);
    const tl = doc.splitTextToSize(f.title, W - M * 2);
    tl.forEach((ln: string, i: number) => doc.text(ln, M, ry + i * 7));
    ry += tl.length * 7 + 2;
    ry = body(f.body, ry, W - M * 2, 9.8);
    ry += 12;
  });

  // ── P6 CIFRAS ────────────────────────────────────────────────────────
  doc.addPage();
  page(6, "05 · Cifras del mes");
  heading("Los números\ndel mes", 44, 34);
  let sy = 110;
  STATS.forEach((s, i) => {
    const x = i % 2 === 0 ? M : W / 2 + 2;
    const yy = sy + Math.floor(i / 2) * 58;
    fill(C.navySoft);
    doc.rect(x, yy, (W - M * 2 - 4) / 2, 48, "F");
    fill(C.gold);
    doc.rect(x, yy, 2, 48, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(34);
    text(C.white);
    doc.text(s.value, x + 8, yy + 24);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(9);
    text(C.muted);
    doc.text(doc.splitTextToSize(s.label, (W - M * 2 - 4) / 2 - 16), x + 8, yy + 34);
  });
  sy += 58 * 2 + 6;
  body(
    "Metodología: cifras verificadas con al menos dos fuentes oficiales o medios acreditados. Los datos preliminares se marcan como tales y se actualizan al cierre de cada jornada.",
    sy,
  );

  // ── P7 AGENDA + CIERRE ───────────────────────────────────────────────
  doc.addPage();
  page(7, "06 · Agenda");
  heading("Lo que viene", 44, 34);
  let ay = 78;
  AGENDA.forEach((a) => {
    fill(C.navySoft);
    doc.rect(M, ay, W - M * 2, 20, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    text(C.green);
    doc.text(a.date, M + 6, ay + 13);
    doc.setFontSize(11);
    text(C.white);
    doc.text(a.event, M + 34, ay + 13);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    text(C.muted);
    doc.text(a.where.toUpperCase(), W - M - 6, ay + 13, { align: "right" });
    ay += 24;
  });

  ay += 14;
  fill(C.green);
  doc.rect(M, ay, W - M * 2, 58, "F");
  doc.addImage(logo, "PNG", M + 10, ay + 10, 52, 13);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(14);
  text(C.white);
  doc.text("Deporte en tiempo real, todos los días.", M + 10, ay + 34);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.text("deldeporte.com  ·  contacto@deldeporte.com  ·  @deldeporte.oficial", M + 10, ay + 45);

  doc.save("Revista-DelDeporte-Edicion-01-2026.pdf");
}

// ── UI ─────────────────────────────────────────────────────────────────
function RevistaPage() {
  const [loading, setLoading] = useState(false);

  const download = async () => {
    setLoading(true);
    try {
      await generateMagazinePdf();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-foreground text-background">
      {/* PORTADA */}
      <section className="relative min-h-[92vh] overflow-hidden">
        <img
          src={coverImg}
          alt="Personaje de portada de la Revista DelDeporte"
          width={1024}
          height={1536}
          className="absolute inset-0 h-full w-full object-cover object-[50%_25%]"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-foreground/85 via-foreground/25 to-foreground" />
        <div className="absolute inset-0 bg-gradient-to-r from-foreground/70 to-transparent" />

        <div className="relative mx-auto flex min-h-[92vh] max-w-6xl flex-col justify-between px-5 py-10 sm:px-8">
          <div className="flex flex-wrap items-center gap-4">
            <img src={logoWhiteAsset.url} alt="DelDeporte.com" className="h-9 w-auto sm:h-11" />
            <span className="rounded-full bg-primary px-3 py-1 font-display text-xs tracking-[0.2em] text-primary-foreground">
              {EDITION}
            </span>
          </div>

          <div className="max-w-2xl pb-6">
            <p className="font-display text-sm tracking-[0.35em] text-gold">{COVER_KICKER}</p>
            <h1 className="mt-3 font-display text-6xl leading-[0.9] tracking-tight text-background sm:text-8xl">
              {COVER_STAR.toUpperCase()}
            </h1>
            <div className="mt-5 h-1 w-24 bg-primary" />
            <p className="mt-5 max-w-xl text-base leading-relaxed text-background/80 sm:text-lg">{COVER_SUB}</p>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                onClick={download}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 font-display text-sm tracking-widest text-primary-foreground transition hover:opacity-90 disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                {loading ? "GENERANDO PDF…" : "DESCARGAR EN PDF"}
              </button>
              <a
                href="#indice"
                className="inline-flex items-center gap-2 rounded-full border border-background/40 px-6 py-3 font-display text-sm tracking-widest text-background transition hover:bg-background/10"
              >
                LEER EN LÍNEA <ArrowRight className="h-4 w-4" />
              </a>
            </div>

            <ul className="mt-10 space-y-2 text-sm text-background/70">
              {["F1 · La temporada más cerrada", "NBA · El nuevo ritmo", "Agenda · Lo que viene"].map((l) => (
                <li key={l} className="flex items-center gap-3">
                  <span className="h-1.5 w-1.5 bg-gold" />
                  {l}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ÍNDICE */}
      <section id="indice" className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <p className="font-display text-xs tracking-[0.35em] text-gold">ÍNDICE</p>
        <h2 className="mt-3 font-display text-5xl text-background sm:text-6xl">EN ESTA EDICIÓN</h2>
        <div className="mt-10 grid gap-px overflow-hidden border border-background/15 bg-background/15 sm:grid-cols-2">
          {INDEX.map((it) => (
            <div key={it.n} className="bg-foreground p-6 transition hover:bg-background/5">
              <div className="flex items-baseline gap-4">
                <span className="font-display text-3xl text-primary">{it.n}</span>
                <div>
                  <h3 className="font-display text-2xl text-background">{it.title}</h3>
                  <p className="mt-1 text-sm text-background/60">{it.desc}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* PERFIL */}
      <section className="border-y border-background/15 bg-background/[0.04]">
        <div className="mx-auto grid max-w-6xl gap-10 px-5 py-20 sm:px-8 lg:grid-cols-2 lg:items-center">
          <div className="relative aspect-[4/5] overflow-hidden">
            <img
              src={coverImg}
              alt="Perfil del personaje de portada"
              loading="lazy"
              width={1024}
              height={1536}
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-foreground to-transparent p-6">
              <span className="font-display text-xs tracking-[0.3em] text-gold">FOTO DE PORTADA</span>
            </div>
          </div>
          <div>
            <p className="font-display text-xs tracking-[0.35em] text-gold">02 · PERSONAJE DE PORTADA</p>
            <h2 className="mt-3 font-display text-5xl leading-none text-background sm:text-6xl">
              {COVER_STAR.toUpperCase()}
            </h2>
            <p className="mt-6 text-background/75">
              La carrera se sostiene sobre una rutina que no aparece en los resúmenes: sesiones dobles, control de
              carga y una lectura del área que se afinó cuando la explosividad empezó a costar más. El resultado son
              40 goles en la temporada y una media de un tanto cada 96 minutos.
            </p>
            <p className="mt-4 text-background/75">
              Tres títulos, dos finales y un rol que pasó de referencia a organizador del último tercio. Sus números
              de asistencia esperada subieron 31% respecto al ciclo anterior: menos remates, mejores remates.
            </p>
            <div className="mt-8 grid grid-cols-3 gap-3">
              {[
                { v: "40", l: "Goles", i: Trophy },
                { v: "96'", l: "Min. por gol", i: Timer },
                { v: "+31%", l: "xA", i: Star },
              ].map(({ v, l, i: Icon }) => (
                <div key={l} className="border-l-2 border-primary bg-background/5 p-4">
                  <Icon className="h-4 w-4 text-gold" />
                  <div className="mt-2 font-display text-3xl text-background">{v}</div>
                  <div className="text-xs text-background/55">{l}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* REPORTAJES */}
      <section className="mx-auto max-w-6xl space-y-16 px-5 py-20 sm:px-8">
        {FEATURES.map((f, idx) => (
          <article key={f.tag} className={`grid gap-8 lg:grid-cols-2 lg:items-center`}>
            <div className={`overflow-hidden ${idx % 2 ? "lg:order-2" : ""}`}>
              <img
                src={f.img}
                alt={f.title}
                loading="lazy"
                width={1536}
                height={1024}
                className="h-full w-full object-cover transition duration-700 hover:scale-[1.03]"
              />
            </div>
            <div>
              <span className="inline-block bg-primary px-3 py-1 font-display text-xs tracking-[0.25em] text-primary-foreground">
                {f.tag}
              </span>
              <h3 className="mt-4 font-display text-4xl leading-tight text-background sm:text-5xl">{f.title}</h3>
              <p className="mt-4 text-background/75">{f.body}</p>
            </div>
          </article>
        ))}
      </section>

      {/* CITA */}
      <section className="border-y border-background/15 bg-primary/10">
        <div className="mx-auto max-w-4xl px-5 py-20 text-center sm:px-8">
          <Quote className="mx-auto h-8 w-8 text-gold" />
          <p className="mt-6 font-display text-3xl leading-tight text-background sm:text-4xl">
            “SI EL DATO NO ESTÁ CONFIRMADO POR MÁS DE UNA FUENTE, NO SE PUBLICA.”
          </p>
          <p className="mt-4 text-sm tracking-widest text-background/60">REDACCIÓN DELDEPORTE.COM</p>
        </div>
      </section>

      {/* CIFRAS */}
      <section className="mx-auto max-w-6xl px-5 py-20 sm:px-8">
        <p className="font-display text-xs tracking-[0.35em] text-gold">05 · CIFRAS DEL MES</p>
        <h2 className="mt-3 font-display text-5xl text-background sm:text-6xl">LOS NÚMEROS</h2>
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {STATS.map((s) => (
            <div key={s.label} className="border-t-2 border-gold bg-background/5 p-6">
              <div className="font-display text-5xl text-background">{s.value}</div>
              <div className="mt-2 text-sm text-background/60">{s.label}</div>
            </div>
          ))}
        </div>
      </section>

      {/* AGENDA */}
      <section className="mx-auto max-w-6xl px-5 pb-20 sm:px-8">
        <p className="font-display text-xs tracking-[0.35em] text-gold">06 · AGENDA</p>
        <h2 className="mt-3 font-display text-5xl text-background sm:text-6xl">LO QUE VIENE</h2>
        <div className="mt-8 divide-y divide-background/15 border-y border-background/15">
          {AGENDA.map((a) => (
            <div key={a.event} className="flex flex-wrap items-center gap-4 py-5">
              <span className="font-display text-2xl text-primary">{a.date}</span>
              <span className="flex-1 text-background">{a.event}</span>
              <span className="font-display text-xs tracking-[0.25em] text-background/55">
                {a.where.toUpperCase()}
              </span>
            </div>
          ))}
        </div>
      </section>

      {/* CIERRE */}
      <section className="bg-primary">
        <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-5 py-16 sm:px-8 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <Flame className="h-6 w-6 text-primary-foreground" />
            <h2 className="mt-3 font-display text-4xl text-primary-foreground sm:text-5xl">
              LLÉVATE LA EDICIÓN COMPLETA
            </h2>
            <p className="mt-2 text-primary-foreground/85">
              Descarga la revista en PDF con portada, reportajes y cifras del mes.
            </p>
          </div>
          <button
            onClick={download}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-full bg-foreground px-7 py-4 font-display text-sm tracking-widest text-background transition hover:opacity-90 disabled:opacity-60"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            {loading ? "GENERANDO…" : "DESCARGAR PDF"}
          </button>
        </div>
      </section>
    </div>
  );
}
