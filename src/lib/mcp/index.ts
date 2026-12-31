import { auth, defineMcp } from "@lovable.dev/mcp-js";
import brandGuidelines from "./tools/brand-guidelines";
import listRecentArticles from "./tools/list-recent-articles";
import publishArticle from "./tools/publish-article";
import updateArticle from "./tools/update-article";
import publishToInstagram from "./tools/publish-to-instagram";
import listEditorialAuthors from "./tools/list-editorial-authors";
import createEditorialDraft from "./tools/create-editorial-draft";
import uploadEditorialImage from "./tools/upload-editorial-image";
import editEditorialArticle from "./tools/edit-editorial-article";

const projectRef = import.meta.env['VITE_SUPABASE_PROJECT_ID'] ?? "project-ref-unset";

export default defineMcp({
  name: "del-deporte",
  title: "Del Deporte",
  version: "0.2.0",
  instructions:
    "Herramientas editoriales de DelDeporte.com. Empieza siempre por `get_brand_guidelines` para conocer el tono, las reglas de portada y el formato de caption. Usa `list_recent_articles` con pending_instagram=true para elegir la nota más relevante (prioriza resultados, fichajes confirmados y notas con cifras sobre opinión). No publiques rumores ni datos sin confirmar por más de una fuente. Para reportajes de Codex, consulta `list_editorial_authors`, pregunta al usuario qué firma eligió y crea con `create_editorial_draft`. Sube fotografías autorizadas con `upload_editorial_image`, edita con `edit_editorial_article` y solicita publicación únicamente por instrucción explícita; las notas sin verificación quedan en revisión. Conserva `publish_article` y `update_article` para el flujo existente. Publica en redes con `publish_to_instagram` sólo por instrucción explícita.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [brandGuidelines, listRecentArticles, publishArticle, updateArticle, publishToInstagram, listEditorialAuthors, createEditorialDraft, uploadEditorialImage, editEditorialArticle],
});
