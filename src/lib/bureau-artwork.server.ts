import { cleanPhoto } from "./private-photo.server";
import { bureauImageName, bureauImagePrefix, type Person, type Series } from "./bureau";

type Edit = (
  | { op: "profile"; value: Person; portraitFile?: string }
  | { op: "series"; value: Series }
) & { coverFile?: string; mode?: "create" | "update" };
const bucket = "editorial-private";
const path = (file: string) => "bureau/" + file;

// Caller checks the administrator role before passing the server client.
export async function saveArtwork(db: any, edit: Edit) {
  const table = edit.op === "profile" ? "bureaus" : "bureau_series";
  const value = { ...edit.value };
  const added: string[] = [];
  const files = db.storage.from(bucket);
  async function upload(kind: string, raw: string) {
    const file = kind + "-" + crypto.randomUUID() + ".jpg";
    const { error } = await files.upload(path(file), cleanPhoto(raw), {
      contentType: "image/jpeg",
      upsert: false,
    });
    if (error) throw Error("No se pudo guardar la foto. Inténtalo de nuevo.");
    added.push(path(file));
    return bureauImagePrefix + file;
  }
  let saving = false;
  try {
    if (edit.op === "profile" && edit.portraitFile && "portrait" in value)
      value.portrait = await upload("portrait", edit.portraitFile);
    if (edit.coverFile) value.cover_url = await upload(edit.op, edit.coverFile);
    saving = true;
    const query = db.from(table);
    const result = edit.mode === "create"
      ? await query.insert(value)
      : edit.mode === "update"
        ? await query.update(value).eq("slug", value.slug).select("slug").maybeSingle()
        : await query.upsert(value, { onConflict: "slug" });
    if (result.error || (edit.mode === "update" && !result.data)) {
      saving = false;
      throw Error(edit.mode === "create" && result.error?.code === "23505"
        ? "Ese identificador ya existe. Elige uno diferente."
        : "No se pudo guardar. Revisa el identificador y los campos.");
    }
  } catch (err) {
    if (!saving && added.length) await files.remove(added).catch(() => {});
    throw err;
  }
}

export async function publicArtwork(db: any, file: string) {
  const deny = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!bureauImageName.test(file)) return deny();
  const series = file.startsWith("series-");
  const column = file.startsWith("portrait-") ? "portrait" : "cover_url";
  const { data: row } = await db
    .from(series ? "bureau_series" : "bureaus")
    .select(series ? "bureau" : "slug")
    .eq(column, bureauImagePrefix + file)
    .eq("visible", true)
    .limit(1)
    .maybeSingle();
  if (!row) return deny();
  if (series) {
    const { data: owner } = await db
      .from("bureaus")
      .select("slug")
      .eq("slug", row.bureau)
      .eq("visible", true)
      .maybeSingle();
    if (!owner) return deny();
  }
  const { data } = await db.storage.from(bucket).download(path(file));
  return data
    ? new Response(data, {
        headers: {
          "Content-Type": "image/jpeg",
          "X-Content-Type-Options": "nosniff",
          "Cache-Control": "private, max-age=60",
        },
      })
    : deny();
}
