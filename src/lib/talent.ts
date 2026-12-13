import { z } from "zod";
export const places = ["portada", "articulo", "quienes-somos", "corresponsales", "footer"] as const;
export const origins = [...places, "directo"] as const;
export const emailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((v) => v.toLowerCase());
export const states = [
  "nueva",
  "revision",
  "entrevista",
  "seleccionado",
  "no_seleccionado",
  "incorporado",
] as const;
export const field = (max: number, min = 0) => z.string().trim().min(min).max(max);
export const application = z
  .object({
    name: field(120, 2),
    email: emailSchema,
    phone: field(40),
    country: field(100, 2),
    city: field(100, 2),
    university: field(160),
    career: field(160),
    academic: field(100),
    area: z.enum([
      "Periodismo",
      "Comunicación",
      "Fotografía",
      "Audiovisual",
      "Mercadotecnia",
      "Diseño",
      "Gestión deportiva",
      "Corresponsal",
      "Otra",
    ]),
    sports: field(200),
    availability: field(100),
    modality: z.enum(["Remota", "Presencial", "Híbrida"]),
    portfolio: field(500).refine((v) => {
      if (!v) return true;
      try {
        const url = new URL(v);
        return /^https:\/\/[^/]/i.test(v) && !/[\s\\]/.test(v) && !url.username && !url.password;
      } catch {
        return false;
      }
    }),
    motivation: field(2000, 20),
    origin: z.enum(origins),
    consent: z.literal(true),
    website: z.literal(""),
  })
  .strict();
export const settings = z
  .object({
    enabled: z.boolean(),
    headline: field(180, 5),
    placements: z
      .array(z.enum(places))
      .max(5)
      .refine((p) => new Set(p).size === p.length),
    closes_on: z.string().date().nullable(),
  })
  .strict();
export async function solveProof(token: string) {
  const encoder = new TextEncoder();
  for (let i = 0; i < 262144; i += 128) {
    const hashes = await Promise.all(
      Array.from({ length: 128 }, (_, n) =>
        crypto.subtle.digest("SHA-256", encoder.encode(token + ":" + (i + n))),
      ),
    );
    const hit = hashes.findIndex((hash) => new DataView(hash).getUint16(0) < 4);
    if (hit >= 0) return i + hit;
  }
  throw new Error("Verificación incompleta");
}
export function csvCell(value: string) {
  const plain = value.replace(/[\r\n\t]/g, " ");
  const dangerous = /^[\s\p{C}]*[=+@-]/u.test(plain.normalize("NFKC"));
  return '"' + (dangerous ? "'" : "") + plain.replace(/"/g, '""') + '"';
}
