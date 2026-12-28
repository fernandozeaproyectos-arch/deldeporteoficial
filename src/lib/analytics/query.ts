import { z } from "zod";
import { ANALYTICS_LEAGUES, PROVIDER_LEAGUES, SHORT_CUPS } from "./football";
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
      .default(10),
    venue: z.enum(["all", "home", "away", "split"]).default("all"),
    season: z.coerce.number().int().min(1900).max(2100).optional(),
    teamA: z.coerce.number().int().positive().max(2147483647).optional(),
    teamB: z.coerce.number().int().positive().max(2147483647).optional(),
    fixture: z.coerce.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
  })
  .strict();

/** Preserve only supported, individually valid filters. Router search may also
 * include untouched tracking parameters, even after validateSearch runs. */
export function analyticsPageSearch(input: Record<string, unknown>) {
  const keys = ["league", "window", "venue", "season", "teamA", "teamB", "fixture"] as const;
  const entries = keys.flatMap((key) => {
    if (input[key] === undefined) return [];
    const result = analyticsQuery.safeParse({ [key]: input[key] });
    return result.success ? [[key, result.data[key]]] : [];
  });
  return Object.fromEntries(entries) as Partial<typeof analyticsQuery._output>;
}

/** Browser-only search parsing: invalid filters fall back to defaults, while
 * the public API retains its strict schema for direct requests. */
export function analyticsPageFilters(input: Record<string, unknown>) {
  const filters = analyticsQuery.parse(analyticsPageSearch(input));
  // Their season is still short, or is a cup: with ten matches most clubs would drop out of the rankings.
  if (input.window === undefined && (PROVIDER_LEAGUES.has(filters.league) || SHORT_CUPS.has(filters.league))) filters.window = 5;
  return filters;
}
