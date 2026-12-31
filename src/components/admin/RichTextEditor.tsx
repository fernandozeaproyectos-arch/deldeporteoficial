import { useEffect, useRef, useState } from "react";
import { useEditor, EditorContent, type Editor } from "@tiptap/react";
import { Video } from "@/components/admin/editor-video";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import Placeholder from "@tiptap/extension-placeholder";
import {
  Bold,
  Italic,
  Heading2,
  Heading3,
  List,
  ListOrdered,
  Quote,
  Link as LinkIcon,
  Image as ImageIcon,
  Undo2,
  Redo2,
  Minus,
  Code,
  ImagePlus,
  Film,
} from "lucide-react";
import { articleVideoUploadGrant } from "@/lib/article-media.functions";
import { mediaKind, uploadArticleImage, uploadArticleVideo } from "@/lib/article-media";
import { videoFrameFile } from "@/lib/video-poster";
import { VideoFramePicker } from "@/components/admin/VideoFramePicker";

type Upload = { id: string; name: string; progress: number };

type Props = {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
};

export function RichTextEditor({ value, onChange, placeholder }: Props) {
  const [videoSelected, setVideoSelected] = useState(false);
  const [pickFrom, setPickFrom] = useState<string | null>(null);
  const editor = useEditor({
    immediatelyRender: false,
    onSelectionUpdate: ({ editor }) => setVideoSelected(editor.isActive("video")),
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] } }),
      Link.configure({ openOnClick: false, autolink: true }),
      Image.configure({ inline: false }),
      Video,
      Placeholder.configure({ placeholder: placeholder ?? "Escribe la noticia…" }),
    ],
    content: value || "",
    editorProps: {
      // Arrastrar o pegar imágenes y vídeos: se suben y se insertan donde se sueltan.
      handleDrop: (view, event, _slice, moved) => {
        const files = Array.from(event.dataTransfer?.files ?? []);
        if (moved || !files.length) return false;
        event.preventDefault();
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        void uploadRef.current(files, pos);
        return true;
      },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []);
        if (!files.length) return false;
        event.preventDefault();
        void uploadRef.current(files);
        return true;
      },
      attributes: {
        class:
          "prose prose-sm max-w-none min-h-[420px] px-4 py-3 focus:outline-none dark:prose-invert",
      },
    },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  const grantFn = useServerFn(articleVideoUploadGrant);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [dragging, setDragging] = useState(false);
  const imageInput = useRef<HTMLInputElement>(null);
  const videoInput = useRef<HTMLInputElement>(null);
  const posterInput = useRef<HTMLInputElement>(null);

  async function uploadFiles(files: File[], at?: number) {
    if (!editor) return;
    for (const file of files) {
      const kind = mediaKind(file);
      if (!kind) {
        toast.error(
          `${file.name}: solo imágenes (JPG, PNG, WEBP, AVIF, GIF) o vídeos (MP4, MOV, WEBM).`,
        );
        continue;
      }
      const id = crypto.randomUUID();
      const bump = (progress: number) =>
        setUploads((u) => u.map((x) => (x.id === id ? { ...x, progress } : x)));
      setUploads((u) => [...u, { id, name: file.name, progress: 0 }]);
      try {
        // Vídeo: además se saca un fotograma como miniatura (si falla, el vídeo se inserta igual).
        const poster =
          kind === "video"
            ? videoFrameFile(file).then((f) => (f ? uploadArticleImage(f) : null)).catch(() => null)
            : Promise.resolve(null);
        const src =
          kind === "image"
            ? await uploadArticleImage(file)
            : await uploadArticleVideo(file, (data) => grantFn({ data }), bump);
        insertMedia(editor, kind, src, at, (await poster) ?? undefined);
        if (at != null) at = undefined;
        toast.success(kind === "image" ? "Imagen insertada" : "Vídeo insertado");
      } catch (e) {
        toast.error(`${file.name}: ${e instanceof Error ? e.message : "no se pudo subir"}`);
      } finally {
        setUploads((u) => u.filter((x) => x.id !== id));
      }
    }
  }
  const uploadRef = useRef(uploadFiles);
  uploadRef.current = uploadFiles;

  // Sincroniza cuando el contenido llega desde el servidor (edición)
  useEffect(() => {
    if (!editor) return;
    const current = editor.getHTML();
    if (value && value !== current) editor.commands.setContent(value, { emitUpdate: false });
  }, [editor, value]);

  if (!editor) {
    return <div className="min-h-[420px] rounded-md border bg-background" />;
  }

  const btn = (active: boolean) =>
    `rounded p-1.5 transition hover:bg-muted ${active ? "bg-muted text-primary" : "text-muted-foreground"}`;

  return (
    <div className="rounded-md border bg-background">
      <div className="flex flex-wrap items-center gap-1 border-b px-2 py-1.5">
        <button
          type="button"
          title="Negrita"
          className={btn(editor.isActive("bold"))}
          onClick={() => editor.chain().focus().toggleBold().run()}
        >
          <Bold className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Cursiva"
          className={btn(editor.isActive("italic"))}
          onClick={() => editor.chain().focus().toggleItalic().run()}
        >
          <Italic className="h-4 w-4" />
        </button>
        <span className="mx-1 h-5 w-px bg-border" />
        <button
          type="button"
          title="Subtítulo"
          className={btn(editor.isActive("heading", { level: 2 }))}
          onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
        >
          <Heading2 className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Subtítulo menor"
          className={btn(editor.isActive("heading", { level: 3 }))}
          onClick={() => editor.chain().focus().toggleHeading({ level: 3 }).run()}
        >
          <Heading3 className="h-4 w-4" />
        </button>
        <span className="mx-1 h-5 w-px bg-border" />
        <button
          type="button"
          title="Lista"
          className={btn(editor.isActive("bulletList"))}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
        >
          <List className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Lista numerada"
          className={btn(editor.isActive("orderedList"))}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
        >
          <ListOrdered className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Cita"
          className={btn(editor.isActive("blockquote"))}
          onClick={() => editor.chain().focus().toggleBlockquote().run()}
        >
          <Quote className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Separador"
          className={btn(false)}
          onClick={() => editor.chain().focus().setHorizontalRule().run()}
        >
          <Minus className="h-4 w-4" />
        </button>
        <span className="mx-1 h-5 w-px bg-border" />
        <button
          type="button"
          title="Enlace"
          className={btn(editor.isActive("link"))}
          onClick={() => {
            const previous = editor.getAttributes("link")["href"] as string | undefined;
            const url = window.prompt("URL del enlace", previous ?? "https://");
            if (url === null) return;
            if (url === "") {
              editor.chain().focus().unsetLink().run();
              return;
            }
            editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
          }}
        >
          <LinkIcon className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Insertar imagen por URL"
          className={btn(false)}
          onClick={() => {
            const url = window.prompt("URL de la imagen", "https://");
            if (url) editor.chain().focus().setImage({ src: url }).run();
          }}
        >
          <ImageIcon className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Subir imagen (también puedes arrastrarla al texto)"
          className={btn(false)}
          onClick={() => imageInput.current?.click()}
        >
          <ImagePlus className="h-4 w-4" />
        </button>
        <button
          type="button"
          title="Subir vídeo (también puedes arrastrarlo al texto)"
          className={btn(false)}
          onClick={() => videoInput.current?.click()}
        >
          <Film className="h-4 w-4" />
        </button>
        {!videoSelected && /<video\b/.test(value ?? "") && (
          <span className="ml-1 text-[11px] text-muted-foreground">Clic en un vídeo para elegir su miniatura</span>
        )}
        {videoSelected && (
          <>
            <button
              type="button"
              title="Elegir un momento del propio vídeo como miniatura"
              className="rounded border px-2 py-1 text-xs font-semibold text-primary hover:bg-muted"
              onClick={() => setPickFrom(String(editor.getAttributes("video").src ?? "") || null)}
            >
              Elegir fotograma
            </button>
            <button
              type="button"
              title="Subir una imagen como miniatura del vídeo seleccionado"
              className="rounded border px-2 py-1 text-xs font-semibold text-primary hover:bg-muted"
              onClick={() => posterInput.current?.click()}
            >
              Subir imagen de miniatura
            </button>
          </>
        )}
        {pickFrom && (
          <VideoFramePicker
            src={pickFrom}
            onClose={() => setPickFrom(null)}
            onPick={async (file) => {
              const poster = await uploadArticleImage(file);
              editor.chain().focus().updateAttributes("video", { poster }).run();
              toast.success("Miniatura actualizada");
            }}
          />
        )}
        <input
          ref={posterInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          hidden
          onChange={async (e) => {
            const f = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (!f) return;
            try {
              const poster = await uploadArticleImage(f);
              editor.chain().focus().updateAttributes("video", { poster }).run();
              toast.success("Miniatura actualizada");
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "No se pudo subir la miniatura");
            }
          }}
        />
        <input
          ref={imageInput}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/avif,image/gif"
          multiple
          hidden
          onChange={(e) => {
            const f = Array.from(e.currentTarget.files ?? []);
            e.currentTarget.value = "";
            void uploadFiles(f);
          }}
        />
        <input
          ref={videoInput}
          type="file"
          accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
          multiple
          hidden
          onChange={(e) => {
            const f = Array.from(e.currentTarget.files ?? []);
            e.currentTarget.value = "";
            void uploadFiles(f);
          }}
        />
        <button
          type="button"
          title="Código"
          className={btn(editor.isActive("codeBlock"))}
          onClick={() => editor.chain().focus().toggleCodeBlock().run()}
        >
          <Code className="h-4 w-4" />
        </button>
        <span className="ml-auto flex items-center gap-1">
          <button
            type="button"
            title="Deshacer"
            className={btn(false)}
            onClick={() => editor.chain().focus().undo().run()}
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            title="Rehacer"
            className={btn(false)}
            onClick={() => editor.chain().focus().redo().run()}
          >
            <Redo2 className="h-4 w-4" />
          </button>
        </span>
      </div>
      <div
        className={
          "relative [&_video]:my-4 [&_video]:w-full [&_video]:rounded [&_video]:pointer-events-none [&_video]:cursor-pointer [&_.ProseMirror-selectednode]:outline [&_.ProseMirror-selectednode]:outline-4 [&_.ProseMirror-selectednode]:outline-primary [&_img]:rounded " +
          (dragging ? "ring-2 ring-primary ring-inset" : "")
        }
        onDragEnter={(e) => {
          if (e.dataTransfer.types.includes("Files")) setDragging(true);
        }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) e.preventDefault();
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as globalThis.Node | null))
            setDragging(false);
        }}
        onDrop={() => setDragging(false)}
      >
        <EditorContent editor={editor} />
        {dragging && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-primary/5 text-sm font-semibold text-primary">
            Suelta aquí imágenes o vídeos
          </div>
        )}
      </div>
      {uploads.length > 0 && (
        <div className="space-y-1.5 border-t px-3 py-2">
          {uploads.map((u) => (
            <div key={u.id} className="text-xs">
              <div className="flex justify-between text-muted-foreground">
                <span className="truncate">Subiendo {u.name}</span>
                <span>{u.progress}%</span>
              </div>
              <div className="mt-1 h-1.5 rounded bg-secondary">
                <div
                  className="h-1.5 rounded bg-primary transition-all"
                  style={{ width: `${Math.max(3, u.progress)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="border-t px-3 py-1.5 text-[11px] text-muted-foreground">
        {editor.storage["characterCount"] ? null : null}
        {editor.getText().trim().split(/\s+/).filter(Boolean).length} palabras
      </div>
    </div>
  );
}

function insertMedia(editor: Editor, kind: "image" | "video", src: string, at?: number, poster?: string) {
  const node =
    kind === "image" ? { type: "image", attrs: { src } } : { type: "video", attrs: { src, poster: poster ?? null } };
  const chain = editor.chain().focus();
  (at != null ? chain.insertContentAt(at, node) : chain.insertContent(node)).run();
}
