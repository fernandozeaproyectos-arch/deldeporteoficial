// Recorre la cola de publicación con la base de datos y las APIs simuladas:
// nunca llama a Instagram, TikTok ni Supabase.
import { beforeEach, expect, mock, test } from "bun:test";

type Row = Record<string, any>;
let rows: Row[] = [];
const calls: string[] = [];
let igStatus: string[] = [];
let ttStatus: string[] = [];
let failPublishOnce = false;

// ── Base de datos en memoria con el subconjunto de PostgREST que usa la cola ──
function query(table: string) {
  const filters: ((r: Row) => boolean)[] = [];
  let patch: Row | null = null;
  let limit = Infinity;
  const self: any = {
    select: () => self,
    order: () => self,
    limit: (n: number) => ((limit = n), self),
    eq: (k: string, v: unknown) => (filters.push((r) => r[k] === v), self),
    in: (k: string, v: unknown[]) => (filters.push((r) => v.includes(r[k])), self),
    lte: (k: string, v: string) => (filters.push((r) => r[k] <= v), self),
    or: (expr: string) => {
      const iso = expr.split("locked_until.lt.")[1].replace(/"/g, "");
      filters.push((r) => r.locked_until == null || r.locked_until < iso);
      return self;
    },
    update: (p: Row) => ((patch = p), self),
    run() {
      if (table !== "social_posts") return [];
      const hit = rows.filter((r) => filters.every((f) => f(r))).slice(0, limit);
      if (patch) for (const r of hit) Object.assign(r, structuredClone(patch));
      return hit.map((r) => structuredClone(r));
    },
    maybeSingle: async () => ({ data: self.run()[0] ?? null, error: null }),
    then: (ok: (v: unknown) => void) => ok({ data: self.run(), error: null }),
  };
  return self;
}
mock.module("@/integrations/supabase/client.server", () => ({ supabaseAdmin: { from: query } }));

mock.module("../src/lib/social/accounts.server", () => ({
  instagramToken: async () => ({ token: "ig", accountId: "1" }),
  tiktokToken: async () => ({ token: "tt", accountId: "2" }),
  refreshInstagramIfNeeded: async () => ({ refreshed: false }),
}));
mock.module("../src/lib/social/media.server", () => ({
  signedUrl: async (m: any) => `https://storage/${m.path}`,
  publicFileUrl: async (m: any) => `https://deldeporte.com/f/${m.path}`,
  objectSize: async () => 25 * 1024 * 1024,
  readRange: async (_u: string, s: number, e: number) => new Uint8Array(e - s + 1),
}));

class IgError extends Error {
  constructor(
    m: string,
    public code?: number,
  ) {
    super(m);
  }
  get expired() {
    return this.code === 190;
  }
  get notReady() {
    return this.code === 9007;
  }
}
let container = 0;
mock.module("../src/lib/social/instagram-api.server", () => ({
  IgError,
  igCreateContainer: async (_t: string, body: any) => {
    calls.push("ig:create:" + (body.media_type ?? "IMAGE"));
    return "c" + ++container;
  },
  igContainerStatus: async (_t: string, id: string) => {
    calls.push("ig:status:" + id);
    return { code: igStatus.shift() ?? "FINISHED", detail: null };
  },
  igPublishContainer: async (_t: string, id: string) => {
    calls.push("ig:publish:" + id);
    if (failPublishOnce) {
      failPublishOnce = false;
      throw new Error("socket hang up");
    }
    return "m-" + id;
  },
  igPermalink: async (_t: string, id: string) => `https://instagram.com/p/${id}`,
}));
mock.module("../src/lib/social/tiktok-api.server", () => ({
  TikTokError: class extends Error {
    get expired() {
      return false;
    }
  },
  tiktokCreatorInfo: async () => ({ privacyOptions: ["PUBLIC_TO_EVERYONE", "SELF_ONLY"] }),
  tiktokInitVideo: async (_t: string, inbox: boolean, _i: unknown, s: any) => {
    calls.push(`tt:init:${inbox ? "inbox" : "direct"}:${s.total}`);
    return { publishId: "v_pub_1", uploadUrl: "https://upload/1" };
  },
  tiktokInitPhotos: async (_t: string, body: any) => {
    calls.push("tt:photos:" + body.source_info.photo_images.length);
    return "p_pub_1";
  },
  tiktokUploadChunk: async (_u: string, _b: Uint8Array, s: number, e: number) => {
    calls.push(`tt:chunk:${s}-${e}`);
  },
  tiktokPublishStatus: async () => {
    const status = ttStatus.shift() ?? "PUBLISH_COMPLETE";
    return {
      status,
      reason: status === "FAILED" ? "spam_risk" : null,
      postId: status === "PUBLISH_COMPLETE" ? "745" : null,
    };
  },
  tiktokShareUrl: async () => "https://www.tiktok.com/@deldeporte/video/745",
}));

const { processQueue } = await import("../src/lib/social/publisher.server");

let clock = Date.parse("2026-12-18T12:00:00Z");
const tick = async () => {
  clock += 10_000;
  return processQueue({ now: clock });
};
function post(p: Row) {
  const row = {
    id: crypto.randomUUID(),
    caption: "Hola",
    options: {},
    status: "scheduled",
    scheduled_at: new Date(clock - 1000).toISOString(),
    progress: {},
    external_id: null,
    attempts: 0,
    locked_until: null,
    created_at: new Date(clock).toISOString(),
    updated_at: new Date(clock).toISOString(),
    ...p,
  };
  rows.push(row);
  return row;
}
const video = { bucket: "social-media", path: "u/v.mp4", type: "video" };
const photo = { bucket: "social-media", path: "u/p.jpg", type: "image" };

beforeEach(() => {
  rows = [];
  calls.length = 0;
  igStatus = [];
  ttStatus = [];
  failPublishOnce = false;
});

test("un reel se crea una sola vez, espera el procesado y se publica", async () => {
  const r = post({ platform: "instagram", kind: "reel", media: [video] });
  await tick();
  expect(r.status).toBe("processing");
  igStatus = ["IN_PROGRESS"];
  await tick();
  expect(r.status).toBe("processing");
  await tick();
  expect(r.status).toBe("published");
  expect(r.permalink).toContain("instagram.com/p/");
  expect(r.locked_until).toBeNull();
  expect(calls.filter((c) => c.startsWith("ig:create"))).toEqual(["ig:create:REELS"]);
});

test("un error de red al publicar se reintenta sin crear otro contenedor", async () => {
  const r = post({ platform: "instagram", kind: "image", media: [photo] });
  await tick();
  failPublishOnce = true;
  await tick();
  expect(r.status).toBe("processing");
  expect(r.attempts).toBe(1);
  clock += 120_000;
  await tick();
  expect(r.status).toBe("published");
  expect(calls.filter((c) => c.startsWith("ig:create")).length).toBe(1);
});

test("si Instagram rechaza el archivo, falla sin reintentos", async () => {
  const r = post({ platform: "instagram", kind: "story", media: [video] });
  await tick();
  igStatus = ["ERROR"];
  await tick();
  expect(r.status).toBe("failed");
  expect(r.error).toContain("no pudo procesar");
});

test("un carrusel espera a todos los hijos antes de crear el contenedor final", async () => {
  const r = post({ platform: "instagram", kind: "carousel", media: [photo, video] });
  await tick();
  expect(r.status).toBe("processing");
  expect(r.progress.children.length).toBe(2);
  igStatus = ["FINISHED", "IN_PROGRESS"];
  await tick();
  expect(calls.some((c) => c === "ig:create:CAROUSEL")).toBe(false);
  await tick(); // hijos listos → contenedor del carrusel
  expect(calls).toContain("ig:create:CAROUSEL");
  await tick(); // carrusel listo → publicado
  expect(r.status).toBe("published");
});

test("un vídeo de TikTok se sube por fragmentos en varios pasos y se publica", async () => {
  const r = post({
    platform: "tiktok",
    kind: "tiktok_video",
    media: [video],
    options: { privacy: "PUBLIC_TO_EVERYONE" },
  });
  await tick();
  expect(r.status).toBe("publishing");
  expect(calls).toContain("tt:init:direct:2");
  await tick();
  expect(calls.filter((c) => c.startsWith("tt:chunk"))).toEqual([
    `tt:chunk:0-${10 * 1024 * 1024 - 1}`,
    `tt:chunk:${10 * 1024 * 1024}-${25 * 1024 * 1024 - 1}`,
  ]);
  expect(r.status).toBe("processing");
  expect(r.progress.uploadUrl).toBeUndefined();
  ttStatus = ["PROCESSING_UPLOAD"];
  await tick();
  expect(r.status).toBe("processing");
  await tick();
  expect(r.status).toBe("published");
  expect(r.media_id).toBe("745");
});

test("TikTok: privacidad no disponible en la cuenta → falla antes de subir", async () => {
  const r = post({
    platform: "tiktok",
    kind: "tiktok_video",
    media: [video],
    options: { privacy: "FOLLOWER_OF_CREATOR" },
  });
  await tick();
  expect(r.status).toBe("failed");
  expect(calls.some((c) => c.startsWith("tt:init"))).toBe(false);
});

test("TikTok: fotos y envío a borradores", async () => {
  const p = post({
    platform: "tiktok",
    kind: "tiktok_photo",
    media: [photo, photo],
    options: { privacy: "SELF_ONLY" },
  });
  const v = post({
    platform: "tiktok",
    kind: "tiktok_video",
    media: [video],
    options: { mode: "inbox" },
  });
  await tick();
  expect(calls).toContain("tt:photos:2");
  expect(calls).toContain("tt:init:inbox:2");
  await tick(); // la foto termina; el vídeo sube fragmentos
  expect(p.status).toBe("published");
  expect(v.status).toBe("processing");
  ttStatus = ["SEND_TO_USER_INBOX"];
  await tick();
  expect(v.status).toBe("published");
  expect(v.progress.inbox).toBe(true);
});

test("una fila reservada por otro proceso no se toca; una programada para el futuro tampoco", async () => {
  const locked = post({
    platform: "instagram",
    kind: "reel",
    media: [video],
    locked_until: new Date(clock + 60_000).toISOString(),
  });
  const later = post({
    platform: "instagram",
    kind: "reel",
    media: [video],
    scheduled_at: new Date(clock + 3600_000).toISOString(),
  });
  await tick();
  expect(locked.status).toBe("scheduled");
  expect(later.status).toBe("scheduled");
  expect(calls).toEqual([]);
});

test("un carrusel grande crea sus archivos en varios pasos", async () => {
  const r = post({ platform: "instagram", kind: "carousel", media: Array(6).fill(photo) });
  await tick();
  expect(r.status).toBe("publishing");
  expect(r.progress.children.length).toBe(4);
  await tick();
  expect(r.status).toBe("processing");
  expect(r.progress.children.length).toBe(6);
});
