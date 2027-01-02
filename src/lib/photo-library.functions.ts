import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { COVER_PATH } from "./cover-delivery";
import { requireAction } from "./editorial-access";
import { PRIORITY_TEAMS, type ClubCoverage, type LibraryPhoto } from "./photo-library";

const admin = async () => (await import("@/integrations/supabase/client.server")).supabaseAdmin as any;
const FIELDS = "id,kind,subject,club,path,credit,rights,created_at";

export const photoLibraryList = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "publish");
    const { data, error } = await (await admin()).from("photo_library").select(FIELDS).eq("active", true).order("created_at", { ascending: false }).limit(500);
    if (error) return { installed: false as const, photos: [] as LibraryPhoto[] };
    return { installed: true as const, photos: data as LibraryPhoto[] };
  });

export const photoLibrarySave = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({
    kind: z.enum(["jugador", "estadio"]),
    subject: z.string().trim().min(2).max(80),
    club: z.string().trim().min(2).max(80),
    path: z.string().regex(COVER_PATH),
    credit: z.string().trim().min(2).max(120),
    rights: z.enum(["propia", "agencia", "club", "libre"]),
    confirmed: z.literal(true),
  }).strict().parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context, "publish");
    // La foto tiene que haberla subido quien la registra.
    if (!data.path.startsWith(`${context.userId}/`)) throw new Error("La foto no es tuya");
    const { confirmed: _ok, ...row } = data;
    const { error } = await (await admin()).from("photo_library").insert({ ...row, uploaded_by: context.userId });
    if (error) throw new Error("No se pudo guardar la foto");
    (await import("./football-photos.server")).forgetPhotos();
    return null;
  });

export const photoLibraryRemove = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({ id: z.string().uuid() }).strict().parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context, "publish");
    const { error } = await (await admin()).from("photo_library").update({ active: false }).eq("id", data.id);
    if (error) throw new Error("No se pudo retirar la foto");
    (await import("./football-photos.server")).forgetPhotos();
    return null;
  });

/** Qué figura y qué estadio usan hoy las piezas de los clubes prioritarios (de cuatro en cuatro). */
export const photoLibraryCoverage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .validator((v: unknown) => z.object({ from: z.number().int().min(0).max(200) }).strict().parse(v))
  .handler(async ({ context, data }) => {
    await requireAction(context, "publish");
    const { teamVisual } = await import("./football-photos.server");
    const chunk = PRIORITY_TEAMS.slice(data.from, data.from + 4);
    const found = await Promise.all(chunk.map((t) => teamVisual(t.club, t.league).catch(() => ({ star: null, stadium: null }))));
    const rows: ClubCoverage[] = chunk.map((t, j) => {
      const v = found[j]!;
      return {
        club: t.club,
        star: v.star ? { name: v.star.name, page: v.star.page, own: !!v.star.own } : null,
        stadium: v.stadium ? { name: v.stadium.name, page: v.stadium.page, own: !!v.stadium.own } : null,
      };
    });
    return { rows, next: data.from + 4 < PRIORITY_TEAMS.length ? data.from + 4 : null };
  });
