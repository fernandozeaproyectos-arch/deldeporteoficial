import sanitizeHtml from "sanitize-html";

export function sanitizeArticleHtml(html: string) {
  return sanitizeHtml(html, {
    allowedTags: [...sanitizeHtml.defaults.allowedTags, "img", "s", "u", "mark", "video", "source", "track", "del", "ins"],
    allowedAttributes: {
      a: ["href", "title"], img: ["src", "alt", "title", "width", "height"],
      td: ["colspan", "rowspan"], th: ["scope", "colspan", "rowspan"],
      ol: ["start"], video: ["src", "controls", "poster", "preload", "playsinline"],
      source: ["src", "type"], track: ["src", "kind", "label", "srclang", "default"],
    },
    transformTags: {
      video: sanitizeHtml.simpleTransform("video", { controls: "controls", preload: "none", playsinline: "playsinline" }),
    },
    allowedSchemes: ["https", "http"],
    allowedSchemesByTag: { a: ["https", "http", "mailto"], video: ["https"], source: ["https"], track: ["https"] },
    allowProtocolRelative: false,
    nonTextTags: ["script", "style", "textarea", "option", "noscript", "svg", "math", "iframe", "object"],
  });
}
