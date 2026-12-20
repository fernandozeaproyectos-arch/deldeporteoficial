import { z } from "zod";
import { articleVideo } from "./article-video";
const slug = z.string().regex(/^[a-z0-9][a-z0-9-]{1,79}$/);
const link = (domains?: string[]) =>
  z
    .string()
    .trim()
    .max(500)
    .refine((value) => {
      if (!value) return true;
      try {
        const u = new URL(value);
        return (
          u.protocol === "https:" &&
          !u.username &&
          !u.password &&
          (!domains || domains.includes(u.hostname.replace(/^www\./, "")))
        );
      } catch {
        return false;
      }
    }, "Revisa el enlace HTTPS");
export const bureauImageName =
  /^(portrait|profile|series)-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.jpg$/;
export const bureauImagePrefix = "/api/public/bureau-photo/";
const artwork = z.union([
  link(),
  z
    .string()
    .refine(
      (v) =>
        v.startsWith(bureauImagePrefix) && bureauImageName.test(v.slice(bureauImagePrefix.length)),
    ),
]);
const attachment = z.string().min(8).max(4000000).optional();
const name = z.string().trim().min(2).max(100);
export const person = z
  .object({
    slug,
    name,
    city: name,
    country: name,
    specialties: z.string().max(300).optional(),
    bio: z.string().max(2000),
    portrait: artwork,
    portrait_y: z.number().int().min(0).max(100).nullable().optional(),
    cover_url: artwork.optional(),
    instagram: link(["instagram.com"]),
    tiktok: link(["tiktok.com"]),
    youtube: link(["youtube.com"]),
    visible: z.boolean(),
  })
  .strict();
export const series = z
  .object({
    slug,
    name,
    bureau: slug,
    description: z.string().max(2000),
    cover_url: artwork.optional(),
    topics: z.string().max(1500).optional(),
    logo: link().optional(),
    commercial: z.boolean().optional(),
    since: z.string().nullable().optional(),
    until_day: z.string().nullable().optional(),
    sponsor: z.string().max(120),
    destination: link(),
    visible: z.boolean(),
  })
  .strict();
const livePermission = z.object({
  enabled: z.boolean(),
  official_tt: z.boolean(),
  official_yt: z.boolean(),
  channel: z.string().trim().max(180),
  minutes: z.number().int().min(15).max(360),
});
export type LiveAccess = z.infer<typeof livePermission>;
export const actions = z.discriminatedUnion("op", [
  z.object({ op: z.literal("live-access"), handle: slug, permission: livePermission }),
  z.object({ op: z.literal("withdraw"), item: z.string().uuid() }),
  z.object({ op: z.literal("join"), ticket: z.string().uuid() }),
  z.object({ op: z.literal("access"), handle: slug, enabled: z.boolean() }),
  z.object({ op: z.literal("invite"), bureau: slug, email: z.string().trim().email().max(254) }),
  z.object({ op: z.literal("cancel"), ticket: z.string().uuid() }),
  z.object({
    op: z.literal("profile"),
    mode: z.enum(["create", "update"]).optional(),
    value: person,
    portraitFile: attachment,
    coverFile: attachment,
  }),
  z.object({ op: z.literal("series"), mode: z.enum(["create", "update"]).optional(), value: series, coverFile: attachment }),
  z.object({
    op: z.literal("review"),
    item: z.string().uuid(),
    decision: z.enum(["return", "publish"]),
    note: z.string().max(1000),
    photo: z.string().uuid().nullable(),
    version_at: z.string().nullable(),
  }),
  z.object({
    op: z.literal("write"),
    item: z.string().uuid().nullable(),
    headline: z.string().trim().min(3).max(220),
    summary: z.string().max(500),
    body: z.string().trim().min(1).max(100000),
    section: z.enum(["futbol", "formula-1", "nba", "tenis", "nfl", "motogp", "historias"]),
    send: z.boolean(),
    project: slug.nullable(),
    format_name: z.enum(["Artículo", "Vídeo", "Short", "Cobertura"]),
    video: z
      .string()
      .max(500)
      .nullable()
      .refine((v) => !v || articleVideo(v)?.provider === "youtube"),
  }),
]);
export type Person = z.infer<typeof person>;
export type Series = z.infer<typeof series>;
export type Story = {
  category?: string;
  topic?: string;
  recorded?: string;
  stream?: string;
  simulcast?: string;
  live_source?: string;
  begins?: string;
  ends_at?: string;
  confirmed?: boolean;
  quick?: boolean;
  signature: string;
  id: string;
  slug: string;
  title: string;
  excerpt: string;
  image_url: string | null;
  video_url: string | null;
  published_at: string;
  bureau: string;
  kind: string;
  series: string | null;
};
export type Directory = { people: Person[]; projects: Series[]; stories: Story[]; demo: boolean };
export type Desk = {
  people: (Person & { linked: boolean; live?: LiveAccess })[];
  projects: Series[];
  invites: { id: string; email: string; bureau: string; expires: string }[];
  stories: (Story & {
    status: string;
    category: string;
    content: string;
    updated_at: string;
    asset?: string;
    gallery?: { id: string; url: string }[];
    scheduled_at?: string | null;
    poster?: string;
    preview?: string;
    thumb?: string;
    feedback: string;
    photos: { id: string; url: string }[];
  })[];
  limits?: { bytes: number; seconds: number };
  history?: { at_time: string; bureau: string; action: string; item: string | null }[];
  delegated?: boolean;
  /** The private publication query failed; do not show false zero counts. */
  storiesUnavailable?: boolean;
  admin: boolean;
};
