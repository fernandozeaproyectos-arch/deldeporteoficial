import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";

// Miniatura social 1200x630 (WhatsApp, Facebook, X, Telegram).
// Normaliza cualquier foto de origen a JPEG ligero, con recorte inteligente,
// para que las previsualizaciones siempre carguen.

import { isFallbackCover } from "@/lib/cover-fallback";
import { HOME_SOCIAL_IMAGE } from "@/lib/social-preview";

// A missing/rejected image is never exposed. The branded Home artwork is safe
// for published articles; a short cache lets corrected covers recover quickly.
const fallback = () => new Response(null, {
  status: 302,
  headers: { Location: HOME_SOCIAL_IMAGE, "Cache-Control": "public, max-age=300" },
});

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
        const { data, error } = await supabaseAdmin
          .from("articles")
          .select("image_url, image_status, category")
          .eq("status", "published")
          .eq("slug", slug)
          .lte("published_at", new Date().toISOString())
          .maybeSingle();

        if (error || !data) return new Response("Noticia no disponible", { status: 404, headers: {"Cache-Control": "no-store"} });
        const src = (data.image_url as string | null) || null;
        if ((data.image_status && data.image_status !== "stored") || !src || isFallbackCover(src))
          return fallback();
        const buf = await grab(proxied(src));
        const bytes = buf && new Uint8Array(buf);
        if (!bytes || bytes[0] !== 0xff || bytes[1] !== 0xd8) return fallback();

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
