import { z } from "zod";
import { ANALYTICS_LEAGUES } from "./football";
export const analyticsQuery = z
  .object({
    league: z.coerce
      .number()
      .int()
      .refine((n) => ANALYTICS_LEAGUES.some((l) => l.id === n))
      .default(2),
    window: z.coerce
      .number()
      .int()
      .refine((n): n is 5 | 10 | 20 => [5, 10, 20].includes(n))
      .default(5),
    venue: z.enum(["all", "home", "away"]).default("all"),
    season: z.coerce.number().int().min(1900).max(2100).optional(),
    teamA: z.coerce.number().int().positive().max(2147483647).optional(),
    teamB: z.coerce.number().int().positive().max(2147483647).optional(),
    fixture: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
  })
  .strict();
