import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
export const Route = createFileRoute("/api/public/media/$file")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const db = supabaseAdmin as any,
          id = params.file,
          deny = () => new Response(null, { status: 404 });
        if (!/^[a-f0-9-]{36}$/.test(id)) return deny();
        const { data: f } = await db
          .from("dispatch_files")
          .select("owner_id,article,mime")
          .eq("id", id)
          .maybeSingle();
        if (!f?.article) return deny();
        const photo = f.mime === "image/jpeg";
        const { data: a } = await db
          .from("articles")
          .select("id,video_url,image_url,gallery_images,article_type")
          .eq("id", f.article)
          .eq("status", "published").lte("published_at",new Date().toISOString())
          .eq("is_original", true)
          .not("approved_at", "is", null)
          .maybeSingle();
        if (!a) return deny();
        const url = "/api/public/media/" + id;
        const inGallery =
          photo &&
          a.article_type === "galeria" &&
          Array.isArray(a.gallery_images) &&
          a.gallery_images.some((g: { url?: string }) => g?.url === url);
        if ((photo ? a.image_url : a.video_url) !== url && !inGallery) return deny();
        const { data } = await db.storage
          .from("dispatch-media")
          .createSignedUrl(f.owner_id + "/" + id, photo ? 90 : 4500);
        return data?.signedUrl
          ? new Response(null, {
              status: 307,
              headers: {
                Location: data.signedUrl,
                "Cache-Control": "private,no-store",
                "Referrer-Policy": "no-referrer",
              },
            })
          : deny();
      },
    },
  },
});
