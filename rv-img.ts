import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { resolveCover } from "@/lib/cover-image.server";
const list = ["cata-coll-elige","xavi-hernandez-el-forjador","raphinha-brilla","aubameyang-enfrenta","lionel-messi-se-despide","nuevas-reglas-del-brasileirao","christian-eriksen-rescinde","senado-de-mexico-impulsa"];
for (const p of list) {
  const { data: a } = await supabaseAdmin.from("articles").select("id,slug,title,category,source,source_url,image_url,image_credit").like("slug", `${p}%`).limit(1).maybeSingle();
  if (!a) { console.log("NO", p); continue; }
  const credit = (String(a.source ?? "").split("·")[0] ?? "").trim() || "Fuente original";
  const c = await resolveCover({ pageUrl: a.source_url, category: a.category, credit });
  const { error } = await supabaseAdmin.from("articles").update({
    image_url: c.image_url, image_source_url: c.image_source_url, image_original_url: c.image_original_url,
    image_credit: c.image_credit, image_caption: c.image_status === "stored" ? `${a.title}. Imagen difundida por ${c.image_credit}.`.slice(0,300) : c.image_caption,
    image_status: c.image_status, image_rejection_reason: c.image_rejection_reason, image_checked_at: c.image_checked_at,
  } as never).eq("id", a.id);
  console.log(p, "|", c.image_status, "|", c.image_original_url ?? "-", "|", c.image_rejection_reason ?? "", error?.message ?? "");
}
