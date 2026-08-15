import { CATEGORIES, type CategorySlug } from "./categories";
import type { ArticleRow } from "./articles.functions";
import { cleanForMagazine, type MagazineArticle } from "./magazine-content.server";

export const MONTHS_ES = [
  "Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio",
  "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre",
];

export interface MagazineSection {
  category: string;
  name: string;
  /** Notas con cuerpo completo: reportaje a dos columnas con foto. */
  features: MagazineArticle[];
  /** Notas breves: recuadro de cita destacada "El dato". */
  briefs: MagazineArticle[];
}

export interface MagazineIssue {
  month: string;
  label: string;
  editionNo: string;
  cover: MagazineArticle | null;
  featured: MagazineArticle[];
  sections: MagazineSection[];
  total: number;
}

export function monthLabel(month: string): string {
  const [y, m] = month.split("-");
  const idx = Math.max(0, Math.min(11, Number(m) - 1));
  return `${MONTHS_ES[idx]} ${y}`;
}

export function monthRange(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  const from = new Date(Date.UTC(y!, (m! - 1), 1)).toISOString();
  const to = new Date(Date.UTC(m! === 12 ? y! + 1 : y!, m! % 12, 1)).toISOString();
  return { from, to };
}

export function currentMonth(): string {
  const d = new Date();
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function editionNumber(month: string): string {
  const [y, m] = month.split("-").map(Number);
  const n = (y! - 2026) * 12 + m!;
  return String(Math.max(1, n)).padStart(2, "0");
}

/** Picks cover + featured + per-category sections from a month's articles. */
export function buildIssue(month: string, rows: ArticleRow[]): MagazineIssue {
  const clean = rows.map(cleanForMagazine);
  const withImage = clean.filter((r) => !!r.image_url);
  const cover =
    withImage.find((r) => r.featured && r.full) ??
    withImage.find((r) => r.featured) ??
    withImage.find((r) => r.full) ??
    withImage[0] ??
    clean[0] ??
    null;

  const rest = clean.filter((r) => r.id !== cover?.id);
  const featured = [
    ...rest.filter((r) => r.featured && r.image_url && r.full),
    ...rest.filter((r) => !r.featured && r.image_url && r.full),
  ].slice(0, 4);

  const featuredIds = new Set(featured.map((f) => f.id));
  const sections: MagazineSection[] = [];
  for (const cat of CATEGORIES) {
    const list = rest.filter(
      (r) => r.category === (cat.slug as CategorySlug) && !featuredIds.has(r.id),
    );
    if (!list.length) continue;
    sections.push({
      category: cat.slug,
      name: cat.name,
      features: list.filter((r) => r.full).slice(0, 8),
      briefs: list.filter((r) => !r.full).slice(0, 12),
    });
  }

  return {
    month,
    label: monthLabel(month),
    editionNo: editionNumber(month),
    cover,
    featured,
    sections,
    total: clean.length,
  };
}
