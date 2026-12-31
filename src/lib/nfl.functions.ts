// Datos de la NFL para una nota, leídos en el servidor para que formen parte de la página.
import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { NflFacts } from "./nfl.server";

export const nflFacts = createServerFn({ method: "GET" })
  .validator((d: unknown) => z.object({ title: z.string().max(400), excerpt: z.string().max(1200).nullable().optional() }).parse(d))
  .handler(async ({ data }): Promise<NflFacts[] | null> => {
    const { nflTeamsIn } = await import("./nfl");
    const teams = nflTeamsIn(data);
    if (!teams.length) return null;
    const { nflTeamFacts } = await import("./nfl.server");
    const all = await Promise.race([
      Promise.all(teams.map(nflTeamFacts)),
      new Promise<null>((ok) => setTimeout(() => ok(null), 2500)),
    ]);
    const found = (all ?? []).filter((f): f is NflFacts => !!f && !!f.record);
    return found.length ? found : null;
  });
