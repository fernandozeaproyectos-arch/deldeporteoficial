import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAction } from "./editorial-access";
import { assertEditorialDesk } from "./editorial-desk-contract";
import { z } from "zod";

/** Separate authenticated entrypoint: never resolves the public directory. */
export const getCorrespondentEditorialDesk = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    administrator: z.boolean(),
    scope: z.string().regex(/^[a-z0-9][a-z0-9-]{1,79}$/).optional(),
  }).strict().parse(input))
  .handler(async ({ context, data }) => {
    const roles = await requireAction(context, data.administrator || data.scope ? "roles" : "publish");
    const admin = roles.includes("admin");
    const { loadBureau } = await import("./bureau.server");
    const result = await loadBureau(admin ? "admin" : "editor", context.userId, data.scope);
    assertEditorialDesk(result, admin);
    return { kind: "editorial-desk-v1" as const, desk: result };
  });
