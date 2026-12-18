import { createFileRoute } from "@tanstack/react-router";

import { COVER_PATH, coverContentType } from "@/lib/cover-delivery";
import { deliverAssignedCover } from "@/lib/cover-delivery.server";

export const Route = createFileRoute("/api/public/article-image")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const query = new URL(request.url).searchParams;
        const articleId = query.get("article");
        if (articleId) {
          if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(articleId)) return new Response("Artículo inválido",{status:400});
          const {supabaseAdmin} = await import("@/integrations/supabase/client.server");
          return deliverAssignedCover(articleId,supabaseAdmin);
        }
        const path = query.get("path") ?? "";
        if (!COVER_PATH.test(path)) return new Response("Imagen inválida", { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.storage.from("article-images").download(path);
        if (error || !data) return new Response("Imagen no encontrada", { status: 404, headers: {"cache-control":"no-store"} });

        const bytes = new Uint8Array(await data.arrayBuffer());
        const contentType = coverContentType(bytes);
        if (!contentType) return new Response("Archivo de imagen inválido",{status:404,headers:{"cache-control":"no-store"}});
        return new Response(bytes, {
          headers: {
            "content-type": contentType,
            "cache-control": "public, max-age=31536000, immutable",
            "x-content-type-options": "nosniff",
          },
        });
      },
    },
  },
});