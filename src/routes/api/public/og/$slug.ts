import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Miniatura social 1200x630 (WhatsApp, Facebook, X, Telegram).
// Normaliza cualquier foto de origen a JPEG ligero, con recorte inteligente,
// para que las previsualizaciones siempre carguen.

import { fallbackCoverUrl } from "@/lib/cover-fallback";

const proxied = (url: string) =>
  `https://wsrv.nl/?url=${encodeURIComponent(url.replace(/^https?:\/\//, ""))}` +
  `&w=1200&h=630&fit=cover&a=attention&output=jpg&q=82`;

async function grab(url: string) {
  try {
    const res = await fetch(url, {
      headers: { "user-agent": "Mozilla/5.0 DelDeporte/1.0" },
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return null;
    const buf = await res.arrayBuffer();
    if (!buf.byteLength) return null;
    return buf;
  } catch {
    return null;
  }
}

export const Route = createFileRoute("/api/public/og/$slug")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const slug = String(params.slug).replace(/\.(jpe?g|png|webp)$/i, "");
        const { data } = await supabaseAdmin
          .from("articles")
          .select("image_url, category")
          .eq("slug", slug)
          .maybeSingle();

        const src = (data?.image_url as string | null) || null;
        // Si la foto falla se usa el respaldo NEUTRAL de la categoría, nunca el logotipo.
        const fallback = fallbackCoverUrl((data as any)?.category ?? null);
        let buf = src ? await grab(proxied(src)) : null;
        if (!buf) buf = await grab(proxied(fallback));
        if (!buf) return new Response("sin miniatura", { status: 404 });

        return new Response(buf, {
          headers: {
            "content-type": "image/jpeg",
            "cache-control": "public, max-age=86400, s-maxage=604800",
            "x-content-type-options": "nosniff",
          },
        });
      },
    },
  },
});
