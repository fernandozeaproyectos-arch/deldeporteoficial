import { useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { saveArticle } from "@/lib/admin.functions";
import { autoPublishArticleToInstagram } from "@/lib/instagram.functions";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORIES } from "@/lib/categories";
import { storySelectionValue } from "@/lib/stories";
import { toast } from "sonner";
import { Upload, Save, Crosshair } from "lucide-react";
import { coverPosition, detectFocus, formatFocus, parseFocus } from "@/lib/cover-focus";
import { photoCreditFromUrl } from "@/lib/photo-credit";
import { normalizeCoverFile } from "@/lib/cover-normalize";
import { AuthorField } from "@/components/admin/AuthorField";
import { cleanAuthor, DEFAULT_AUTHOR } from "@/lib/article-authors";
import { RichTextEditor } from "@/components/admin/RichTextEditor";
import { reviewPublication } from "@/lib/content-quality";
import { articleHtmlToText, isArticleHtml } from "@/lib/article-html";

const TYPES = ["noticia","breaking","live","cronica","analisis","entrevista","reportaje","opinion","resultado","galeria","video","podcast","columna"] as const;
const STATUSES = ["draft","review","scheduled","published","archived"] as const;

function slugify(s: string) {
  return s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s-]/g, "").trim().replace(/\s+/g, "-").slice(0, 200);
}

export function ArticleEditor({ initial, isEditor }: { initial?: any; isEditor: boolean }) {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const save = useServerFn(saveArticle);
  const pushIg = useServerFn(autoPublishArticleToInstagram);

  const [form, setForm] = useState<any>(() => ({
    id: initial?.id,
    title: initial?.title ?? "",
    slug: initial?.slug ?? "",
    excerpt: initial?.excerpt ?? "",
    content: initial?.content ?? "",
    author: initial?.author || DEFAULT_AUTHOR,
    category: initial?.category ?? "futbol",
    article_type: initial?.article_type ?? "noticia",
    status: initial?.status ?? "draft",
    image_url: initial?.image_url ?? "",
    cover_fit: initial?.cover_fit ?? "cover",
    scheduled_at: initial?.scheduled_at ? new Date(initial.scheduled_at).toISOString().slice(0,16) : "",
    source: initial?.source ?? "",
    source_url: initial?.source_url ?? "",
    image_credit: initial?.image_credit ?? "",
    image_caption: initial?.image_caption ?? "",
    video_url: initial?.video_url ?? "",
    podcast_audio_url: initial?.podcast_audio_url ?? "",
    seo_title: initial?.seo_title ?? "",
    seo_description: initial?.seo_description ?? "",
    og_image: initial?.og_image ?? "",
    is_live: initial?.is_live ?? false,
    featured: initial?.featured ?? false,
    reading_time: initial?.reading_time ?? "",
    story_theme: initial?.story_theme ?? "",
  }));
  const [savedAuthor, setSavedAuthor] = useState<string | null>(initial?.id ? initial.author ?? null : null);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toIg, setToIg] = useState(true);
  const [photoFrom, setPhotoFrom] = useState("");
  // Nota propia: redacción y vídeos de DelDeporte, sin fuente externa.
  const [own, setOwn] = useState<boolean>(() => !!initial?.id && /^deldeporte$/i.test(String(initial?.source ?? "").trim()) && !initial?.source_url);

  useEffect(() => {
    if (!form.id && form.title && !initial?.slug) {
      setForm((f: any) => ({ ...f, slug: slugify(f.title) }));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form.title]);

  function set<K extends string>(k: K, v: any) {
    setForm((f: any) => ({ ...f, [k]: v }));
  }

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>, field: "image_url" | "og_image") {
    const input = e.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    await uploadImageFile(file, field);
    input.value = "";
  }

  /** Arrastrar o pegar (Ctrl+V) una foto en la portada: la sube igual que «Subir imagen». */
  function coverFromTransfer(items: DataTransfer | null) {
    const file = Array.from(items?.files ?? []).find((f) => f.type.startsWith("image/"));
    if (file && !uploading) { void uploadImageFile(file, "image_url"); return true; }
    return false;
  }

  async function uploadImageFile(original: File, field: "image_url" | "og_image") {
    const input = { value: "" };
    setUploadError(null);
    // Siempre un JPG legible y de tamaño razonable, para que la verificación de portada no falle.
    const file = await normalizeCoverFile(original);
    if (file.size > 20 * 1024 * 1024) {
      const message = "La imagen supera el límite máximo de 20 MB.";
      setUploadError(message);
      toast.error(message);
      input.value = "";
      return;
    }

    let contentType = file.type;
    if (!/^image\/(jpeg|png|webp|avif|gif)$/.test(contentType)) {
      const ext = file.name.split(".").pop()?.toLowerCase();
      contentType = ext === "png" ? "image/png"
        : ext === "webp" ? "image/webp"
        : ext === "avif" ? "image/avif"
        : ext === "gif" ? "image/gif"
        : ext === "jpg" || ext === "jpeg" ? "image/jpeg"
        : "";
      if (!contentType) {
        const message = "Formato no soportado. Usa JPG, PNG, WEBP, AVIF o GIF.";
        setUploadError(message);
        toast.error(message);
        input.value = "";
        return;
      }
    }

    // Vista previa local inmediata
    const localPreview = URL.createObjectURL(file);
    if (field === "image_url") {
      setPreview(localPreview);
      // Centrado automático: busca caras o la zona con más detalle y guarda ese punto.
      detectFocus(localPreview).then((f) => { if (f) set("cover_fit", formatFocus(f)); });
    }

    setUploading(true);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || !auth.user) throw new Error("Tu sesión venció. Vuelve a iniciar sesión para subir imágenes.");

      const extension = contentType === "image/jpeg" ? "jpg" : contentType.split("/")[1];
      const path = `${auth.user.id}/${Date.now()}-${crypto.randomUUID()}.${extension}`;
      const { error } = await supabase.storage
        .from("article-images")
        .upload(path, file, { contentType, cacheControl: "31536000", upsert: false });
      if (error) throw new Error(error.message);

      const url = `https://deldeporte.com/api/public/article-image?path=${encodeURIComponent(path)}`;
      set(field, url);
      toast.success("Imagen subida");
    } catch (err: any) {
      console.error("upload image failed", err);
      const message = err?.message ?? "No fue posible subir la imagen.";
      setUploadError(message);
      toast.error(message);
    } finally {
      setUploading(false);
      input.value = "";
    }
  }

  function validate(payload: any): string | null {
    const text = String(payload.content ?? "").replace(/<[^>]*>/g, " ").trim();
    if (!payload.title || payload.title.trim().length < 3) return "El titular debe tener al menos 3 caracteres.";
    if (!payload.slug || !/^[a-z0-9-]{3,}$/.test(payload.slug)) return "El slug (URL) es obligatorio y solo admite minúsculas, números y guiones.";
    if (!payload.excerpt || payload.excerpt.trim().length < 10) return "La entradilla debe tener al menos 10 caracteres.";
    if (text.length < 20) return "El cuerpo de la noticia debe tener al menos 20 caracteres.";
    if (payload.status === "scheduled" && !payload.scheduled_at) return "Elige fecha y hora para programar la publicación.";
    if (payload.status === "published" || payload.status === "scheduled") {
      // Mismo criterio que el servidor: el HTML del editor se revisa por párrafos.
      const raw = String(payload.content ?? "");
      const review = reviewPublication({
        title: payload.title,
        excerpt: payload.excerpt ?? "",
        content: isArticleHtml(raw) ? articleHtmlToText(raw) : text,
        ...(own ? {} : { source: payload.source ?? null, sourceUrl: payload.source_url ?? null }),
        articleType: payload.article_type,
        newsroom: true,
      });
      const reasons = [...review.reasons];
      if (!own && payload.image_url && !String(payload.image_credit ?? "").trim()) {
        reasons.push("Falta el crédito de la imagen.");
      }
      if (!own && payload.image_url && !String(payload.image_caption ?? "").trim()) {
        reasons.push("Falta el pie de foto o descripción de la imagen.");
      }
      if (reasons.length > 0) {
        return `No se puede publicar todavía: ${reasons.join(" ")} Corrígelo o guárdalo como borrador / revisión.`;
      }
    }
    return null;
  }

  async function handleSave(targetStatus?: string) {
    setSaveError(null);
    if (uploading) { toast.error("Espera a que termine de subirse la portada."); return; }
    const draft: any = { ...form };
    if (targetStatus) draft.status = targetStatus;
    const invalid = validate(draft);
    if (invalid) {
      setSaveError(invalid);
      toast.error(invalid);
      return;
    }
    setSaving(true);
    try {
      const payload: any = { ...draft };
      if (own) {
        payload.own_content = true;
        payload.source = "DelDeporte";
        payload.source_url = "";
      }
      // empty strings → null
      ["scheduled_at","source","source_url","image_credit","image_caption","video_url","podcast_audio_url","seo_title","seo_description","og_image","image_url"].forEach(k => {
        if (payload[k] === "") payload[k] = null;
      });
      // Sólo admin/editor envían la selección; para el resto se conserva lo guardado.
      if (isEditor) payload.story_theme = storySelectionValue(isEditor, !!payload.story_theme, payload.story_theme);
      else delete payload.story_theme;
      // The signature of an existing story is only sent when somebody changed it.
      if (!isEditor || initial?.is_original || (form.id && cleanAuthor(form.author) === savedAuthor)) delete payload.author;
      if (payload.scheduled_at) payload.scheduled_at = new Date(payload.scheduled_at).toISOString();
      if (payload.reading_time === "" || payload.reading_time == null) payload.reading_time = null;
      else payload.reading_time = Number(payload.reading_time);

      const res = await save({ data: payload });
      if (!res?.id) throw new Error("El servidor no confirmó el guardado. Inténtalo de nuevo.");
      const finalStatus = res.status ?? targetStatus ?? form.status;
      setForm((f: any) => ({ ...f, id: res.id, status: finalStatus }));
      if (!("authorProblem" in res && res.authorProblem)) setSavedAuthor(cleanAuthor(form.author));
      if (res.warning) {
        setSaveError(res.warning);
        toast.warning(res.warning);
      } else {
        toast.success(finalStatus === "published" ? "Noticia publicada" : "Guardado");
      }
      qc.invalidateQueries({ queryKey: ["admin-articles"] });
      qc.invalidateQueries({ queryKey: ["admin-article", res.id] });

      if (finalStatus === "published" && toIg && res.id) {
        toast.info("Publicando en Instagram (post + historia)…");
        try {
          const ig = await pushIg({ data: { articleId: res.id } });
          toast.success(ig.skipped ? "Ya estaba publicada en Instagram" : "Publicada en Instagram");
        } catch (err: any) {
          toast.error(`Instagram: ${err?.message ?? "error al publicar"}`);
        }
      }

      if (!form.id) {
        navigate({ to: "/admin/articulos/$id/editar", params: { id: res.id } });
      }
    } catch (e: any) {
      console.error("saveArticle failed", e);
      const raw = e?.message ?? "";
      const message = /forbidden/i.test(raw)
        ? "No tienes permisos para publicar con este rol."
        : /duplicate key|slug/i.test(raw) && /unique/i.test(raw)
          ? "Ya existe una noticia con ese slug. Cámbialo."
          : raw || "Error al guardar. Revisa los campos e inténtalo de nuevo.";
      setSaveError(message);
      toast.error(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
      <div className="space-y-4">
        {initial?.status === "review" && initial?.review_reason && <section role="status" className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <h2 className="font-semibold">Motivo de revisión del motor RSS</h2>
          <p className="mt-1 whitespace-pre-wrap break-words">{initial.review_reason}</p>
        </section>}
        <div>
          <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Titular</label>
          <input
            value={form.title}
            onChange={(e) => set("title", e.target.value)}
            placeholder="Titular de la noticia"
            className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-xl font-bold"
          />
        </div>
        <div>
          <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Slug (URL)</label>
          <input
            value={form.slug}
            onChange={(e) => set("slug", slugify(e.target.value))}
            className="mt-1 w-full rounded-md border bg-background px-3 py-2 font-mono text-sm"
          />
        </div>
        <div>
          <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Entradilla</label>
          <textarea
            value={form.excerpt}
            onChange={(e) => set("excerpt", e.target.value)}
            rows={3}
            className="mt-1 w-full rounded-md border bg-background px-3 py-2 text-sm"
            placeholder="Resumen de 1-2 frases que se mostrará en listas y buscadores."
          />
        </div>
        <div>
          <label className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Cuerpo de la noticia</label>
          <div className="mt-1">
            <RichTextEditor
              value={form.content}
              onChange={(html) => set("content", html)}
              placeholder="Escribe la noticia: titulares intermedios, párrafos, citas, enlaces…"
            />
          </div>
        </div>

        {saveError && (
          <div role="alert" className="rounded-md border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm font-medium text-destructive">
            {saveError}
          </div>
        )}

        <details className="rounded-md border bg-background p-4">
          <summary className="cursor-pointer text-sm font-semibold">SEO y metadatos sociales</summary>
          <div className="mt-3 grid gap-3">
            <input value={form.seo_title} onChange={(e) => set("seo_title", e.target.value)} placeholder="SEO title (≤60 chars)" className="rounded-md border bg-background px-3 py-2 text-sm" />
            <textarea value={form.seo_description} onChange={(e) => set("seo_description", e.target.value)} placeholder="Meta description (≤160 chars)" rows={2} className="rounded-md border bg-background px-3 py-2 text-sm" />
            <div className="flex items-center gap-2">
              <input value={form.og_image} onChange={(e) => set("og_image", e.target.value)} placeholder="OG image URL" className="flex-1 rounded-md border bg-background px-3 py-2 text-sm" />
              <label className="cursor-pointer rounded-md border bg-secondary px-3 py-2 text-xs"><Upload className="inline h-3 w-3" /> Subir<input type="file" accept="image/*" hidden onChange={(e) => handleImageUpload(e, "og_image")} /></label>
            </div>
          </div>
        </details>

        <details className="rounded-md border bg-background p-4">
          <summary className="cursor-pointer text-sm font-semibold">Multimedia (vídeo / podcast / fuente)</summary>
          <div className="mt-3 grid gap-3">
            <input value={form.video_url} onChange={(e) => set("video_url", e.target.value)} placeholder="URL vídeo (YouTube/Vimeo)" className="rounded-md border bg-background px-3 py-2 text-sm" />
            <input value={form.podcast_audio_url} onChange={(e) => set("podcast_audio_url", e.target.value)} placeholder="URL audio podcast (MP3)" className="rounded-md border bg-background px-3 py-2 text-sm" />
            {!own && <input value={form.source} onChange={(e) => set("source", e.target.value)} placeholder="Fuente" className="rounded-md border bg-background px-3 py-2 text-sm" />}
            {!own && <input value={form.source_url} onChange={(e) => set("source_url", e.target.value)} placeholder="URL fuente original (obligatoria para publicar)" className="rounded-md border bg-background px-3 py-2 text-sm" />}
            <input value={form.image_credit} onChange={(e) => set("image_credit", e.target.value)} placeholder={own ? "Crédito de la imagen (si lo dejas vacío: DelDeporte)" : "Crédito de la imagen (obligatorio si hay portada)"} className="rounded-md border bg-background px-3 py-2 text-sm" />
            <input value={form.image_caption} onChange={(e) => set("image_caption", e.target.value)} placeholder={own ? "Pie de foto (si lo dejas vacío se usa el titular)" : "Pie de foto / descripción de la imagen"} className="rounded-md border bg-background px-3 py-2 text-sm" />
          </div>
        </details>
      </div>

      <aside className="space-y-4">
        <label className={`flex cursor-pointer items-start gap-3 rounded-md border p-4 ${own ? "border-primary bg-primary/10" : "bg-background"}`}>
          <input type="checkbox" className="mt-0.5 h-4 w-4 accent-[hsl(var(--primary))]" checked={own} onChange={(e) => setOwn(e.target.checked)} />
          <span>
            <span className="block text-sm font-bold">Nota original de DelDeporte</span>
            <span className="block text-[11px] text-muted-foreground">Redacción, fotos y vídeos propios. No pide fuente externa; el crédito y el pie de foto se completan solos si los dejas vacíos.</span>
          </span>
        </label>
        <div
          className="rounded-md border bg-background p-4 outline-none focus-within:ring-2 focus-within:ring-ring"
          tabIndex={0}
          onDragOver={(e) => { if (Array.from(e.dataTransfer.items).some((i) => i.type.startsWith("image/"))) e.preventDefault(); }}
          onDrop={(e) => { if (coverFromTransfer(e.dataTransfer)) e.preventDefault(); }}
          onPaste={(e) => { if (coverFromTransfer(e.clipboardData)) e.preventDefault(); }}
        >
          <div className="text-xs font-bold uppercase tracking-wide text-muted-foreground mb-2">Imagen de portada</div>
          {preview || form.image_url ? (
            <div>
              <div
                className="relative cursor-crosshair"
                title="Haz clic sobre lo importante de la foto para centrarla ahí"
                onClick={(e) => {
                  const r = e.currentTarget.getBoundingClientRect();
                  set("cover_fit", formatFocus({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 }));
                }}
              >
                <img src={preview ?? form.image_url} alt="" className="w-full rounded object-contain aspect-video bg-black/80" />
                {parseFocus(form.cover_fit) && (
                  <span
                    aria-hidden
                    className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-primary/70 shadow"
                    style={{ left: `${parseFocus(form.cover_fit)!.x}%`, top: `${parseFocus(form.cover_fit)!.y}%` }}
                  />
                )}
                {uploading && (
                  <div className="absolute inset-0 flex items-center justify-center rounded bg-black/50 text-xs font-bold text-white">
                    Subiendo…
                  </div>
                )}
              </div>
              <div className="mt-2 grid grid-cols-[16fr_9fr_12fr] items-end gap-2" aria-label="Así se verá la portada">
                {[["aspect-video", "Portada"], ["aspect-[9/16]", "Móvil"], ["aspect-square", "Tarjeta"]].map(([ratio, label]) => (
                  <figure key={label} className="min-w-0">
                    <img src={preview ?? form.image_url} alt="" className={`w-full rounded object-cover ${ratio}`} style={{ objectPosition: coverPosition(form.cover_fit) }} />
                    <figcaption className="mt-0.5 text-center text-[10px] text-muted-foreground">{label}</figcaption>
                  </figure>
                ))}
              </div>
              <div className="mt-1 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                <span className="inline-flex items-center gap-1"><Crosshair className="h-3 w-3" />{parseFocus(form.cover_fit) ? "Centrada automáticamente · clic en la foto para ajustar" : "Clic en lo importante de la foto para centrarla"}</span>
                {preview && (
                  <button type="button" className="underline" onClick={() => detectFocus(preview).then((f) => f && set("cover_fit", formatFocus(f)))}>Auto</button>
                )}
              </div>
            </div>
          ) : (
            <div className="aspect-video rounded border-2 border-dashed bg-secondary flex flex-col items-center justify-center gap-1 p-3 text-center text-xs text-muted-foreground">
              <Upload className="h-5 w-5" />
              <span className="font-semibold text-foreground">Arrastra aquí la foto</span>
              <span>o cópiala en el navegador y pulsa Ctrl+V aquí</span>
            </div>
          )}
          <label className="mt-2 flex cursor-pointer items-center justify-center gap-2 rounded-md border bg-secondary px-3 py-2 text-xs focus-within:ring-2 focus-within:ring-ring">
            <Upload className="h-3 w-3" /> {uploading ? "Subiendo…" : "Subir imagen"}
            <input type="file" accept="image/jpeg,image/png,image/webp,image/avif,image/gif" className="sr-only" disabled={uploading} onChange={(e) => handleImageUpload(e, "image_url")} />
          </label>
          <p className="mt-1 text-[11px] text-muted-foreground">JPG, PNG, WEBP, AVIF o GIF · máximo 20 MB</p>
          {(preview || form.image_url) && (
            <div className="mt-3 rounded-md border border-dashed p-2">
              <label className="block text-[11px] font-semibold">¿De dónde sacaste la foto? (pega el enlace)</label>
              <input
                value={photoFrom}
                onChange={(e) => {
                  setPhotoFrom(e.target.value);
                  const credit = photoCreditFromUrl(e.target.value);
                  if (credit) set("image_credit", credit);
                }}
                placeholder="https://… (la página o la imagen)"
                className="mt-1 w-full rounded-md border bg-background px-2 py-1.5 text-xs"
              />
              <p className="mt-1 text-[11px] text-muted-foreground">
                {form.image_credit ? <>Crédito: <b className="text-foreground">{form.image_credit}</b> · no cambia la foto subida</> : "Se guarda como crédito de la foto; no cambia la foto subida."}
              </p>
            </div>
          )}
          {uploadError && <p role="alert" className="mt-1 text-xs font-medium text-destructive">{uploadError}</p>}
          {/article-image\?path=/.test(String(form.image_url ?? "")) ? (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-md bg-primary/10 px-2 py-1.5 text-[11px]">
              <span className="font-semibold text-primary">✓ Foto subida a DelDeporte</span>
              <button type="button" className="underline text-muted-foreground" onClick={() => { set("image_url", ""); setPreview(null); set("cover_fit", "cover"); }}>Quitar</button>
            </div>
          ) : (
            <input value={form.image_url ?? ""} onChange={(e) => set("image_url", e.target.value)} placeholder="…o pega el enlace directo de la imagen" className="mt-2 w-full rounded-md border bg-background px-2 py-1.5 text-xs" />
          )}
        </div>

        <div className="rounded-md border bg-background p-4 space-y-3">
          <Field label="Estado">
            <select value={form.status} onChange={(e) => set("status", e.target.value)} className="w-full rounded-md border bg-background px-2 py-1.5 text-sm">
              {STATUSES.map(s => <option key={s} value={s} disabled={!isEditor && (s === "published" || s === "scheduled" || s === "archived")}>{s}</option>)}
            </select>
            {!isEditor && <p className="mt-1 text-[11px] text-muted-foreground">Los redactores solo pueden enviar a revisión; un editor publicará.</p>}
          </Field>
          {form.status === "scheduled" && (
            <Field label="Programar para">
              <input type="datetime-local" value={form.scheduled_at} onChange={(e) => set("scheduled_at", e.target.value)} className="w-full rounded-md border bg-background px-2 py-1.5 text-sm" />
            </Field>
          )}
          <Field label="Autor">
            <AuthorField value={form.author} onChange={(v) => set("author", v)} isEditor={isEditor} original={!!initial?.is_original} />
          </Field>
          <Field label="Categoría">
            <select value={form.category} onChange={(e) => set("category", e.target.value)} className="w-full rounded-md border bg-background px-2 py-1.5 text-sm">
              {CATEGORIES.filter(c => c.slug !== "historias" || initial?.category === "historias").map(c =>
                <option key={c.slug} value={c.slug}>{c.slug === "historias" ? "Historias (categoría anterior)" : c.name}</option>)}
            </select>
          </Field>
          {isEditor && (
            <div>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" checked={!!form.story_theme}
                  onChange={(e) => set("story_theme", storySelectionValue(true, e.target.checked, initial?.story_theme || form.story_theme) ?? "")} />
                Incluir en Historias
              </label>
              <p className="mt-1 text-[11px] text-muted-foreground">Selección editorial: la nota conserva su categoría y su URL.</p>
            </div>
          )}
          <Field label="Tipo de pieza">
            <select value={form.article_type} onChange={(e) => set("article_type", e.target.value)} className="w-full rounded-md border bg-background px-2 py-1.5 text-sm">
              {TYPES.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Tiempo de lectura (min)">
            <input type="number" min={0} max={120} value={form.reading_time} onChange={(e) => set("reading_time", e.target.value)} className="w-full rounded-md border bg-background px-2 py-1.5 text-sm" />
          </Field>
          <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={!!form.is_live} onChange={(e) => set("is_live", e.target.checked)} /> Cobertura en vivo</label>
          {isEditor && (
            <label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={!!form.featured} onChange={(e) => set("featured", e.target.checked)} /> Destacar en portada</label>
          )}
        </div>

        <div className="space-y-2">
          <button
            onClick={() => handleSave()}
            disabled={saving}
            className="flex w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground disabled:opacity-60"
          >
            <Save className="h-4 w-4" /> {saving ? "Guardando…" : "Guardar"}
          </button>
          <label className="flex items-center gap-2 text-xs">
            <input type="checkbox" checked={toIg} onChange={(e) => setToIg(e.target.checked)} />
            Publicar también en Instagram (post + historia)
          </label>
          {isEditor && form.status !== "published" && (
            <button onClick={() => handleSave("published")} disabled={saving} className="w-full rounded-md bg-emerald-600 px-4 py-2 text-sm font-bold text-white disabled:opacity-60">
              Publicar ahora
            </button>
          )}
        </div>
      </aside>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <div className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground mb-1">{label}</div>
      {children}
    </div>
  );
}