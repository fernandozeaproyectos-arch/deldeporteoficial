import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useRef, useState } from "react";
import { Download, ExternalLink, Upload } from "lucide-react";
import { LANGS } from "@/lib/i18n/core";
import { toPublic } from "@/lib/i18n/paths";
import { sanitizeArticleHtml } from "@/lib/article-html";
import { compareTexts, indexable, MIN_INDEXABLE_WORDS, STORY_LANGS, storySlug, wordCount, type StoryLang } from "@/lib/translations";
import { importTranslations, publishTranslation, saveTranslation, translationsAdmin, type AdminStory, type AdminTranslation } from "@/lib/translations.functions";

export const Route = createFileRoute("/_authenticated/admin/traducciones")({ component: TranslationsAdmin });

const button = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md border px-3 text-sm font-semibold hover:bg-secondary disabled:opacity-50";
const main = "inline-flex min-h-10 items-center justify-center gap-1.5 rounded-md bg-primary px-4 text-sm font-semibold text-primary-foreground hover:brightness-110 disabled:opacity-50";
const field = "w-full rounded-md border bg-background px-3 py-2 text-sm";
const box = "rounded-lg border bg-background p-4";
const NAMES: Record<StoryLang, string> = { en: "Inglés", pt: "Portugués" };
const FILTERS = { todas: "Todas", pendientes: "Sin traducir", borradores: "Por aprobar", publicadas: "Publicadas", desactualizadas: "Desactualizadas" } as const;
type Filter = keyof typeof FILTERS;
const of = (s: AdminStory, code: StoryLang) => s.translations.find((t) => t.lang === code);
const MATCH: Record<Filter, (s: AdminStory) => boolean> = {
  todas: () => true,
  pendientes: (s) => STORY_LANGS.some((l) => !of(s, l)),
  borradores: (s) => s.translations.some((t) => t.status === "draft"),
  publicadas: (s) => s.translations.some((t) => t.status === "published"),
  desactualizadas: (s) => s.translations.some((t) => t.stale),
};
const stateOf = (t?: AdminTranslation) => !t ? "Sin traducir" : t.stale ? "Desactualizada" : t.status === "published" ? "Publicada" : "Por aprobar";
const tone = (t?: AdminTranslation) => !t ? "text-muted-foreground" : t.stale ? "border-red-600 bg-red-50 text-red-800 hover:bg-red-100" : t.status === "published" ? "border-primary text-primary-text" : "border-gold";

function TranslationsAdmin() {
  const client = useQueryClient(), file = useRef<HTMLInputElement>(null);
  const [filter, setFilter] = useState<Filter>("todas");
  const [open, setOpen] = useState<{ id: string; lang: StoryLang } | null>(null);
  const [message, setMessage] = useState<{ text: string; bad: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
  const { data, isPending, isError, refetch } = useQuery({ queryKey: ["translations-admin"], queryFn: () => translationsAdmin() });
  const act = async (work: () => Promise<string>) => {
    setBusy(true); setMessage(null);
    try { const text = await work(); await client.invalidateQueries({ queryKey: ["translations-admin"] }); setMessage({ text, bad: false }); return true; }
    catch (error) { setMessage({ text: (error as Error).message || "No se pudo completar la acción", bad: true }); return false; }
    finally { setBusy(false); }
  };
  if (isPending) return <p className="p-6 text-sm text-muted-foreground">Cargando…</p>;
  if (isError) return <div className="p-6"><p>No se pudieron cargar las traducciones.</p><button className={button + " mt-3"} onClick={() => refetch()}>Reintentar</button></div>;
  const heading = <header><h1 className="text-2xl font-bold">Traducciones</h1><p className="mt-1 max-w-3xl text-sm text-muted-foreground">Noticias propias en inglés y portugués de Brasil. Los lotes se publican solos; si las cifras, los enlaces o el formato no coinciden con el original, esperan tu aprobación. Puedes corregir o retirar cualquiera. Las notas que parten de medios externos no aparecen aquí.</p></header>;
  if (!data.installed) return <div className="space-y-4 p-4 sm:p-6">{heading}<p role="status" className={box}>Falta instalar la tabla de traducciones en la base de datos. El sitio público sigue funcionando con las noticias en español.</p></div>;

  const stories = data.stories.filter(MATCH[filter]);
  const story = open && data.stories.find((s) => s.id === open.id);
  const download = () => {
    const rows = data.stories.flatMap((s) => STORY_LANGS.filter((l) => !of(s, l) || of(s, l)!.stale && of(s, l)!.status === "draft").map((l) => ({ id: s.id, lang: l, hash: s.hash, title: s.title, excerpt: s.excerpt, content: s.content, image_caption: s.image_caption })));
    const url = URL.createObjectURL(new Blob([JSON.stringify(rows, null, 2)], { type: "application/json" }));
    Object.assign(document.createElement("a"), { href: url, download: "traducciones-pendientes.json" }).click();
    URL.revokeObjectURL(url);
  };
  const upload = (f: File) => act(async () => {
    let rows: unknown;
    try { rows = JSON.parse(await f.text()); } catch { throw new Error("El archivo no es un lote válido"); }
    if (!Array.isArray(rows) || !rows.length || rows.length > 100) throw new Error("El lote debe tener entre 1 y 100 traducciones");
    const { saved, published, errors } = await importTranslations({ data: rows as never });
    if (!saved) throw new Error("No se importó nada. " + errors.join(" · "));
    return `${published} traducciones publicadas.` + (saved > published ? ` ${saved - published} quedaron por aprobar.` : "") + (errors.length ? ` No se importaron ${errors.length}: ${errors.join(" · ")}` : "");
  });
  return (
    <div className="space-y-4 p-4 sm:p-6">
      {heading}
      {message && <p role={message.bad ? "alert" : "status"} className={`${box} text-sm ${message.bad ? "border-red-600 bg-red-50 text-red-800" : "border-primary"}`}>{message.text}</p>}
      {story && open ? (
        <Editor key={open.id + open.lang + (of(story, open.lang)?.updated_at ?? "")} story={story} code={open.lang} busy={busy} act={act} onClose={() => { setOpen(null); setMessage(null); }} onLang={(lang) => setOpen({ id: story.id, lang })} />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {(Object.keys(FILTERS) as Filter[]).map((f) => (
              <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={`${button} ${filter === f ? "border-primary bg-primary text-primary-foreground hover:bg-primary" : ""}`}>{FILTERS[f]} ({data.stories.filter(MATCH[f]).length})</button>
            ))}
          </div>
          <div className={`${box} flex flex-wrap items-center gap-2`}>
            <p className="min-w-56 flex-1 text-sm text-muted-foreground">Trabajo por lotes: descarga lo pendiente, tradúcelo y súbelo. Lo que retires no vuelve a publicarse solo.</p>
            <button type="button" className={button} onClick={download}><Download className="size-4" aria-hidden="true" />Descargar pendientes</button>
            <button type="button" className={button} disabled={busy} onClick={() => file.current?.click()}><Upload className="size-4" aria-hidden="true" />Subir lote</button>
            <input ref={file} type="file" accept="application/json,.json" aria-label="Archivo del lote" className="sr-only" tabIndex={-1} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
          </div>
          {stories.length === 0 && <p className={box}>No hay noticias en este filtro.</p>}
          <ul className="grid gap-2">
            {stories.map((s) => (
              <li key={s.id} className={`${box} flex flex-wrap items-center gap-3`}>
                <div className="min-w-56 flex-1"><p className="break-words font-semibold">{s.title}</p><p className="mt-1 text-xs text-muted-foreground">{s.author} · {new Date(s.published_at).toLocaleDateString("es-MX", { dateStyle: "medium" })} · {wordCount(s.content)} palabras</p></div>
                {STORY_LANGS.map((l) => (
                  <button key={l} type="button" className={`${button} flex-col !gap-0 py-1.5 ${tone(of(s, l))}`} onClick={() => { setMessage(null); setOpen({ id: s.id, lang: l }); }}>
                    <span>{NAMES[l]}</span><span className="text-xs font-normal">{stateOf(of(s, l))}</span>
                  </button>
                ))}
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Editor({ story, code, busy, act, onClose, onLang }: { story: AdminStory; code: StoryLang; busy: boolean; act: (work: () => Promise<string>) => Promise<boolean>; onClose: () => void; onLang: (l: StoryLang) => void }) {
  const saved = of(story, code);
  const start = { title: saved?.title ?? "", excerpt: saved?.excerpt ?? "", content: saved?.content ?? "", slug: saved?.slug ?? "", seo_title: saved?.seo_title ?? "", seo_description: saved?.seo_description ?? "", image_caption: saved?.image_caption ?? "" };
  const [text, setText] = useState(start);
  const [preview, setPreview] = useState(false);
  const changed = JSON.stringify(text) !== JSON.stringify(start);
  const notes = useMemo(() => (text.content ? compareTexts(story, text) : []), [story, text]);
  const input = (name: keyof typeof text, label: string, rows = 1, original?: string | null) => (
    <div className="grid gap-3 border-t pt-4 md:grid-cols-2">
      <div><p className="mb-1 text-xs font-bold text-muted-foreground">{label} en español</p><div lang="es" className="max-h-96 overflow-y-auto whitespace-pre-wrap break-words rounded-md bg-secondary px-3 py-2 text-sm">{original || "—"}</div></div>
      <label className="block text-xs font-bold text-muted-foreground"><span className="mb-1 block">{label} en {NAMES[code].toLowerCase()}</span>
        <textarea lang={LANGS[code].tag} rows={rows} value={text[name]} onChange={(e) => setText({ ...text, [name]: e.target.value })} className={field + " font-normal text-foreground"} />
      </label>
    </div>
  );
  const save = () => act(async () => { await saveTranslation({ data: { id: story.id, lang: code, ...text } }); return `Traducción al ${NAMES[code].toLowerCase()} guardada.`; });
  const publish = (on: boolean) => act(async () => { await publishTranslation({ data: { id: story.id, lang: code, publish: on } }); return on ? "Traducción publicada." : "Traducción retirada: la página vuelve a mostrar la nota en español."; });
  const leave = (go: () => void) => { if (!changed || window.confirm("Hay cambios sin guardar. ¿Salir sin guardarlos?")) go(); };
  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={button} onClick={() => leave(onClose)}>← Volver a la lista</button>
        {STORY_LANGS.map((l) => <button key={l} type="button" aria-pressed={l === code} className={`${button} ${l === code ? "border-primary text-primary-text" : ""}`} onClick={() => l !== code && leave(() => onLang(l))}>{NAMES[l]}: {stateOf(of(story, l))}</button>)}
        {saved?.status === "published" && <a className={button} target="_blank" rel="noreferrer" href={toPublic("/noticia/" + saved.slug, code)}>Ver publicada<ExternalLink className="size-4" aria-hidden="true" /></a>}
      </div>
      <div className={box + " space-y-4"}>
        {saved?.stale && <p role="alert" className="rounded-md border border-red-600 bg-red-50 p-3 text-sm text-red-800">El original en español cambió después de esta traducción. Revísala y guárdala para confirmar que sigue siendo correcta.</p>}
        {notes.length > 0 && <div role="status" className="rounded-md border border-gold p-3 text-sm"><p className="font-bold">Revisa antes de publicar</p><ul className="mt-1 list-disc pl-5">{notes.map((n) => <li key={n}>{n}</li>)}</ul></div>}
        {input("title", "Titular", 2, story.title)}
        {input("excerpt", "Resumen", 4, story.excerpt)}
        {input("content", "Texto", 14, story.content)}
        {story.image_caption && input("image_caption", "Pie de foto", 2, story.image_caption)}
        <details className="border-t pt-4"><summary className="cursor-pointer text-sm font-semibold">Dirección y buscadores</summary>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {([["slug", "Dirección (vacía: se crea del titular)"], ["seo_title", "Título para buscadores (opcional)"], ["seo_description", "Descripción para buscadores (opcional)"]] as const).map(([name, label]) => <label key={name} className="text-xs font-bold text-muted-foreground"><span className="mb-1 block">{label}</span><input value={text[name]} placeholder={name === "slug" ? storySlug(text.title) : ""} onChange={(e) => setText({ ...text, [name]: e.target.value })} className={field + " font-normal text-foreground"} /></label>)}
          </div>
        </details>
        <p className="text-sm text-muted-foreground">{wordCount(text.content)} palabras. {indexable(text.content) ? "Al publicarse, se ofrecerá a los buscadores." : `Con menos de ${MIN_INDEXABLE_WORDS} palabras se podrá leer, pero no se ofrecerá a los buscadores.`}</p>
        {preview && <div lang={LANGS[code].tag} className="rounded-md border p-4"><h2 className="font-display text-3xl">{text.title}</h2><p className="mt-2 whitespace-pre-wrap text-muted-foreground">{text.excerpt}</p><div className="mt-3 space-y-3 whitespace-pre-wrap break-words" dangerouslySetInnerHTML={{ __html: sanitizeArticleHtml(text.content) }} /></div>}
        <div className="flex flex-wrap gap-2 border-t pt-4">
          <button type="button" className={button} disabled={!text.content} onClick={() => setPreview(!preview)}>{preview ? "Ocultar vista previa" : "Vista previa"}</button>
          <button type="button" className={saved && !changed && !saved.stale ? button : main} disabled={busy || text.title.trim().length < 5 || text.content.trim().length < 10} onClick={save}>{saved?.stale && !changed ? "Confirmar que sigue vigente" : "Guardar"}</button>
          {saved && (saved.status === "published"
            ? <button type="button" className={button} disabled={busy} onClick={() => publish(false)}>Retirar</button>
            : <button type="button" className={main} disabled={busy || changed || saved.stale} title={changed ? "Guarda los cambios primero" : undefined} onClick={() => publish(true)}>Aprobar y publicar</button>)}
        </div>
      </div>
    </section>
  );
}
