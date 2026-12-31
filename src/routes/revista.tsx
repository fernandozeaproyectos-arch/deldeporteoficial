import { coverPosition } from "@/lib/cover-focus";
import { publicAuthor } from "@/lib/editorial-access";
import { pageLinks } from "@/lib/i18n/seo";
import { locale, tr } from "@/lib/i18n/core";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Download,
  Loader2,
  ChevronLeft,
  ChevronRight,
  BookOpen,
  Maximize2,
  Minimize2,
} from "lucide-react";
import { getMagazineIssue } from "@/lib/magazine.functions";
import type { MagazineArticle } from "@/lib/magazine-content.server";
import type { MagazineIssue } from "@/lib/magazine.server";
import { CATEGORY_MAP } from "@/lib/categories";

import logoAsset from "@/assets/deldeporte-logo-horizontal.png.asset.json";

export const Route = createFileRoute("/revista")({
  component: RevistaPage,
  validateSearch: (s: Record<string, unknown>): { mes?: string } =>
    typeof s['mes'] === "string" ? { mes: s['mes'] as string } : {},

  loaderDeps: ({ search }) => ({ mes: search.mes }),
  loader: ({ deps }) => getMagazineIssue({ data: { month: deps.mes } }),
  head: () => ({
    links: pageLinks("https://deldeporte.com/revista"),
    meta: [
      { title: tr("Revista DelDeporte — Edición mensual en flipbook y PDF") },
      {
        name: "description",
        content:
          tr("La revista digital mensual de DelDeporte.com: las noticias destacadas del mes en formato flipbook interactivo, con descarga en PDF."),
      },
      { property: "og:title", content: tr("Revista DelDeporte — Edición mensual") },
      {
        property: "og:description",
        content:
          tr("Flipbook interactivo con lo mejor del mes en fútbol, F1, NBA, tenis y más. Léela en línea o descárgala en PDF."),
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
});

// ── helpers ────────────────────────────────────────────────────────────
const proxy = (url: string, w = 1200) =>
  `https://wsrv.nl/?url=${encodeURIComponent(url.replace(/^https?:\/\//, ""))}&w=${w}&output=jpg&q=82`;

function fmtDate(iso: string) {
  return new Intl.DateTimeFormat(locale(), {
    day: "numeric",
    month: "long",
    timeZone: "America/Mexico_City",
  }).format(new Date(iso));
}

type Page =
  | { kind: "cover"; article: MagazineArticle | null }
  | { kind: "index" }
  | {
      kind: "feature";
      article: MagazineArticle;
      kicker: string;
      part: number;
      parts: number;
      text: string[];
    }
  | { kind: "datos"; name: string; articles: MagazineArticle[] }
  | { kind: "back" };

/** Splits an article body into page-sized chunks (sistema de columnas). */
function chunkArticle(article: MagazineArticle): string[][] {
  const paras = [article.excerpt, ...article.body].map((p) => (p ?? "").trim()).filter(Boolean);
  const chunks: string[][] = [];
  let current: string[] = [];
  let count = 0;
  let limit = 780; // first page shares space with image + headline
  for (const p of paras) {
    if (count > 0 && count + p.length > limit) {
      chunks.push(current);
      current = [];
      count = 0;
      limit = 1700;
    }
    current.push(p);
    count += p.length;
  }
  if (current.length) chunks.push(current);
  return chunks.length ? chunks : [[article.excerpt ?? ""]];
}

/** Todas las notas con cuerpo completo, en orden de aparición en la revista. */
export function featureQueue(issue: MagazineIssue): { article: MagazineArticle; kicker: string }[] {
  const out: { article: MagazineArticle; kicker: string }[] = [];
  for (const a of [issue.cover, ...issue.featured].filter(Boolean) as MagazineArticle[]) {
    out.push({ article: a, kicker: CATEGORY_MAP[a.category]?.name ?? a.category });
  }
  for (const s of issue.sections) {
    for (const a of s.features) out.push({ article: a, kicker: s.name });
  }
  return out;
}

function chunk<T>(list: T[], size: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

function buildPages(issue: MagazineIssue): Page[] {
  const pages: Page[] = [{ kind: "cover", article: issue.cover }, { kind: "index" }];
  const queue = featureQueue(issue);
  const coverId = issue.cover?.id;
  queue.forEach(({ article, kicker }) => {
    const chunks = chunkArticle(article);
    chunks.forEach((text, j) =>
      pages.push({ kind: "feature", article, kicker, part: j + 1, parts: chunks.length, text }),
    );
  });
  issue.sections.forEach((s) => {
    for (const group of chunk(s.briefs.filter((b) => b.id !== coverId), 3)) {
      pages.push({ kind: "datos", name: s.name, articles: group });
    }
  });
  pages.push({ kind: "back" });
  // flipbook works in spreads → keep an even count
  if (pages.length % 2 !== 0) pages.splice(pages.length - 1, 0, { kind: "index" });
  return pages;
}



// ── PDF ────────────────────────────────────────────────────────────────
interface LoadedImage {
  data: string;
  w: number;
  h: number;
}

async function loadImage(url: string): Promise<LoadedImage | null> {
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const blob = await res.blob();
    const data: string = await new Promise((resolve, reject) => {
      const r = new FileReader();
      r.onloadend = () => resolve(String(r.result));
      r.onerror = reject;
      r.readAsDataURL(blob);
    });
    const dims = await new Promise<{ w: number; h: number }>((resolve) => {
      const im = new Image();
      im.onload = () => resolve({ w: im.naturalWidth || 1, h: im.naturalHeight || 1 });
      im.onerror = () => resolve({ w: 1, h: 1 });
      im.src = data;
    });
    return { data, w: dims.w, h: dims.h };
  } catch {
    return null;
  }
}

function plainText(html: string) {
  return html
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<\/(p|div|h[1-6]|li)>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function generateMagazinePdf(issue: MagazineIssue) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4", orientation: "portrait" });
  const W = 210;
  const H = 297;
  const M = 18;
  const GUTTER = 8;
  const COL_W = (W - M * 2 - GUTTER) / 2;
  const COL_X = [M, M + COL_W + GUTTER];
  const TOP = 30;
  const BOTTOM = H - 24;

  const C = {
    navy: [10, 15, 28] as [number, number, number],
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

  const queue = featureQueue(issue);
  const [logo, ...imgs] = await Promise.all([
    loadImage(logoAsset.url),
    ...queue.map(({ article: a }) =>
      a.image_url ? loadImage(proxy(a.image_url, 1400)) : Promise.resolve(null),
    ),
  ]);


  let pageNo = 0;
  const chrome = (kicker: string) => {
    pageNo += 1;
    fill(C.navy);
    doc.rect(0, 0, W, H, "F");
    draw(C.line);
    doc.setLineWidth(0.2);
    doc.line(M, 20, W - M, 20);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    text(C.gold);
    doc.text(kicker.toUpperCase().slice(0, 60), M, 15);
    text(C.muted);
    doc.text(tr("REVISTA DELDEPORTE.COM"), W - M, 15, { align: "right" });
    draw(C.line);
    doc.line(M, H - 16, W - M, H - 16);
    doc.setFontSize(7.5);
    text(C.muted);
    doc.text(tr("EDICIÓN {0} · {1}", [issue.editionNo, issue.label.toUpperCase()]), M, H - 10);
    doc.text(String(pageNo).padStart(2, "0"), W - M, H - 10, { align: "right" });
  };

  /** Draws an image covering a box without distortion (crops the excess). */
  const drawCover = (img: LoadedImage, x: number, y: number, w: number, h: number) => {
    const scale = Math.max(w / img.w, h / img.h);
    const dw = img.w * scale;
    const dh = img.h * scale;
    doc.addImage(img.data, "JPEG", x + (w - dw) / 2, y + (h - dh) / 2, dw, dh, undefined, "FAST");
  };

  /** Recuadro de cita destacada "El dato" (nunca deja hueco en blanco). */
  const drawDato = (
    x: number,
    y: number,
    w: number,
    h: number,
    quote: string,
    footer: string,
    label = tr("EL DATO"),
  ) => {
    fill([13, 44, 30]);
    doc.rect(x, y, w, h, "F");
    fill(C.green);
    doc.rect(x, y, 2.2, h, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(7.5);
    text(C.gold);
    doc.text(label, x + 8, y + 9);

    const innerW = w - 16;
    let size = Math.min(17, Math.max(10, h * 0.34));
    let lines: string[] = [];
    for (;;) {
      doc.setFont("helvetica", "bold");
      doc.setFontSize(size);
      lines = doc.splitTextToSize(quote, innerW) as string[];
      if (lines.length * size * 0.48 <= h - 24 || size <= 9) break;
      size -= 0.5;
    }
    text(C.white);
    const lead = size * 0.48;
    const blockH = lines.length * lead;
    let ty = y + 14 + Math.max(0, (h - 24 - blockH) / 2) + lead * 0.8;
    for (const ln of lines) {
      doc.text(ln, x + 8, ty);
      ty += lead;
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(7.5);
    text(C.muted);
    doc.text(footer.toUpperCase().slice(0, 70), x + 8, y + h - 6);
  };

  /**
   * Two-column flowing text with automatic page breaks (sistema de columnas).
   * Devuelve dónde terminó para poder rellenar el espacio sobrante.
   */
  const flowColumns = (
    paragraphs: string[],
    opts: { kicker: string; startY: number; startCol?: number; size?: number },
  ) => {
    const size = opts.size ?? 9.4;
    const lead = size * 0.52;
    let col = opts.startCol ?? 0;
    let y = opts.startY;
    let colTop = opts.startY; // columns of the opening page start below the headline block

    const nextColumn = () => {
      col += 1;
      if (col > 1) {
        const from = pageNo;
        doc.addPage();
        chrome(opts.kicker);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(7.5);
        text(C.gold);
        doc.text(tr("VIENE DE LA PÁG. {0}", [String(from).padStart(2, "0")]), M, 26);
        col = 0;
        colTop = TOP + 4;
      }
      y = colTop;
    };

    doc.setFont("helvetica", "normal");
    doc.setFontSize(size);
    text(C.soft);

    for (const para of paragraphs) {
      if (!para.trim()) continue;
      const lines = doc.splitTextToSize(para.trim(), COL_W) as string[];
      for (const ln of lines) {
        if (y > BOTTOM) nextColumn();
        doc.setFont("helvetica", "normal");
        doc.setFontSize(size);
        text(C.soft);
        doc.text(ln, COL_X[col]!, y);
        y += lead;
      }
      y += lead * 0.6;
    }
    return { col, y };
  };


  // ── PORTADA ─────────────────────────────────────────────────────────
  pageNo = 1;
  fill(C.navy);
  doc.rect(0, 0, W, H, "F");
  if (imgs[0]) drawCover(imgs[0], 0, 0, W, H);
  for (let i = 0; i < 44; i++) {
    doc.setFillColor(10, 15, 28);
    doc.setGState(doc.GState({ opacity: 0.03 + i * 0.014 }));
    doc.rect(0, H - 140 + i * 3.2, W, 3.4, "F");
  }
  for (let i = 0; i < 24; i++) {
    doc.setFillColor(10, 15, 28);
    doc.setGState(doc.GState({ opacity: 0.05 + (24 - i) * 0.02 }));
    doc.rect(0, i * 2.6, W, 2.8, "F");
  }
  doc.setGState(doc.GState({ opacity: 1 }));
  if (logo) {
    const lw = 68;
    doc.addImage(logo.data, "PNG", M, 16, lw, (logo.h / logo.w) * lw, undefined, "FAST");
  }
  fill(C.green);
  doc.rect(M, 44, 62, 6.5, "F");
  doc.setFont("helvetica", "bold");
  doc.setFontSize(7.5);
  text(C.white);
  doc.text(tr("EDICIÓN {0} · {1}", [issue.editionNo, issue.label.toUpperCase()]), M + 3, 48.5);

  doc.setFontSize(9);
  text(C.gold);
  doc.text(tr("HISTORIA DEL MES"), M, H - 108);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(32);
  text(C.white);
  const ct = doc.splitTextToSize((issue.cover?.title ?? tr("Edición del mes")).toUpperCase(), W - M * 2) as string[];
  ct.slice(0, 4).forEach((ln, i) => doc.text(ln, M, H - 92 + i * 12.5));
  fill(C.green);
  doc.rect(M, H - 44, 26, 1.6, "F");
  doc.setFont("helvetica", "normal");
  doc.setFontSize(10.5);
  text(C.soft);
  doc.text(
    (doc.splitTextToSize(issue.cover?.excerpt ?? "", W - M * 2 - 16) as string[]).slice(0, 3),
    M,
    H - 36,
  );

  // ── ÍNDICE ──────────────────────────────────────────────────────────
  doc.addPage();
  chrome(tr("Índice"));
  doc.setFont("helvetica", "bold");
  doc.setFontSize(30);
  text(C.white);
  doc.text(tr("EN ESTA EDICIÓN"), M, 42);
  let y = 62;
  queue.slice(0, 9).forEach(({ article: a, kicker }, i) => {
    if (y > H - 55) { doc.addPage(); chrome(tr("Índice (continuación)")); y = 42; }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(15);
    text(C.green);
    doc.text(String(i + 1).padStart(2, "0"), M, y);
    doc.setFontSize(12);
    text(C.white);
    const t = (doc.splitTextToSize(a.title, W - M * 2 - 20) as string[]);
    for (const ln of t) {
      if (y > H - 35) { doc.addPage(); chrome(tr("Índice (continuación)")); y = 42; }
      doc.text(ln, M + 16, y); y += 5.6;
    }
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    text(C.muted);
    doc.text(`${kicker} · ${fmtDate(a.published_at)}`, M + 16, y + 3);
    draw(C.line);
    doc.line(M, y + 7, W - M, y + 7);
    y += 16;
  });

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  text(C.muted);
  doc.text(
    tr("Secciones: {0}", [issue.sections.map((s) => s.name).join(" · ") || "—"]),
    M,
    Math.min(y + 4, H - 26),
  );

  // ── REPORTAJES (texto completo en columnas) ─────────────────────────
  queue.forEach(({ article: a, kicker }, i) => {
    const cat = kicker;
    doc.addPage();
    chrome(cat);
    let py = TOP;
    const img = imgs[i];
    if (img) {
      const boxW = W - M * 2;
      const boxH = Math.max(52, Math.min(78, (img.h / img.w) * boxW));
      drawCover(img, M, py, boxW, boxH);
      py += boxH + 14;
    }
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8.5);
    text(C.gold);
    doc.text(cat.toUpperCase(), M, py);
    py += 9;
    doc.setFont("helvetica", "bold");
    doc.setFontSize(21);
    text(C.white);
    const titleLines = doc.splitTextToSize(a.title, W - M * 2) as string[];
    titleLines.forEach((ln, j) => doc.text(ln, M, py + j * 8.6));
    py += titleLines.length * 8.6 + 2;
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8.5);
    text(C.muted);
    doc.text(`${publicAuthor(a.author, a.is_original)} · ${fmtDate(a.published_at)}`, M, py);
    py += 4;
    draw(C.line);
    doc.line(M, py, W - M, py);
    py += 8;

    const paras = [a.excerpt, ...a.body].filter(Boolean) as string[];
    const end = flowColumns(paras, { kicker: cat, startY: py });

    // Relleno del hueco final: recuadro "El dato" con una frase de la nota.
    const freeTop = end.y + 4;
    const freeH = BOTTOM - freeTop;
    if (end.col === 1 && freeH > 34) {
      const quote =
        (a.body.join(" ").match(/[^.!?]{60,180}[.!?]/g) ?? [a.excerpt ?? a.title])[0]!.trim();
      drawDato(COL_X[1]!, freeTop, COL_W, Math.min(freeH, 86), quote, `${cat} · ${fmtDate(a.published_at)}`);
    }
  });

  // ── EL DATO (notas breves, sin espacios vacíos) ─────────────────────
  issue.sections.forEach((s) => {
    const briefs = s.briefs.filter((b) => b.id !== issue.cover?.id);
    for (let i = 0; i < briefs.length; i += 3) {
      const group = briefs.slice(i, i + 3);
      doc.addPage();
      chrome(`${s.name} · El dato`);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(28);
      text(C.white);
      doc.text(s.name.toUpperCase(), M, 44);

      const top = 56;
      const gap = 6;
      const totalH = BOTTOM - top;
      const boxH = (totalH - gap * (group.length - 1)) / group.length;
      group.forEach((a, j) => {
        const by = top + j * (boxH + gap);
        const quote = (a.excerpt || a.body[0] || a.title).trim();
        drawDato(M, by, W - M * 2, boxH, quote, `${a.title} · ${fmtDate(a.published_at)}`);
      });
    }
  });



  doc.save(`revista-deldeporte-${issue.month}.pdf`);
}


// ── páginas del flipbook ───────────────────────────────────────────────
function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0a0f1c] text-white [--primary-text:#4CCB6A]">{children}</div>
  );
}

function PageView({ page, issue }: { page: Page; issue: MagazineIssue }) {
  if (page.kind === "cover") {
    const a = page.article;
    return (
      <PageShell>
        {a?.image_url && (
          <img src={a.image_url} alt={a.title} className="absolute inset-0 h-full w-full object-cover" style={{ objectPosition: coverPosition(a.cover_fit) }} />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-[#0a0f1c] via-[#0a0f1c]/50 to-[#0a0f1c]/70" />
        <div className="relative flex h-full flex-col justify-between p-[6%]">
          <div>
            <img src={logoAsset.url} alt="DelDeporte.com" className="h-[7%] min-h-6 w-auto object-contain" />
            <span className="mt-3 inline-block bg-primary px-2 py-1 text-[0.55rem] font-bold uppercase tracking-[0.2em]">{tr("Edición {0} · {1}", [issue.editionNo, issue.label])}</span>
          </div>
          <div>
            <div className="text-[0.55rem] font-bold uppercase tracking-[0.25em] text-[#d6a84e]">{tr("Historia del mes")}</div>
            <h2 className="mt-2 font-display text-[clamp(1.4rem,3.2vw,2.8rem)] leading-[1.03] uppercase">
              {a?.title ?? tr("Edición del mes")}
            </h2>
            <div className="mt-3 h-[3px] w-14 bg-primary" />
            <p className="mt-3 line-clamp-3 text-[clamp(0.65rem,0.9vw,0.9rem)] text-white/80">
              {a?.excerpt}
            </p>
          </div>
        </div>
      </PageShell>
    );
  }

  if (page.kind === "index") {
    const feats = featureQueue(issue).slice(0, 9).map((q) => q.article);
    return (
      <PageShell>
        <div className="flex h-full flex-col p-[7%]">
          <div className="text-[0.55rem] font-bold uppercase tracking-[0.25em] text-[#d6a84e]">{tr("Índice")}</div>
          <h2 className="mt-2 font-display text-[clamp(1.3rem,2.6vw,2.2rem)] uppercase">{tr("En esta edición")}</h2>
          <div className="mt-4 flex-1 space-y-3 overflow-y-auto">
            {feats.map((a, i) => (
              <div key={a.id} className="border-b border-white/10 pb-2">
                <div className="flex gap-3">
                  <span className="font-display text-lg text-primary">{String(i + 1).padStart(2, "0")}</span>
                  <div className="min-w-0">
                    <div className="break-words text-[clamp(0.7rem,1vw,0.95rem)] font-semibold">{a.title}</div>
                    <div className="mt-0.5 text-[0.6rem] uppercase tracking-widest text-white/45">
                      {tr(CATEGORY_MAP[a.category]?.name ?? a.category)} · {fmtDate(a.published_at)}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="text-[0.6rem] uppercase tracking-widest text-white/80">{tr("{0} notas publicadas en {1}", [issue.total, issue.label])}</div>
        </div>
      </PageShell>
    );
  }

  if (page.kind === "feature") {
    const a = page.article;
    const first = page.part === 1;
    return (
      <PageShell>
        <div className="flex h-full flex-col">
          {first && a.image_url && (
            <div className="relative h-[34%] w-full shrink-0 overflow-hidden">
              <img src={a.image_url} alt={a.title} className="h-full w-full object-cover" style={{ objectPosition: coverPosition(a.cover_fit) }} />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0a0f1c] to-transparent" />
            </div>
          )}
          <div className="flex min-h-0 flex-1 flex-col p-[6%] pt-[3.5%]">
            <div className="flex items-baseline justify-between gap-2">
              <div className="text-[0.55rem] font-bold uppercase tracking-[0.25em] text-[#d6a84e]">
                {tr(CATEGORY_MAP[a.category]?.name ?? a.category)}
              </div>
              {page.parts > 1 && (
                <div className="text-[0.5rem] uppercase tracking-widest text-white/35">
                  {page.part}/{page.parts}
                </div>
              )}
            </div>
            {first ? (
              <>
                <h3 className="mt-2 font-display text-[clamp(1.05rem,2.1vw,1.9rem)] leading-[1.05]">
                  {a.title}
                </h3>
                <div className="mt-1 text-[0.6rem] uppercase tracking-widest text-white/45">
                  {publicAuthor(a.author, a.is_original)} · {fmtDate(a.published_at)}
                </div>
              </>
            ) : (
              <div className="mt-1 line-clamp-1 text-[0.62rem] uppercase tracking-widest text-white/45">
                {a.title}
              </div>
            )}
            <div className="mt-3 min-h-0 flex-1 overflow-hidden [column-gap:1.1rem] md:[column-count:2]">
              {page.text.map((p, i) => (
                <p
                  key={i}
                  className={`mb-2 break-inside-avoid text-justify text-[clamp(0.62rem,0.85vw,0.8rem)] leading-relaxed ${
                    first && i === 0 ? "font-medium text-white/90" : "text-white/70"
                  }`}
                >
                  {p}
                </p>
              ))}
            </div>
            {page.part === page.parts && (
              <div className="shrink-0 pt-2">
                <Link
                  to="/noticia/$slug"
                  params={{ slug: a.slug }}
                  className="text-[0.6rem] font-bold uppercase tracking-[0.2em] text-primary hover:underline"
                >{tr("Leer nota completa →")}</Link>
              </div>
            )}
          </div>
        </div>
      </PageShell>
    );
  }


  if (page.kind === "datos") {
    return (
      <PageShell>
        <div className="flex h-full flex-col p-[7%]">
          <div className="text-[0.55rem] font-bold uppercase tracking-[0.25em] text-[#d6a84e]">{tr("El dato")}</div>
          <h2 className="mt-1 font-display text-[clamp(1.3rem,2.6vw,2.2rem)] uppercase">{page.name}</h2>
          <div className="mt-4 grid min-h-0 flex-1 gap-3" style={{ gridTemplateRows: `repeat(${page.articles.length}, minmax(0, 1fr))` }}>
            {page.articles.map((a) => (
              <Link
                key={a.id}
                to="/noticia/$slug"
                params={{ slug: a.slug }}
                className="relative flex min-h-0 flex-col justify-center overflow-hidden rounded-sm bg-[#0d2c1e] p-[4%] pl-[5%]"
              >
                <span className="absolute inset-y-0 left-0 w-[3px] bg-primary" />
                <div className="text-[0.5rem] font-bold uppercase tracking-[0.25em] text-[#d6a84e]">{tr("El dato")}</div>
                <p className="mt-1 break-words font-display text-[clamp(0.8rem,1.3vw,1.15rem)] leading-snug text-white">
                  {a.excerpt || a.body[0] || a.title}
                </p>
                <div className="mt-1 line-clamp-1 text-[0.55rem] uppercase tracking-widest text-white/45">
                  {a.title} · {fmtDate(a.published_at)}
                </div>
              </Link>
            ))}
          </div>
        </div>
      </PageShell>
    );

  }

  return (
    <PageShell>
      <div className="flex h-full flex-col items-center justify-center gap-4 p-[8%] text-center">
        <img src={logoAsset.url} alt="DelDeporte.com" className="h-10 w-auto object-contain" />
        <p className="font-display text-[clamp(1.1rem,2vw,1.8rem)] uppercase">{tr("Gracias por leer")}</p>
        <p className="max-w-[26ch] text-[0.75rem] text-white/80">{tr("Edición {0} · {1}. Cobertura diaria y en vivo en deldeporte.com", [issue.editionNo, issue.label])}</p>
      </div>
    </PageShell>
  );
}

// ── flipbook ───────────────────────────────────────────────────────────
function Flipbook({ issue }: { issue: MagazineIssue }) {
  const pages = useMemo(() => buildPages(issue), [issue]);
  const [spread, setSpread] = useState(0);
  const [dir, setDir] = useState<"next" | "prev" | null>(null);
  const [single, setSingle] = useState(false);
  const [full, setFull] = useState(false);

  useEffect(() => setSpread(0), [issue.month]);
  useEffect(() => {
    const check = () => setSingle(window.innerWidth < 900);
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  }, []);

  const perView = single ? 1 : 2;
  const maxSpread = Math.max(0, Math.ceil(pages.length / perView) - 1);

  const go = useCallback(
    (d: "next" | "prev") => {
      setSpread((s) => {
        const nx = d === "next" ? Math.min(maxSpread, s + 1) : Math.max(0, s - 1);
        if (nx !== s) setDir(d);
        return nx;
      });
      window.setTimeout(() => setDir(null), 620);
    },
    [maxSpread],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") go("next");
      if (e.key === "ArrowLeft") go("prev");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const left = pages[spread * perView];
  const right = perView === 2 ? pages[spread * perView + 1] : undefined;

  return (
    <div
      className={
        full
          ? "fixed inset-0 z-[90] flex flex-col bg-[#050810] p-4"
          : "relative rounded-xl bg-[#050810] p-4 md:p-6"
      }
    >
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="text-[0.65rem] uppercase tracking-[0.2em] text-white/75">{tr("Edición {0} · {1}", [issue.editionNo, issue.label])}</div>
        <button
          type="button"
          onClick={() => setFull((f) => !f)}
          className="inline-flex items-center gap-1.5 rounded border border-white/15 px-2.5 py-1 text-[0.65rem] uppercase tracking-widest text-white/70 hover:bg-white/10"
        >
          {full ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          {full ? tr("Salir") : tr("Pantalla completa")}
        </button>
      </div>

      <div className="flex min-h-0 flex-1 items-center gap-2 md:gap-4">
        <button
          type="button"
          aria-label={tr("Página anterior")}
          onClick={() => go("prev")}
          disabled={spread === 0}
          className="shrink-0 rounded-full border border-white/15 p-2 text-white/80 disabled:opacity-25 hover:bg-white/10"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>

        <div
          className="mx-auto grid w-full flex-1 gap-1"
          style={{
            perspective: "2200px",
            gridTemplateColumns: perView === 2 ? "1fr 1fr" : "1fr",
            maxWidth: perView === 2 ? "1100px" : "480px",
          }}
        >
          <div
            key={`l-${spread}`}
            className="aspect-[1/1.414] w-full overflow-hidden rounded-l-md shadow-2xl"
            style={{
              transformOrigin: "right center",
              animation: dir === "prev" ? "flip-in-left 600ms ease-out" : undefined,
            }}
          >
            {left && <PageView page={left} issue={issue} />}
          </div>
          {perView === 2 && (
            <div
              key={`r-${spread}`}
              className="aspect-[1/1.414] w-full overflow-hidden rounded-r-md shadow-2xl"
              style={{
                transformOrigin: "left center",
                animation: dir === "next" ? "flip-in-right 600ms ease-out" : undefined,
              }}
            >
              {right && <PageView page={right} issue={issue} />}
            </div>
          )}
        </div>

        <button
          type="button"
          aria-label={tr("Página siguiente")}
          onClick={() => go("next")}
          disabled={spread === maxSpread}
          className="shrink-0 rounded-full border border-white/15 p-2 text-white/80 disabled:opacity-25 hover:bg-white/10"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      <div className="mt-3 flex items-center justify-center gap-1.5">
        {Array.from({ length: maxSpread + 1 }).map((_, i) => (
          <button
            key={i}
            type="button"
            aria-label={tr("Ir al pliego {0}", [i + 1])}
            onClick={() => setSpread(i)}
            className={`h-1.5 rounded-full transition-all ${
              i === spread ? "w-6 bg-primary" : "w-1.5 bg-white/25 hover:bg-white/50"
            }`}
          />
        ))}
      </div>
    </div>
  );
}

// ── página ─────────────────────────────────────────────────────────────
function RevistaPage() {
  const { issue, months } = Route.useLoaderData();
  const navigate = Route.useNavigate();
  const [loading, setLoading] = useState(false);

  const download = async () => {
    setLoading(true);
    try {
      await generateMagazinePdf(issue);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-background">
      <style>{`
        @keyframes flip-in-right { from { transform: rotateY(-88deg); opacity: .35 } to { transform: rotateY(0deg); opacity: 1 } }
        @keyframes flip-in-left { from { transform: rotateY(88deg); opacity: .35 } to { transform: rotateY(0deg); opacity: 1 } }
      `}</style>

      <section className="border-b border-border bg-[#0a0f1c] py-10 text-white">
        <div className="container mx-auto px-4">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <div className="inline-flex items-center gap-2 text-[0.65rem] font-bold uppercase tracking-[0.25em] text-[#d6a84e]">
                <BookOpen className="h-3.5 w-3.5" />{tr(" Revista mensual")}</div>
              <h1 className="mt-2 font-display text-4xl uppercase md:text-6xl">{tr("Revista DelDeporte")}</h1>
              <p className="mt-2 max-w-xl text-sm text-white/70">{tr("Cada mes reunimos las notas destacadas del portal en una edición coleccionable: léela como flipbook o descárgala en PDF.")}</p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <select
                value={issue.month}
                onChange={(e) => navigate({ search: { mes: e.target.value } })}
                className="rounded border border-white/20 bg-white/5 px-3 py-2 text-sm text-white"
              >
                {months.map((m) => (
                  <option key={m.value} value={m.value} className="text-black">
                    {tr(m.label)}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={download}
                disabled={loading}
                className="inline-flex items-center gap-2 rounded bg-primary px-4 py-2 text-sm font-bold uppercase tracking-widest text-primary-foreground disabled:opacity-60"
              >
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}{tr("Descargar PDF")}</button>
            </div>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-8">
        {issue.total === 0 ? (
          <div className="rounded-xl border border-border p-10 text-center">
            <p className="font-display text-2xl">{tr("Aún no hay edición para {0}", [issue.label])}</p>
            <p className="mt-2 text-sm text-muted-foreground">{tr("Elige otro mes en el selector: la revista se arma automáticamente con las notas publicadas.")}</p>
          </div>
        ) : (
          <Flipbook issue={issue} />
        )}
      </section>
    </div>
  );
}
