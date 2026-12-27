import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const slug = z.string().regex(/^[a-z0-9-]{2,80}$/);
export const clubPage = createServerFn({ method: "GET" }).inputValidator((d: unknown) => slug.parse(d)).handler(async ({ data }) => (await import("./profiles.server")).clubProfile(data));
export const playerPage = createServerFn({ method: "GET" }).inputValidator((d: unknown) => slug.parse(d)).handler(async ({ data }) => (await import("./profiles.server")).playerProfile(data));
export const clubDirectory = createServerFn({ method: "GET" }).handler(async () => (await import("./profiles.server")).clubBoard());
export const findProfiles = createServerFn({ method: "GET" }).inputValidator((d: unknown) => z.string().max(80).parse(d)).handler(async ({ data }) => (await import("./profiles.server")).searchProfiles(data));
export const newsPlayers = createServerFn({ method: "GET" }).handler(async () => (await import("./profiles.server")).playersInNews());
export const storyPlayers = createServerFn({ method: "GET" }).inputValidator((d: unknown) => z.string().max(900).parse(d)).handler(async ({ data }) => (await import("./profiles.server")).storyPlayersOf(data));
