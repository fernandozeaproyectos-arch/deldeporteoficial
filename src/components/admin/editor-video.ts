import { Node, mergeAttributes } from "@tiptap/core";

/** Vídeo como bloque del cuerpo: <video src controls>, igual que lo muestra la web. */
export const Video = Node.create({
  name: "video",
  group: "block",
  atom: true,
  draggable: true,
  addAttributes() {
    return {
      src: {
        default: null,
        parseHTML: (el) =>
          el.getAttribute("src") ?? el.querySelector("source")?.getAttribute("src") ?? null,
      },
      poster: { default: null },
    };
  },
  parseHTML() {
    return [{ tag: "video" }];
  },
  // En el editor, el vídeo va dentro de un recuadro: un clic lo selecciona (para cambiar la
  // miniatura o moverlo) en lugar de reproducirlo. La web publicada usa renderHTML.
  addNodeView() {
    return ({ node }) => {
      const dom = document.createElement("div");
      dom.className = "dd-video-block";
      dom.style.cursor = "pointer";
      const video = document.createElement("video");
      video.style.pointerEvents = "none";
      video.style.width = "100%";
      video.preload = "metadata";
      video.muted = true;
      const paint = (n: typeof node) => {
        const src = n.attrs.src as string | null;
        if (src && video.getAttribute("data-src") !== src) {
          video.setAttribute("data-src", src);
          video.src = /#t=/.test(src) ? src : `${src}#t=0.1`;
        }
        if (n.attrs.poster) video.poster = n.attrs.poster as string;
        else video.removeAttribute("poster");
      };
      paint(node);
      dom.appendChild(video);
      return {
        dom,
        update: (updated) => {
          if (updated.type.name !== "video") return false;
          paint(updated);
          return true;
        },
        ignoreMutation: () => true,
      };
    };
  },
  renderHTML({ HTMLAttributes }) {
    return [
      "video",
      mergeAttributes(HTMLAttributes, {
        controls: "controls",
        preload: "metadata",
        playsinline: "playsinline",
      }),
    ];
  },
});
