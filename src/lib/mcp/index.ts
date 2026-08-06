import { auth, defineMcp } from "@lovable.dev/mcp-js";
import brandGuidelines from "./tools/brand-guidelines";
import listRecentArticles from "./tools/list-recent-articles";
import publishArticle from "./tools/publish-article";
import updateArticle from "./tools/update-article";
import publishToInstagram from "./tools/publish-to-instagram";

const projectRef = import.meta.env['VITE_SUPABASE_PROJECT_ID'] ?? "project-ref-unset";

export default defineMcp({
  name: "del-deporte",
  title: "Del Deporte",
  version: "0.1.0",
  instructions:
    "Herramientas editoriales de DelDeporte.com. Empieza siempre por `get_brand_guidelines` para conocer el tono, las reglas de portada y el formato de caption. Usa `list_recent_articles` con pending_instagram=true para elegir la nota más relevante (prioriza resultados, fichajes confirmados y notas con cifras sobre opinión). No publiques rumores ni datos sin confirmar por más de una fuente. Publica notas con `publish_article`, corrígelas con `update_article` y publica en redes con `publish_to_instagram`.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [brandGuidelines, listRecentArticles, publishArticle, updateArticle, publishToInstagram],
});
