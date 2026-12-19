import { createFileRoute } from "@tanstack/react-router";

// Entrega a TikTok (u otra red) un archivo privado del panel mediante un token
// firmado y con caducidad. Solo lectura; no lista ni revela nada más.
export const Route = createFileRoute("/api/public/social-file/$token")({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        // Archivo de verificación de TikTok para el prefijo /api/public/social-file/.
        if (params.token === "tiktokG6wXSi5rpZlZuQXNfEzAXU9bOXvkWo2o.txt")
          return new Response(
            "tiktok-developers-site-verification=G6wXSi5rpZlZuQXNfEzAXU9bOXvkWo2o",
            {
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            },
          );
        const { readFileToken, signedUrl } = await import("@/lib/social/media.server");
        const ref = await readFileToken(params.token);
        if (!ref) return new Response(null, { status: 404 });
        const upstream = await fetch(await signedUrl(ref, 300), {
          headers: request.headers.get("range") ? { Range: request.headers.get("range")! } : {},
        });
        if (!upstream.ok) {
          await upstream.body?.cancel();
          return new Response(null, { status: upstream.status === 416 ? 416 : 404 });
        }
        const headers = new Headers({
          "Cache-Control": "private, no-store",
          "X-Robots-Tag": "noindex",
        });
        for (const h of [
          "content-type",
          "content-length",
          "content-range",
          "accept-ranges",
          "etag",
          "last-modified",
        ]) {
          const v = upstream.headers.get(h);
          if (v) headers.set(h, v);
        }
        return new Response(upstream.body, { status: upstream.status, headers });
      },
    },
  },
});
