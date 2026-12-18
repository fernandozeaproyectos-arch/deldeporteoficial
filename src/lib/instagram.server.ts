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
  if (!res.ok) {
    // Preserve the retry signal without logging Meta's response or credentials.
    let pending = /not ready|9007|22070/i.test(text);
    let code: unknown;
    try {
      const error = JSON.parse(text)?.error;
      code = error?.code;
      pending = /not ready|9007|22070/i.test(
        [code, error?.error_subcode, error?.message].join(" "),
      );
    } catch { /* Non-JSON responses keep only the transient signal. */ }
    const label = typeof code === "number" && Number.isSafeInteger(code) && code >= 0 && code < 10000000
      ? " code=" + code : "";
    throw new Error(`IG ${path} ${res.status}${label}${pending && code !== 190 ? " not ready" : ""}`);
  }
  return JSON.parse(text) as { id?: string };
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Instagram procesa el contenedor de forma asíncrona: publicarlo antes de que
 * termine devuelve "The media is not ready to be published" (code 9007).
 * Esperamos a status_code = FINISHED antes de llamar a media_publish.
 */
async function waitForContainer(containerId: string, token: string, maxMs = 60_000) {
  const started = Date.now();
  let delay = 2000;
  let last = "IN_PROGRESS";
  while (Date.now() - started < maxMs) {
    await sleep(delay);
    delay = Math.min(delay + 1000, 6000);
    const res = await fetch(
      `${IG_GRAPH}/${containerId}?fields=status_code,status&access_token=${encodeURIComponent(token)}`,
    );
    const text = await res.text();
    if (!res.ok) throw new Error(`IG status ${res.status}`);
    const json = JSON.parse(text) as { status_code?: string; status?: string };
    last = json.status_code ?? "UNKNOWN";
    if (last === "FINISHED") return;
    if (last === "ERROR" || last === "EXPIRED") {
      throw new Error(`IG contenedor ${last}`.trim());
    }
  }
  throw new Error(`IG contenedor no quedó listo a tiempo (último estado: ${last})`);
}

/** Publica con reintentos si Instagram todavía reporta el media como no listo. */
async function publishContainer(containerId: string, token: string): Promise<string> {
  await waitForContainer(containerId, token);
  let lastErr: unknown = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      const published = await igCall("me/media_publish", { creation_id: containerId }, token);
      return published.id ?? containerId;
    } catch (e) {
      lastErr = e;
      const msg = (e as Error).message;
      if (!msg.endsWith(" not ready")) throw e;
      await sleep(5000);
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error("IG publish falló");
}

/** Publica la portada + caption en el feed y, opcionalmente, una historia 9:16. */
export async function publishToInstagram(
  token: string,
  imageUrl: string,
  caption: string,
  opts: { story?: boolean; storyImageUrl?: string } = {},
): Promise<string> {
  const container = await igCall("me/media", { image_url: imageUrl, caption }, token);
  if (!container.id) throw new Error("IG create: sin container id");
  const mediaId = await publishContainer(container.id, token);

  if (opts.story !== false) {
    try {
      const story = await igCall(
        "me/media",
        { image_url: opts.storyImageUrl ?? imageUrl, media_type: "STORIES" },
        token,
      );
      if (story.id) await publishContainer(story.id, token);
    } catch (e) {
      console.error("[ig] historia falló");
    }
  }

  return mediaId;
}


/** Crea un contenedor (feed o historia), espera a que esté listo y lo publica. */
export async function createAndPublish(
  token: string,
  body: Record<string, unknown>,
): Promise<string> {
  const container = await igCall("me/media", body, token);
  if (!container.id) throw new Error("IG create: sin container id");
  return publishContainer(container.id, token);
}
