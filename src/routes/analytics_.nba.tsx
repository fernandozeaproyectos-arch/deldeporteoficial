import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { UsSportPage } from "@/components/analytics/us/UsSportPage";
import { usSportQuery } from "@/lib/analytics/us-sports.functions";
import { usSportHead } from "@/lib/analytics/us-sports-head";

export const Route = createFileRoute("/analytics_/nba")({
  validateSearch: z.object({
    a: z.string().max(4).optional().catch(undefined),
    b: z.string().max(4).optional().catch(undefined),
    vista: z.enum(["radar", "comparador"]).optional().catch(undefined),
  }),
  // La página llega con las cifras ya escritas (buscadores); si ESPN tarda, se completa en el navegador.
  loader: async ({ context }) => {
    await Promise.race([
      context.queryClient.ensureQueryData(usSportQuery("nba")).catch(() => null),
      new Promise((ok) => setTimeout(ok, 6000)),
    ]);
  },
  head: () => usSportHead("nba"),
  component: () => <UsSportPage sport="nba" />,
});
