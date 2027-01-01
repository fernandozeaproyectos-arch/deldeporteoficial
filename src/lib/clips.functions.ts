import { createServerFn } from "@tanstack/react-start";

export const publicClips = createServerFn({ method: "GET" }).handler(async () => {
  const { listClips } = await import("./clips.server");
  return listClips().catch(() => []);
});
