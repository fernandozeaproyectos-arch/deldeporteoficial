import { createFileRoute } from "@tanstack/react-router";

const ALLOWED_PATH = /^[0-9a-f-]{36}\/[0-9]+-[a-z0-9-]+\.(jpe?g|png|webp|avif|gif)$/i;

export const Route = createFileRoute("/api/public/article-image")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const path = new URL(request.url).searchParams.get("path") ?? "";
        if (!ALLOWED_PATH.test(path)) return new Response("Imagen inválida", { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.storage.from("article-images").download(path);
        if (error || !data) return new Response("Imagen no encontrada", { status: 404 });

        return new Response(data, {
          headers: {
            "content-type": data.type || "image/jpeg",
            "cache-control": "public, max-age=31536000, immutable",
            "x-content-type-options": "nosniff",
          },
        });
      },
    },
  },
});