import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { normalizeImageUrl, validateImageBytes, imageHash } from "@/lib/cover-image";
import { fallbackCoverUrl } from "@/lib/cover-fallback";
const reasons: Record<string,string> = {
 "real-madrid-debuta-en-euroliga":"unsupported_category: baloncesto internacional (Euroliga), no es fútbol ni NBA",
 "castilla-empata-con-sant-andreu":"tema excluido (filial o equipo B)",
 "barcelona-femenil-arrolla":"tema excluido (fútbol femenil)",
 "martin-palermo-icono":"texto dañado en el cuerpo: palabra incompleta (\"á sus vivencias\"); no se reconstruye sin inventar",
};
for (const [p,r] of Object.entries(reasons)) {
  const { error } = await supabaseAdmin.from("articles").update({ review_reason: r } as never).like("slug", `${p}%`);
  console.log(p, error?.message ?? "ok");
}
// Messi: decodificar la URL almacenada y validarla con una sola solicitud.
const { data: m } = await supabaseAdmin.from("articles").select("id,title,image_original_url").like("slug","lionel-messi-se-despide%").single();
const raw = "https://www.mcall.com/wp-content/uploads/2026/09/LIONEL_MESSI_84158.jpg?w=3580&#038;h=2387";
const url = normalizeImageUrl(raw)!.replace(/w=3580&h=2387/, "w=1600");
const res = await fetch(url, { headers: { "user-agent": "Mozilla/5.0" } });
const bytes = new Uint8Array(await res.arrayBuffer());
const v = validateImageBytes(bytes, res.headers.get("content-type"));
console.log("messi", res.status, url, JSON.stringify(v));
if (v.ok) {
  const hash = (await imageHash(bytes)).slice(0,16);
  const path = `${crypto.randomUUID()}/${Date.now()}-${hash}.jpg`;
  const up = await supabaseAdmin.storage.from("article-images").upload(path, bytes, { contentType: `image/${v.type}` });
  if (!up.error) {
    await supabaseAdmin.from("articles").update({ image_url: `https://www.deldeporte.com/api/public/article-image?path=${encodeURIComponent(path)}`,
      image_source_url: url, image_original_url: url, image_credit: "Mcall", image_caption: `${m.title}. Imagen difundida por Mcall.`,
      image_status: "stored", image_rejection_reason: "página fuente 403; imagen almacenada validada directamente", image_checked_at: new Date().toISOString() } as never).eq("id", m.id);
    console.log("messi stored");
  }
}
// Sustituir los respaldos antiguos por los neutrales.
for (const [old, cat] of [["futbol.jpg","futbol"],["general.jpg","general"],["formula-1.jpg","formula-1"]] as const) {
  const { data, error } = await supabaseAdmin.from("articles").update({ image_url: fallbackCoverUrl(cat === "general" ? null : cat), image_credit: "DelDeporte", image_caption: "Imagen institucional de DelDeporte", image_status: "fallback" } as never)
    .like("image_url", `%/respaldo/${old}`).select("id");
  console.log(old, data?.length, error?.message ?? "");
}
