// Analytics de NFL, NBA y MLB leído en el servidor (ESPN y Wikimedia Commons nunca se llaman desde el navegador).
import { createServerFn } from "@tanstack/react-start";
import { queryOptions } from "@tanstack/react-query";
import { z } from "zod";
import type { UsAnalytics, UsSport } from "./us-sports";

export const usSportData = createServerFn({ method: "GET" })
  .inputValidator((d: unknown) => z.object({ sport: z.enum(["nfl", "nba", "mlb"]) }).parse(d))
  .handler(async ({ data }): Promise<UsAnalytics> => {
    const { usAnalytics } = await import("./us-sports.server");
    return usAnalytics(data.sport);
  });

export const usSportQuery = (sport: UsSport) =>
  queryOptions({
    queryKey: ["us-analytics", sport],
    queryFn: () => usSportData({ data: { sport } }),
    staleTime: 10 * 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
