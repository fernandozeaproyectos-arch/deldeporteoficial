import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { requireAction } from "@/lib/editorial-access";

/** Vista previa de la pieza de Analytics que toca (o la que tocaría con `force`). */
export const previewAnalyticsCard = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "instagram");
    const { planCard } = await import("@/lib/ig-cards.server");
    const { cardSvg, cardCaption } = await import("@/lib/ig-cards");
    const { ISOTIPO_JPEG_B64 } = await import("@/lib/ig-logo");
    const now = await planCard(Date.now(), false);
    const plan = now.candidate ? now : await planCard(Date.now(), true);
    const logo = `data:image/jpeg;base64,${ISOTIPO_JPEG_B64}`;
    const c = plan.candidate;
    return {
      dueNow: !!now.candidate,
      why: now.why,
      leagues: plan.leagues,
      card: c
        ? {
            kind: c.payload.kind,
            reason: c.why,
            caption: cardCaption(c.payload),
            post: cardSvg(c.payload, "post", logo),
            story: cardSvg(c.payload, "story", logo),
          }
        : null,
    };
  });

/** Publica ya la pieza propuesta (post + historia), saltándose el horario. */
export const publishAnalyticsCardNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "instagram");
    const { planCard, publishCard } = await import("@/lib/ig-cards.server");
    const { getIgAccessToken } = await import("@/lib/ig-token.server");
    const plan = await planCard(Date.now(), true);
    if (!plan.candidate) throw new Error(plan.why);
    const token = await getIgAccessToken();
    if (!token) throw new Error("Falta el token de Instagram");
    return publishCard(token, plan.candidate);
  });

/** Previas de partidos que se escribirían ahora (sin guardar nada). */
export const previewPrevias = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "instagram");
    const { runPrevias } = await import("@/lib/previa.server");
    return runPrevias({ dry: true });
  });
