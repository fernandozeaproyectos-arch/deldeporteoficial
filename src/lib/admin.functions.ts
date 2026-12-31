import { editorialDayStart } from "./admin-control";
import { verifiedCoverMetadata } from "@/lib/cover-delivery";
import { rssRunDiagnostics, hasEditorialPermissionError } from "./rss-run-diagnostics";
import { allowed, requireAction } from "@/lib/editorial-access";
import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { cleanEditorialField, reviewPublication } from "@/lib/content-quality";
import { authorChoices, cleanAuthor } from "@/lib/article-authors";
import { STORY_THEME_SLUGS, storyThemeProblem } from "@/lib/stories";

const ROLES = ["admin", "editor", "redactor", "fotografo"] as const;
type AppRole = (typeof ROLES)[number];

export const getMyRoles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data } = await context.supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", context.userId);
    return { roles: (data ?? []).map(r => r.role) };
  });

export const listAdminArticles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { status?: string; limit?: number; search?: string; today?: boolean }) => z.object({ status: z.string().optional(), limit: z.number().int().optional(), search: z.string().trim().max(100).optional(), today: z.boolean().optional() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAction(context, "cms");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    let q = supabaseAdmin
      .from("articles")
      .select("id, slug, title, category, status, author, author_id, published_at, scheduled_at, image_url, article_type, updated_at")
      .order("updated_at", { ascending: false })
      .limit(Math.min(Math.max(data.limit ?? 100, 1), 200));
    if (data.status) q = q.eq("status", data.status as any);
    if (data.search) q = q.ilike("title", "%" + data.search.replace(/[\\%_]/g, match => "\\" + match) + "%");
    if (data.today) q = q.eq("status", "published").gte("published_at", editorialDayStart(new Date())).lte("published_at", new Date().toISOString());
    const { data: rows, error } = await q;
    if (error) throw new Error(error.message);
    return { articles: rows ?? [] };
  });

export const getAdminArticle = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => d)
  .handler(async ({ data, context }) => {
    await requireAction(context, "cms");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row, error } = await supabaseAdmin
      .from("articles")
      .select("*")
      .eq("id", data.id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return { article: row };
  });

/** Signatures offered in the editor. Only public names, never accounts. */
export const listArticleAuthors = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "publish");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await (supabaseAdmin as any).from("bureaus").select("name").eq("visible", true).order("name");
    if (error) console.error("listArticleAuthors", error.message);
    return authorChoices((data ?? []).map((row: { name: string }) => row.name));
  });

const ArticleInput = z.object({
  id: z.string().uuid().optional(),
  title: z.string().min(3),
  slug: z.string().min(3).max(220).regex(/^[a-z0-9-]+$/, "Slug inválido"),
  excerpt: z.string().min(10).max(500),
  content: z.string().min(20),
  category: z.string().min(1).max(50),
  article_type: z.enum([
    "noticia","breaking","live","cronica", "analisis","entrevista","reportaje","opinion","resultado","galeria","video","podcast","columna",
  ]).default("noticia"),
  status: z.enum(["draft","review","scheduled","published","archived"]).default("draft"),
  scheduled_at: z.string().datetime().nullable().optional(),
  image_url: z.string().url().nullable().optional(),
  cover_fit: z.string().max(20).optional(),
  // Nota propia de DelDeporte (redacción y vídeos originales): no exige fuente externa.
  own_content: z.boolean().optional(),
  source: z.string().max(120).nullable().optional(),
  source_url: z.string().url().nullable().optional(),
  image_credit: z.string().max(160).nullable().optional(),
  image_caption: z.string().max(300).nullable().optional(),
  video_url: z.string().url().nullable().optional(),
  video_provider: z.string().max(40).nullable().optional(),
  podcast_audio_url: z.string().url().nullable().optional(),
  podcast_duration: z.number().int().min(0).max(36000).nullable().optional(),
  gallery_images: z.array(z.object({
    url: z.string().url(),
    caption: z.string().max(300).optional(),
    credit: z.string().max(120).optional(),
  })).max(60).nullable().optional(),
  is_live: z.boolean().optional(),
  live_updates: z.array(z.object({
    time: z.string().max(20),
    title: z.string().max(180).optional(),
    body: z.string().max(1200),
    important: z.boolean().optional(),
  })).max(500).nullable().optional(),
  reading_time: z.number().int().min(0).max(120).nullable().optional(),
  seo_title: z.string().max(120).nullable().optional(),
  seo_description: z.string().max(220).nullable().optional(),
  og_image: z.string().url().nullable().optional(),
  featured: z.boolean().optional(),
  author: z.string().max(120).optional(),
  // Selección Historias: ausente = conservar; null = sin selección.
  story_theme: z.enum(STORY_THEME_SLUGS).nullable().optional(),
});

export const saveArticle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: unknown) => ArticleInput.parse(d))
  .handler(async ({ data, context }) => {
    const roles = await requireAction(context, "save");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const now = new Date().toISOString();
    // Editing a published story that keeps its cover publishes nothing new: it needs neither the
    // turn of the automatic publisher nor another comparison with every cover on the site.
    let keepsPublication = false;
    if (data.id && data.status === "published" && allowed(roles, "publish")) {
      const { data: current } = await supabaseAdmin.from("articles").select("status,image_url").eq("id", data.id).maybeSingle();
      keepsPublication = current?.status === "published" && (current.image_url ?? null) === (data.image_url ?? null);
    }
    const performSave = async (assertLease: () => Promise<void>) => {
    const isEditor = allowed(roles, "publish");

    if (!isEditor && data.id) {
      const { data: existing, error } = await supabaseAdmin.from("articles")
        .select("author_id,status,is_original,approved_at").eq("id", data.id).maybeSingle();
      if (error || !existing || existing.author_id !== context.userId || existing.is_original ||
          existing.approved_at || !["draft", "review"].includes(existing.status)) {
        throw new Error("Forbidden");
      }
    }

    let storyNeedsCleanReview = false;
    // Historias: sólo admin/editor marcan o desmarcan; la base lo vuelve a comprobar.
    if (data.story_theme !== undefined) {
      const { data: current } = data.id && data.story_theme
        ? await supabaseAdmin.from("articles").select("is_original,needs_source_review,review_reason").eq("id", data.id).maybeSingle()
        : { data: null };
      const problem = storyThemeProblem({
        canPublish: isEditor,
        theme: data.story_theme,
        isOriginal: Boolean(current?.is_original),
        flagged: Boolean(current?.needs_source_review || String(current?.review_reason ?? "").trim()),
      });
      // Avisos antiguos: si quien publica la vuelve a guardar y ahora pasa la revisión,
      // se limpian en este mismo guardado (más abajo), así que no bloquean Historias.
      if (problem && !(isEditor && problem.includes("avisos de calidad"))) throw new Error(problem);
      if (problem) storyNeedsCleanReview = true;
    }

    // Ensure a profile row exists (articles.author_id -> profiles.id)
    await supabaseAdmin.from("profiles").upsert(
      { id: context.userId, email: (context.claims as any)?.email ?? null },
      { onConflict: "id", ignoreDuplicates: true },
    );

    // Redactors can only save as draft/review
    let status = data.status;
    // Puerta ÚNICA de publicación: mismo filtro en panel, importación y MCP.
    // El editor visual envía HTML (formato, imágenes y vídeos): se revisa su texto por
    // párrafos y se guarda el HTML saneado, sin perder lo insertado en el cuerpo.
    const { isArticleHtml, articleHtmlToText, sanitizeArticleHtml } = await import("@/lib/article-html");
    const html = isArticleHtml(data.content);
    const own = data.own_content === true;
    if (own) {
      data.source = "DelDeporte";
      data.source_url = null;
      if (data.image_url && !String(data.image_credit ?? "").trim()) data.image_credit = "DelDeporte";
      if (data.image_url && !String(data.image_caption ?? "").trim()) data.image_caption = cleanEditorialField(data.title).slice(0, 300);
    }
    delete (data as any).own_content;
    const review = reviewPublication({
      title: data.title,
      excerpt: data.excerpt,
      content: html ? articleHtmlToText(sanitizeArticleHtml(data.content)) : data.content,
      ...(own ? {} : { source: data.source ?? null, sourceUrl: data.source_url ?? null }),
      articleType: data.article_type,
      preserveHeadline: true,
      newsroom: true,
    });
    const extraReasons: string[] = [];
    let coverProblem: string | null | undefined;
    if (data.image_url && !String(data.image_credit ?? "").trim()) {
      extraReasons.push("Falta el crédito de la imagen.");
    }
    if (data.image_url && !String(data.image_caption ?? "").trim()) {
      extraReasons.push("Falta el pie de foto o descripción de la imagen.");
    }
    if (!keepsPublication && ["published", "scheduled"].includes(data.status)) {
      const { loadCoverRegistry } = await import("@/lib/cover-registry.server");
      const { exclusiveCoverProblem } = await import("@/lib/cover-image.server");
      coverProblem = await exclusiveCoverProblem(data.image_url, await loadCoverRegistry(supabaseAdmin), data.id, false, own);
      if (coverProblem) extraReasons.push(`Portada exclusiva: ${coverProblem}`);
    }
    review.reasons.push(...extraReasons);
    const blocked = !review.ok || extraReasons.length > 0;
    if (!isEditor && (status !== "draft" && status !== "review" || data.scheduled_at || data.featured)) {
      throw new Error("Forbidden");
    }
    if (blocked && (status === "published" || status === "scheduled")) {
      status = "review";
    }
    if (storyNeedsCleanReview && blocked) {
      throw new Error("Esta nota tiene avisos de calidad pendientes y no puede entrar en Historias.");
    }

    const payload: any = {
      ...data,
      title: review.clean.title || cleanEditorialField(data.title),
      excerpt: cleanEditorialField(data.excerpt),
      content: html ? sanitizeArticleHtml(data.content) : review.clean.content || data.content,
      status,
      ...(!data.id && { author_id: context.userId, created_by: context.userId, content_origin: "newsroom" }),
      published_at: status === "published" ? now : data.scheduled_at ?? now,
      updated_at: now,
    };
    // Existing stories change signature through an audited function, never in this write.
    if (data.id) delete payload.author;
    else payload.author = cleanAuthor(isEditor ? data.author : null);
    if (status !== "scheduled") payload.scheduled_at = null;
    // `content_modified_at` sólo cambia cuando cambia el texto publicado
    // (titular, entradilla o cuerpo). Las tareas administrativas usan
    // `updated_at` y no alteran la fecha editorial visible.
    if (data.id) {
      const { data: prev } = await context.supabase
        .from("articles")
        .select("title, excerpt, content, content_modified_at, image_url")
        .eq("id", data.id)
        .maybeSingle();
      Object.assign(payload, verifiedCoverMetadata(data.image_url,prev?.image_url,coverProblem,now));
      const changed =
        !prev ||
        prev.title !== payload.title ||
        prev.excerpt !== payload.excerpt ||
        prev.content !== payload.content;
      if (changed) payload.content_modified_at = now;
      else if ((prev as any)?.content_modified_at) delete payload.content_modified_at;
    } else {
      Object.assign(payload, verifiedCoverMetadata(data.image_url,null,coverProblem,now));
      payload.content_modified_at = now;
    }
    if (isEditor) payload.editor_id = context.userId;
    // Quien publica la ha revisado y pasa los filtros: se borran los avisos antiguos.
    if (isEditor && !blocked) {
      payload.review_reason = null;
      payload.needs_source_review = false;
    }
    const writer = context.supabase;

    await assertLease();
    if (data.id) {
      // RLS and the trigger check ownership and state atomically with the write.
      const { data: updated, error } = await writer
        .from("articles").update(payload).eq("id", data.id).select("id, slug").maybeSingle();
      if (!error && !updated) throw new Error("Forbidden");
      if (error) throw new Error(error.message);
      let authorProblem: string | undefined;
      if (isEditor && data.author !== undefined) {
        const { error: failed } = await (writer as any).rpc("set_article_author", { p_id: data.id, p_author: cleanAuthor(data.author) });
        if (failed) {
          console.error("set_article_author", failed.message);
          authorProblem = "Los demás cambios se guardaron, pero no se pudo cambiar el autor.";
        }
      }
      return {
        ok: true,
        authorProblem,
        id: updated?.id,
        slug: updated?.slug,
        status,
        warning: blocked ? `La noticia quedó pendiente de revisión: ${review.reasons.join(" ")} Corrige el texto y vuelve a publicar.${authorProblem ? ` ${authorProblem}` : ""}` : authorProblem,
      };
    } else {
      const { data: inserted, error } = await writer
        .from("articles").insert(payload).select("id, slug").single();
      if (error) throw new Error(error.message);
      return {
        ok: true,
        id: inserted.id,
        slug: inserted.slug,
        status,
        warning: blocked ? `La noticia quedó pendiente de revisión: ${review.reasons.join(" ")} Corrige el texto y vuelve a publicar.` : undefined,
      };
    }
    };
    if (!keepsPublication && ["published", "scheduled"].includes(data.status)) {
      const { withRssCycleLease } = await import("@/lib/rss-cycle-lease.server");
      const result = await withRssCycleLease(supabaseAdmin, performSave, { reclaim: true });
      if (!("ok" in result)) throw new Error(result.error || "La carga automática de noticias está publicando. Vuelve a guardar en uno o dos minutos; tu texto sigue aquí.");
      return result;
    }
    return performSave(async () => {});
  });

export const deleteArticle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string }) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    await requireAction(context, "publish");
    const { error } = await context.supabase.from("articles").delete().eq("id", data.id).select("id").single();
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const listUsersWithRoles = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "roles");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: profiles } = await supabaseAdmin
      .from("profiles").select("id, display_name, email, avatar_url, created_at").order("created_at", { ascending: false }).limit(200);
    const { data: roles } = await supabaseAdmin.from("user_roles").select("user_id, role");
    const byUser = new Map<string, AppRole[]>();
    (roles ?? []).forEach((r: any) => {
      const arr = byUser.get(r.user_id) ?? [];
      arr.push(r.role);
      byUser.set(r.user_id, arr);
    });
    return {
      users: (profiles ?? []).map((p: any) => ({ ...p, roles: byUser.get(p.id) ?? [] })),
    };
  });

export const assignRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { email: string; role: AppRole }) =>
    z.object({ email: z.string().email(), role: z.enum(ROLES) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAction(context, "roles");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    // Find user by email through profiles
    const { data: profile } = await supabaseAdmin
      .from("profiles").select("id").eq("email", data.email).maybeSingle();
    if (!profile) throw new Error("Usuario no encontrado. Pídele que inicie sesión al menos una vez.");
    const { error } = await supabaseAdmin
      .from("user_roles").insert({ user_id: profile.id, role: data.role });
    if (error && !error.message.includes("duplicate")) throw new Error(error.message);
    return { ok: true };
  });

export const removeRole = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { user_id: string; role: AppRole | "contributor" }) =>
    z.object({ user_id: z.string().uuid(), role: z.enum([...ROLES, "contributor"]) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAction(context, "roles");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin
      .from("user_roles").delete().eq("user_id", data.user_id).eq("role", data.role);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

export const uploadArticleImage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { fileName: string; base64: string; contentType: string }) =>
    z.object({
      fileName: z.string().min(1).max(200),
      base64: z.string().min(1).max(27962028),
      contentType: z.string().regex(/^image\/(jpeg|png|webp|avif|gif)$/),
    }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAction(context, "images");
    const ext = data.contentType.split("/")[1];
    const safe = `${context.userId}/${Date.now()}-${Math.random().toString(36).slice(2,8)}.${ext}`;
    const buf = Buffer.from(data.base64, "base64");
    if (buf.byteLength > 20 * 1024 * 1024) throw new Error("La imagen supera el límite máximo de 20 MB.");
    const prefix = buf.subarray(0, 12);
    const valid = {
      jpeg: prefix.toString("hex").startsWith("ffd8ff"),
      png: prefix.toString("hex").startsWith("89504e470d0a1a0a"),
      webp: prefix.toString("ascii", 0, 4) === "RIFF" && prefix.toString("ascii", 8) === "WEBP",
      avif: prefix.toString("ascii", 4) === "ftypavif",
      gif: /^GIF8[79]a/.test(prefix.toString("ascii")),
    };
    if (!valid[ext as keyof typeof valid]) throw new Error("Formato de imagen inválido");
    const { error } = await context.supabase.storage.from("article-images")
      .upload(safe, buf, { contentType: data.contentType, upsert: false });
    if (error) throw new Error(error.message);
    const { data: pub } = context.supabase.storage.from("article-images").getPublicUrl(safe);
    return { url: pub.publicUrl };
  });
/** Indicador de consumo de la API deportiva para el panel. */
export const getSportsApiUsage = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "cms");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const day = new Date().toISOString().slice(0, 10);
    const { data, error } = await supabaseAdmin
      .from("api_football_usage")
      .select("day, requests, update_requests, remaining, last_result, next_allowed_at, updated_at")
      .eq("day", day)
      .maybeSingle();
    if (error) throw new Error("No se pudo consultar el consumo de la API deportiva.");
    const used = (data as any)?.requests ?? 0;
    return {
      day,
      used,
      available: (data as any)?.remaining ?? null,
      updates: (data as any)?.update_requests ?? 0,
      lastUpdate: (data as any)?.updated_at ?? null,
      lastResult: (data as any)?.last_result ?? null,
      nextAllowedAt: (data as any)?.next_allowed_at ?? null,
    };
  });

/** Estado del ciclo automático de noticias (panel editorial). */
export const getNewsAutomationStatus = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "cms");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: runs, error: runsError } = await supabaseAdmin
      .from("news_run_log")
      .select(
        "started_at, finished_at, candidates, rejected, sent_to_ai, published, pending, duplicates, error, outcome, detail, drafts, priority_candidates, ai_calls, top_priority, failure_kind",
      )
      .order("started_at", { ascending: false })
      .limit(40);
    if (runsError) throw new Error("No se pudo consultar el registro del motor RSS.");
    const list = (runs ?? []) as any[];
    const last = list[0] ?? null;
    const lastCompleted = list.find(r => r.finished_at) ?? null;
    const permissionBlocked = hasEditorialPermissionError(last) || (!last?.finished_at && hasEditorialPermissionError(lastCompleted));
    const lastError = permissionBlocked ? "Bloqueo de permisos del publicador RSS (editorial_access)." : list.find((r) => r.error)?.error ?? null;

    // El día editorial se reinicia a medianoche en Ciudad de México.
    const mxNow = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Mexico_City" }));
    const offsetMs = Date.now() - mxNow.getTime();
    const mxMidnight = new Date(mxNow);
    mxMidnight.setHours(0, 0, 0, 0);
    const dayStart = new Date(mxMidnight.getTime() + offsetMs);
    const todayRuns = list.filter((r) => Date.parse(r.started_at) >= dayStart.getTime());


    const { count: publishedToday, error: publishedTodayError } = await supabaseAdmin
      .from("articles")
      .select("id", { count: "exact", head: true })
      .eq("status", "published" as never)
      .gte("published_at", dayStart.toISOString());

    if (publishedTodayError || publishedToday === null) throw new Error("No se pudo verificar el número de publicaciones del día.");
    const { data: lastArticle, error: lastArticleError } = await supabaseAdmin
      .from("articles")
      .select("slug, title, published_at")
      .eq("status", "published" as never)
      .order("published_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (lastArticleError) throw new Error("No se pudo verificar la publicación más reciente.");
    const lastPublishedAt = (lastArticle as any)?.published_at ?? null;
    const hoursSince = lastPublishedAt
      ? (Date.now() - Date.parse(lastPublishedAt)) / 3_600_000
      : null;

    const diagnostics = rssRunDiagnostics(last?.detail, last?.drafts);
    const {data: pendingReviews, count: pendingCount, error: pendingError} = await supabaseAdmin.from("articles")
      .select("id, slug, title, review_reason", {count:"exact"}).eq("status","review")
      .eq("author","Redacción DelDeporte").eq("is_original", false)
      .or("content_origin.is.null,content_origin.eq.automated").not("source_url","is",null)
      .gte("created_at",new Date(Date.now()-24*3600_000).toISOString())
      .order("created_at",{ascending:false}).limit(12);
    if (pendingError) throw new Error("No se pudieron consultar las noticias pendientes de revisión.");
    const topReasons = diagnostics.topReasons.length ? diagnostics.topReasons
      : [...new Set((pendingReviews ?? []).map((r) => r.review_reason).filter((r): r is string => !!r))].slice(0,5);

    // Cron cada 30 min: la próxima corrida cae en :00 o :30.
    const next = new Date();
    next.setSeconds(0, 0);
    next.setMinutes(next.getMinutes() < 30 ? 30 : 60);

    const mxHour = Number(
      new Intl.DateTimeFormat("en-US", {
        hour: "numeric",
        hour12: false,
        timeZone: "America/Mexico_City",
      }).format(new Date()),
    );
    const activeHours = true;
    const priorityPending =
      (last?.priority_candidates ?? 0) > 0 && hoursSince !== null && hoursSince >= 2;

    // Reparaciones automáticas y bloqueos graves del día (bitácora en JSON).
    let repairedToday = 0;
    for (const r of todayRuns) {
      const raw = String(r.detail ?? "");
      if (!raw.trim().startsWith("{")) continue;
      try {
        repairedToday += Number(JSON.parse(raw)?.repaired ?? 0);
      } catch {
        /* detalle antiguo en texto plano */
      }
    }
    const blockedToday = todayRuns.reduce((n, r) => n + (r.rejected ?? 0), 0);
    const notesPerCall = todayRuns.length > 0 ? (publishedToday ?? 0) / todayRuns.length : 0;

    // Salud de fuentes: se guarda en la bitácora del último ciclo.
    let sources: any[] = [];
    let sourceAlerts: string[] = [];
    let disabledSources: any[] = [];
    try {
      const raw = String(last?.detail ?? "");
      if (raw.trim().startsWith("{")) {
        const parsed = JSON.parse(raw);
        sources = Array.isArray(parsed?.sources) ? parsed.sources : [];
        sourceAlerts = Array.isArray(parsed?.sourceAlerts) ? parsed.sourceAlerts : [];
        disabledSources = Array.isArray(parsed?.disabledSources) ? parsed.disabledSources : [];
      }
    } catch {
      /* detalle antiguo o truncado */
    }

    return {
      sources,
      sourceAlerts,
      disabledSources,
      publicationMode: "continuous" as const,
      repairedToday,
      blockedToday,
      notesPerCall: Math.round(notesPerCall * 10) / 10,
      lastRunAt: last?.started_at ?? null,
      lastOutcome: last?.outcome ?? null,
      candidates: last?.candidates ?? 0,
      published: last?.published ?? 0,
      pending: pendingCount ?? 0,
      pendingReviews: pendingReviews ?? [],
      detailIncomplete: diagnostics.invalidDetail,
      duplicates: last?.duplicates ?? 0,
      priorityCandidates: last?.priority_candidates ?? 0,
      topPriority: last?.top_priority ?? null,
      failureKind: permissionBlocked ? "falló el permiso de publicación" : last?.failure_kind ?? null,
      publishedToday: publishedToday ?? 0,
      topReasons,
      lastError,
      lastArticle: lastArticle
        ? { slug: (lastArticle as any).slug, title: (lastArticle as any).title, publishedAt: lastPublishedAt }
        : null,
      alertLevel:
        (mxHour >= 10 && (publishedToday ?? 0) === 0) ||
        (hoursSince !== null && hoursSince >= 6)
          ? "roja"
          : hoursSince !== null && hoursSince >= 3 && activeHours
            ? "amarilla"
            : null,
      priorityAlert: priorityPending,
      staleAlert: hoursSince !== null && hoursSince >= 6,
      hoursSincePublish: hoursSince,
      nextRunAt: next.toISOString(),
    };
  });

/** Ejecutar el mismo publicador privado desde el panel, con roles verificados. */
export const publishRssNow = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "publish");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: credential, error } = await supabaseAdmin.from("app_secrets")
      .select("value").eq("key", "rss_cron_token").maybeSingle();
    if (error || !credential?.value) throw new Error("Falta la credencial privada del cron RSS en Lovable Cloud.");
    const { dispatchScheduledRss } = await import("@/routes/api/public/hooks/generate-news");
    const response = await dispatchScheduledRss(new Request("https://internal.invalid/api/public/hooks/generate-news", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${credential.value}` },
      body: "{}",
    }));
    const result = await response.json() as {ok?: boolean; error?: string | null; outcome?: string; skipped?: string; created?: string[]};
    if ((!response.ok || result.error || result.ok === false) && !result.created?.length) throw new Error(result.error || "El publicador no pudo ejecutar el ciclo.");
    const slugs = result.created ?? [];
    if (!slugs.length) return { articles: [] as {slug:string;title:string}[], outcome: result.skipped || result.outcome || "No hay noticias nuevas que cumplan los controles en este turno.", warning:null as string|null };
    // Keep verification URLs small even when releasing the entire saved queue.
    const batches: string[][] = [];
    for (let i = 0; i < slugs.length; i += 25) batches.push(slugs.slice(i, i + 25));
    const reads = await Promise.all(batches.map(batch => supabaseAdmin.from("articles")
      .select("slug, title").eq("status", "published").in("slug", batch)));
    if (reads.some(read => read.error)) throw new Error("El ciclo terminó, pero no se pudieron verificar los enlaces publicados. Actualiza el panel.");
    return { articles: reads.flatMap(read => read.data ?? []), outcome: result.outcome || "publicado", warning: result.error ?? null };
  });

export const saveSubmission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    id: z.string().uuid().nullable(),
    title: z.string().trim().min(3).max(220),
    excerpt: z.string().max(500),
    content: z.string().min(1).max(100000),
    category: z.enum(["futbol","formula-1","nba","tenis","nfl","motogp","historias"]),
    submit: z.boolean(),
  }).strict().parse(input))
  .handler(async ({ context, data }) => {
    await requireAction(context, "submission");
    const { data: id, error } = await context.supabase.rpc("save_submission", {
      p_id: data.id as string, p_title: data.title, p_excerpt: data.excerpt, p_content: data.content,
      p_category: data.category, p_submit: data.submit,
    });
    if (error) throw new Error("No se pudo guardar el borrador");
    return { id };
  });

export const reassignArticle = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => z.object({
    id: z.string().uuid(), authorId: z.string().uuid(), reason: z.string().trim().min(5).max(500),
  }).strict().parse(input))
  .handler(async ({ context, data }) => {
    await requireAction(context, "publish");
    const { error } = await context.supabase.rpc("reassign_article", {
      p_id: data.id, p_author: data.authorId, p_reason: data.reason,
    });
    if (error) throw new Error("No se pudo reasignar la autoría");
    return { ok: true };
  });

export const listMySubmissions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "submission");
    const { data, error } = await context.supabase.rpc("my_submissions");
    if (error) throw new Error("No se pudieron consultar tus contenidos");
    return data ?? [];
  });

// ── Retirar y redirigir ─────────────────────────────────────────────────────────────
// Una nota retirada pasa a «archived» y su dirección redirige (301) a otra página de la
// web, para no dejar un 404 ni perder lo que valía en Google.
async function redirectsDb() {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- tabla sin tipos generados
  return supabaseAdmin as any;
}
function redirectsError(e: { message?: string } | null) {
  if (!e) return;
  if (/article_redirects|does not exist|schema cache/i.test(e.message ?? ""))
    throw new Error("Falta aplicar en Supabase la migración 20261230000100_article_redirects.sql");
  throw new Error("No se pudo guardar la redirección");
}
async function checkTarget(db: any, from: string, to: string) {
  if (to === `/noticia/${from}`) throw new Error("La nota no puede redirigir a sí misma");
  const m = /^\/noticia\/([a-z0-9-]+)$/.exec(to);
  if (m) {
    const { data } = await db.from("articles").select("status").eq("slug", m[1]).maybeSingle();
    if (data?.status !== "published") throw new Error("La nota de destino no está publicada");
    const { data: chain } = await db.from("article_redirects").select("to_path").eq("from_slug", m[1]).maybeSingle();
    if (chain) throw new Error("La nota de destino también está redirigida: elige la nota final");
  }
}

export const retireAndRedirect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { id: string; to: string }) =>
    z.object({ id: z.string().uuid(), to: z.string().max(500) }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAction(context, "publish");
    const { redirectTarget } = await import("./article-redirects");
    const to = redirectTarget(data.to);
    if (!to) throw new Error("Destino no válido: pega una dirección de deldeporte.com o el slug de otra nota");
    const db = await redirectsDb();
    const { data: a } = await db.from("articles").select("slug").eq("id", data.id).maybeSingle();
    if (!a?.slug) throw new Error("Nota no encontrada");
    await checkTarget(db, a.slug, to);
    const { error } = await db.from("article_redirects").upsert(
      { from_slug: a.slug, to_path: to, reason: "retirada", created_by: context.userId },
      { onConflict: "from_slug" },
    );
    redirectsError(error);
    const { error: e2 } = await context.supabase
      .from("articles")
      .update({ status: "archived" })
      .eq("id", data.id)
      .select("id")
      .single();
    if (e2) throw new Error(e2.message);
    return { from: a.slug, to };
  });

export const listArticleRedirects = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireAction(context, "publish");
    const db = await redirectsDb();
    const { data, error } = await db
      .from("article_redirects")
      .select("from_slug,to_path,reason,created_at")
      .order("created_at", { ascending: false })
      .limit(300);
    if (error) redirectsError(error);
    return (data ?? []) as { from_slug: string; to_path: string; reason: string | null; created_at: string }[];
  });

/** Redirección manual (por ejemplo, para una nota antigua que ya da 404). */
export const saveArticleRedirect = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d: { from: string; to: string; remove?: boolean }) =>
    z.object({ from: z.string().max(500), to: z.string().max(500), remove: z.boolean().optional() }).parse(d),
  )
  .handler(async ({ data, context }) => {
    await requireAction(context, "publish");
    const { cleanSlug, redirectTarget } = await import("./article-redirects");
    const from = cleanSlug(data.from);
    if (!from) throw new Error("Dirección de origen no válida");
    const db = await redirectsDb();
    if (data.remove) {
      const { error } = await db.from("article_redirects").delete().eq("from_slug", from);
      redirectsError(error);
      return { ok: true };
    }
    const to = redirectTarget(data.to);
    if (!to) throw new Error("Destino no válido");
    const { data: live } = await db.from("articles").select("status").eq("slug", from).maybeSingle();
    if (live?.status === "published")
      throw new Error("Esa nota sigue publicada: usa «Retirar y redirigir» en la lista");
    await checkTarget(db, from, to);
    const { error } = await db.from("article_redirects").upsert(
      { from_slug: from, to_path: to, reason: "manual", created_by: context.userId },
      { onConflict: "from_slug" },
    );
    redirectsError(error);
    return { ok: true };
  });
