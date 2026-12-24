import { z, ZodError } from "zod";
import { CATEGORIES } from "./categories";

export const PUBLIC_API_CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export function publicApiOptions() {
  return new Response(null, { status: 204, headers: PUBLIC_API_CORS });
}

export function publicApiJson(data: unknown, status = 200, maxAge = 60) {
  return Response.json(data, {
    status,
    headers: {
      ...PUBLIC_API_CORS,
      "Cache-Control": maxAge > 0 ? `public, max-age=${maxAge}` : "no-store",
    },
  });
}

export function publicApiError(status: number, code: string, message: string) {
  return publicApiJson({ error: { code, message } }, status, 0);
}

export function publicApiMethodNotAllowed() {
  const response = publicApiError(405, "method_not_allowed", "Esta API es de solo lectura.");
  response.headers.set("Allow", "GET, OPTIONS");
  return response;
}

export function publicApiFailure(error: unknown, context: string) {
  if (error instanceof ZodError) {
    return publicApiError(400, "invalid_parameters", "Revisa los parámetros de la consulta.");
  }
  console.error(`[public-api:${context}]`, error);
  return publicApiError(500, "internal_error", "No se pudieron cargar los datos.");
}

export function queryValues(url: URL) {
  return Object.fromEntries(url.searchParams.entries());
}

const category = z.string().trim().refine(
  (value) => CATEGORIES.some((item) => item.slug === value),
  "Categoría desconocida",
);

export const articleQuerySchema = z.object({
  category: category.optional(),
  q: z.string().trim().max(80).optional(),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  type: z.enum(["video", "live", "galeria", "podcast"]).optional(),
});

export const articleSlugSchema = z.string().trim().min(1).max(200).regex(/^[a-zA-Z0-9-]+$/);

export const fixturesQuerySchema = z.object({
  view: z.enum(["calendar", "results", "live"]).default("calendar"),
  league: z.coerce.number().int().positive().optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  /** Día del calendario (YYYY-MM-DD) para view=calendar; zona horaria con tz (minutos, getTimezoneOffset). */
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  tz: z.coerce.number().int().min(-840).max(840).optional(),
});

export const standingsQuerySchema = z.object({
  league: z.coerce.number().int().positive().optional(),
});

export const chatQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(80).default(50),
});
