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
