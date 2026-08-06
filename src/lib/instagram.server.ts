// ─────────────────────────────────────────────────────────────────────────────
// Publicación en Instagram (Instagram Login / graph.instagram.com, tokens IGAA).
// Helper compartido entre el cron (/api/public/hooks/publish-instagram) y el
// editor del panel (/admin/instagram).
// ─────────────────────────────────────────────────────────────────────────────

const IG_GRAPH = "https://graph.instagram.com/v23.0";

async function igCall(path: string, body: Record<string, unknown>, token: string) {
  const res = await fetch(`${IG_GRAPH}/${path}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ ...body, access_token: token }),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`IG ${path} ${res.status}: ${text.slice(0, 300)}`);
  return JSON.parse(text) as { id?: string };
}

/** Publica la portada + caption en el feed y replica la portada en Historias. */
export async function publishToInstagram(
  token: string,
  imageUrl: string,
  caption: string,
  opts: { story?: boolean } = {},
): Promise<string> {
  const container = await igCall("me/media", { image_url: imageUrl, caption }, token);
  if (!container.id) throw new Error("IG create: sin container id");
  const published = await igCall("me/media_publish", { creation_id: container.id }, token);
  const mediaId = published.id ?? container.id;

  if (opts.story !== false) {
    try {
      const story = await igCall("me/media", { image_url: imageUrl, media_type: "STORIES" }, token);
      if (story.id) await igCall("me/media_publish", { creation_id: story.id }, token);
    } catch (e) {
      console.error("[ig] historia falló", e);
    }
  }

  return mediaId;
}
