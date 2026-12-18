import { test, expect } from "bun:test";
import { encode } from "jpeg-js";
import { saveArtwork, publicArtwork } from "../src/lib/bureau-artwork.server";
import { person } from "../src/lib/bureau";
const value = person.parse({
  slug: "perfil",
  name: "Firma",
  city: "Madrid",
  country: "España",
  bio: "",
  portrait: "",
  youtube: "",
  tiktok: "",
  instagram: "",
  visible: true,
});
const file = encode({ width: 2, height: 2, data: Buffer.alloc(16, 255) }).data.toString("base64");
function setup() {
  const objects = new Map<string, Buffer>();
  const files = {
    async upload(k: string, b: Buffer) {
      objects.set(k, b);
      return {};
    },
    async remove(keys: string[]) {
      keys.forEach((k) => objects.delete(k));
    },
    async download(k: string) {
      return { data: objects.get(k) };
    },
  };
  const rows: Record<string, any> = {};
  return {
    objects,
    rows,
    storage: { from: () => files },
    from: (table: string) => {
      const filters: Record<string, unknown> = {};
      return {
        async upsert(v: any) {
          rows[table] = v;
          return {};
        },
        select() {
          return this;
        },
        limit() {
          return this;
        },
        eq(k: string, v: unknown) {
          filters[k] = v;
          return this;
        },
        async maybeSingle() {
          return {
            data: Object.entries(filters).every(([k, v]) => rows[table]?.[k] === v)
              ? rows[table]
              : null,
          };
        },
      };
    },
  };
}
test("retrato y portada se entregan solo con perfil visible y referencia vigente", async () => {
  const db = setup();
  await saveArtwork(db, { op: "profile", value, portraitFile: file, coverFile: file });
  const row = db.rows.bureaus;
  expect(person.parse(row).portrait).toStartWith("/api/public/bureau-photo/portrait-");
  for (const url of [row.portrait, row.cover_url]) {
    const name = url.split("/").pop();
    expect((await publicArtwork(db, name)).status).toBe(200);
    row.visible = false;
    expect((await publicArtwork(db, name)).status).toBe(404);
    row.visible = true;
  }
  expect((await publicArtwork(db, "../archivo.jpg")).status).toBe(404);
});
test("imagen inválida no deja el primer adjunto sin vincular", async () => {
  const db = setup();
  await expect(
    saveArtwork(db, { op: "profile", value, portraitFile: file, coverFile: "invalid" }),
  ).rejects.toThrow();
  expect(db.objects.size).toBe(0);
});
