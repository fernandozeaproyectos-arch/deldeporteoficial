import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
export const Route = createFileRoute("/api/public/dispatch/$photo")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const id = params.photo,
          denied = () => new Response(null, { status: 404 });
        if (!/^[0-9a-f-]{36}$/.test(id)) return denied();
        const db = supabaseAdmin as any;
        const { data: p } = await db
          .from("editorial_photos")
          .select("article_id,owner_id")
          .eq("id", id)
          .maybeSingle();
        if (!p) return denied();
        const { data: s } = await db
          .from("bureau_stories")
          .select("article,articles!inner(status,image_url,approved_at)")
          .eq("article", p.article_id)
          .eq("cover", id)
          .eq("articles.status", "published")
          .eq("articles.image_url", "/api/public/dispatch/" + id)
          .maybeSingle();
        if (!s?.articles?.approved_at) return denied();
        const { data } = await db.storage
          .from("editorial-private")
          .download(p.owner_id + "/" + id + ".jpg");
        return data
          ? new Response(data, {
              headers: {
                "Content-Type": "image/jpeg",
                "Cache-Control": "private, no-store",
                "X-Content-Type-Options": "nosniff",
              },
            })
          : denied();
      },
    },
  },
});
