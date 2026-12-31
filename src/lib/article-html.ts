import sanitizeHtml from "sanitize-html";

export function sanitizeArticleHtml(html: string) {
  return sanitizeHtml(html, {
    allowedTags: [
      ...sanitizeHtml.defaults.allowedTags,
      "img",
      "s",
      "u",
      "mark",
      "video",
      "source",
      "track",
      "del",
      "ins",
    ],
    allowedAttributes: {
      a: ["href", "title"],
      img: ["src", "alt", "title", "width", "height"],
      td: ["colspan", "rowspan"],
      th: ["scope", "colspan", "rowspan"],
      ol: ["start"],
      video: ["src", "controls", "poster", "preload", "playsinline"],
      source: ["src", "type"],
      track: ["src", "kind", "label", "srclang", "default"],
    },
    transformTags: {
      // Sin miniatura propia, el navegador muestra el primer fotograma (#t) en vez de un recuadro negro.
      video: (tagName, attribs) => {
        const attrs: Record<string, string> = { ...attribs, controls: "controls", playsinline: "playsinline" };
        if (attribs.poster) attrs.preload = "none";
        else {
          attrs.preload = "metadata";
          if (attribs.src && !/#t=/.test(attribs.src)) attrs.src = `${attribs.src}#t=0.1`;
        }
        return { tagName, attribs: attrs };
      },
    },
    allowedSchemes: ["https", "http"],
    allowedSchemesByTag: {
      a: ["https", "http", "mailto"],
      video: ["https"],
      source: ["https"],
      track: ["https"],
    },
    allowProtocolRelative: false,
    nonTextTags: [
      "script",
      "style",
      "textarea",
      "option",
      "noscript",
      "svg",
      "math",
      "iframe",
      "object",
    ],
  });
}

/** ¿El cuerpo viene del editor visual (HTML) y no de una nota en texto plano? */
export function isArticleHtml(content: string) {
  return /<(p|h[1-6]|ul|ol|li|blockquote|strong|em|img|a|br|table|figure|video)\b[^>]*>/i.test(
    content,
  );
}

/** Texto por párrafos (separados por línea en blanco) para la revisión editorial. */
export function articleHtmlToText(html: string) {
  return html
    .replace(/<\/(p|h[1-6]|li|blockquote|div|figure)>/gi, "\n\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
