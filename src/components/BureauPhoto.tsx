import { useRef, useState } from "react";

async function prepare(file: File, portrait: boolean) {
  if (file.size > 25 * 1024 * 1024)
    throw Error("Esta imagen supera los 25 MB. Elige una más pequeña.");
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type))
    throw Error("Elige una fotografía JPG, PNG o WebP.");
  const src = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement("canvas");
    const scale = Math.min(
      1,
      (portrait ? 1000 : 1920) / image.naturalWidth,
      (portrait ? 1250 : 1100) / image.naturalHeight,
    );
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    const result = canvas.toDataURL("image/jpeg", 0.89);
    if (!result.startsWith("data:image/jpeg;base64,")) throw Error();
    return result;
  } catch {
    throw Error("No se pudo leer la foto. Prueba con un archivo JPG, PNG o WebP.");
  } finally {
    URL.revokeObjectURL(src);
  }
}

export function BureauPhoto({
  name,
  title,
  initial = "",
}: {
  name: "portrait" | "cover_url";
  title: string;
  initial?: string;
}) {
  const portrait = name === "portrait";
  const [url, setUrl] = useState(initial),
    [preview, setPreview] = useState(""),
    [pending, setPending] = useState(false),
    [error, fail] = useState(""),
    [broken, mark] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const src = preview || url;
  const managed = url.startsWith("/api/public/bureau-photo/") || url.startsWith("data:");
  return (
    <fieldset className="min-w-0 border-b pb-3">
      <legend className="font-semibold text-sm">{title}</legend>
      <input type="hidden" name={name} value={preview ? "" : url} />
      {preview && (
        <input
          type="hidden"
          name={portrait ? "portraitFile" : "coverFile"}
          value={preview.split(",")[1]}
        />
      )}
      {src &&
        src !== broken &&
        !/^https:\/\/(www\.)?(tiktok|instagram|youtube)\.com\//i.test(src) && (
          <img
            src={src}
            alt={"Vista previa · " + title}
            className={
              portrait
                ? "my-2 size-28 rounded-full object-cover object-[50%_28%]"
                : "my-2 aspect-[4/1] w-full object-cover rounded"
            }
            referrerPolicy="no-referrer"
            onError={() => mark(src)}
          />
        )}
      <input
        hidden
        style={{ display: "none" }}
        ref={input}
        type="file"
        aria-label={title}
        accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
        onChange={async (e) => {
          const el = e.currentTarget,
            file = el.files?.[0];
          if (!file) return;
          el.value = "";
          const form = el.form!;
          const save = form.querySelector<HTMLButtonElement>("button[data-save]")!;
          el.dataset.loading = "true";
          setPending(true);
          fail("");
          save.disabled = true;
          try {
            setPreview(await prepare(file, portrait));
            mark("");
          } catch (e) {
            fail((e as Error).message);
          } finally {
            setPending(false);
            delete el.dataset.loading;
            if (!form.querySelector("[data-loading=true]")) save.disabled = false;
          }
        }}
      />
      <button type="button" disabled={pending} onClick={() => input.current?.click()}>
        {pending ? "Preparando…" : preview ? "Cambiar foto" : "Adjuntar foto"}
      </button>
      {(preview || url) && (
        <button
          style={{ background: "transparent", color: "inherit" }}
          disabled={pending}
          type="button"
          onClick={() => {
            if (preview) setPreview("");
            else setUrl("");
            fail("");
          }}
        >
          {preview ? "Deshacer" : "Quitar"}
        </button>
      )}
      <p className="text-xs text-muted-foreground" role="status">
        {preview
          ? "Foto lista. Guarda los cambios para aplicarla."
          : portrait
            ? "Elige una foto con el rostro centrado."
            : "Elige una imagen panorámica."}
      </p>
      {error && <p role="alert">{error}</p>}
      {!preview && !managed && (
        <details style={{ border: 0, padding: 0, margin: "10px 0 0" }}>
          <summary style={{ fontSize: 12 }}>Usar un enlace</summary>
          <input
            type="url"
            aria-label={"Enlace de " + title}
            value={url}
            placeholder="https://…"
            onChange={(e) => setUrl(e.target.value)}
          />
        </details>
      )}
    </fieldset>
  );
}
