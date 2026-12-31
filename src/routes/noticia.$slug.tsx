import { publicAuthor } from "@/lib/editorial-access";
import { PromesaBadge } from "@/components/PromesaBadge";
import { lp } from "@/lib/i18n/paths";
import { pageUrl, storyIndexable, storyLinks, storyUrl } from "@/lib/i18n/seo";
import { LANGS, lang, locale, tr } from "@/lib/i18n/core";
import { relevantStories } from "@/lib/archive-links";
import { PortraitImage } from "@/components/PortraitImage";
import { ShareButton } from "@/components/share/ShareButton";
import { storyCard } from "@/lib/share-cards";
import { RadarPreview } from "@/components/radar/RadarPreview";
import { TalentBanner } from "@/components/TalentBanner";
import { CoverBoundary } from "@/components/CoverBoundary";
import { hasReadyCover } from "@/lib/cover-delivery";
import { articleMedia } from "@/lib/article-video";
import { stevenByline } from "@/lib/editorial-access";
import { sanitizeArticleHtml } from "@/lib/article-html";
import { createFileRoute, notFound, redirect, Link } from "@tanstack/react-router";
import { useSuspenseQuery, queryOptions } from "@tanstack/react-query";
import { articleRedirect, getArticleBySlug, listArticles } from "@/lib/articles.functions";
import { trackView } from "@/lib/stats.functions";
import { useEffect } from "react";
import { CATEGORY_MAP, type CategorySlug } from "@/lib/categories";
import { publicSection, publicSectionMeta } from "@/lib/public-sections";
import { isStoryTheme } from "@/lib/stories";
import { isDisplayable } from "@/lib/display-quality";
import { SiteHeader } from "@/components/SiteHeader";
import { SiteFooter } from "@/components/SiteFooter";
import { ArticleCard } from "@/components/ArticleCard";
import { SmartCover } from "@/components/SmartCover";
import { showsBreaking } from "@/lib/news-priority";
import { ArticleTypeBadge } from "@/components/ArticleTypeBadge";
import { GalleryLightbox } from "@/components/GalleryLightbox";
import {sportsEntities} from "@/lib/sports-entities";
import {publicImage} from "@/lib/editorial-seo";
import { HOME_SOCIAL_IMAGE, HOME_SOCIAL_IMAGE_ALT } from "@/lib/social-preview";
import {articleVideo as parseVideo} from "@/lib/article-video";
import { VideoEmbed } from "@/components/VideoEmbed";
import { PodcastPlayer } from "@/components/PodcastPlayer";
import { LiveTimeline } from "@/components/LiveTimeline";
import { StoryPeople, storyPlayersQuery } from "@/components/profiles/StoryPlayers";
import { StoryFacts, storyFactsQuery } from "@/components/StoryFacts";
import { NflFacts, nflFactsQuery } from "@/components/NflFacts";
import { NewsAnalytics } from "@/components/analytics/AnalyticsLink";
import { footballLabel } from "@/lib/football-region";
import { AdSlot } from "@/components/AdSlot";
import isotipo from "@/assets/deldeporte-isotipo-oficial.jpeg.asset.json";

const recoveredArticle = {
  slug: "maestros-joyeros-cuando-una-joya-cuenta-una-historia",
  title: "Maestros Joyeros: cuando una joya cuenta una historia",
  excerpt: "En Maestros Joyeros, el proceso parte de conocer los gustos y la intención detrás de cada proyecto.",
};

const SITE_TIME_ZONE = "America/Mexico_City";

function formatArticleDate(iso: string) {
  const parts = new Intl.DateTimeFormat(locale(), {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: SITE_TIME_ZONE,
  }).formatToParts(new Date(iso));

  const values = parts.reduce<Record<string, string>>((acc, part) => {
    if (part.type !== "literal") acc[part.type] = part.value;
    return acc;
  }, {});

  return tr("{0} de {1} de {2} · {3}:{4}", [values.day, values.month, values.year, values.hour, values.minute]);
}

// El editor visual guarda HTML; las notas automáticas guardan texto plano.
function isHtmlContent(content: string): boolean {
  return /<(p|h[1-6]|ul|ol|li|blockquote|strong|em|img|a|br|table|figure|video)\b[^>]*>/i.test(content);
}

function htmlToText(html: string): string {
  return html
    .replace(/<\/(p|h[1-6]|li|blockquote|div)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// "Claves": frases con datos verificables (cifras) tomadas del propio texto.
// Presentación pura: no inventa nada, sólo resalta lo ya publicado.
function extractClaves(content: string): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  const plain = isHtmlContent(content) ? htmlToText(content) : content;
  // Las claves no pueden repetir los dos primeros párrafos del cuerpo.
  const paragraphs = plain.split(/\n{2,}/).filter((p) => p.trim().length > 0);
  const opening = paragraphs.slice(0, 2).join(" ").toLowerCase();
  const rest = paragraphs.slice(2).join(" ");
  for (const sentence of rest.replace(/\n+/g, " ").split(/(?<=[.!?])\s+/)) {
    const s = sentence.trim();
    if (s.length < 60 || s.length > 190) continue;
    if (!/\d/.test(s)) continue;
    // Máximo 25 palabras por clave.
    if (s.split(/\s+/).length > 25) continue;
    const key = s.slice(0, 40).toLowerCase();
    if (seen.has(key) || opening.includes(key)) continue;
    seen.add(key);
    out.push(s);
    if (out.length === 3) break;
  }
  return out;
}

// Etiqueta legible del medio consultado (dominio limpio, sin notas internas).
function formatSourceLabel(source?: string | null, url?: string | null): string | null {
  if (url) {
    try {
      return new URL(url).hostname.replace(/^www\./, "");
    } catch {
      /* url inválida: seguimos con el texto */
    }
  }
  const clean = (source ?? "").replace(/^fuente\s*[uú]nica\s*:\s*/i, "").trim();
  if (!clean || /^bing\.com$/i.test(clean)) return null;
  return clean;
}

const articleQuery = (slug: string) =>
  queryOptions({
    queryKey: ["article", slug],
    queryFn: () => { const code = lang(); return getArticleBySlug({ data: { slug, ...(code !== "es" && { lang: code }) } }); },
  });

export const Route = createFileRoute("/noticia/$slug")({
  loader: async ({ context, params }) => {
    const hasRecoveredExcerpt = params.slug === recoveredArticle.slug;
    const res = await context.queryClient.ensureQueryData(articleQuery(params.slug)).catch((error) => {
      if (!hasRecoveredExcerpt) throw error;
      return { article: null };
    });
    // Cada idioma tiene su propia dirección: la española lleva a la traducida cuando existe.
    const own = res.article?.versions?.slugs[lang()];
    if (own && own !== params.slug) throw redirect({ to: "/noticia/$slug", params: { slug: own }, statusCode: 301 });
    if (res.article) {
      // Datos propios y enlaces de la nota, ya en el HTML que lee Google. Nunca la retrasan más de 2,5 s.
      const a = res.article;
      const region = a.category === "futbol" && !(a as any).is_archive_recovery ? footballLabel(a) : null;
      if (a.category === "nfl") await context.queryClient.ensureQueryData(nflFactsQuery(a)).catch(() => null);
      if (region) {
        await Promise.allSettled([
          context.queryClient.ensureQueryData(storyFactsQuery(a, region)),
          Promise.race([context.queryClient.ensureQueryData(storyPlayersQuery(a)), new Promise((ok) => setTimeout(ok, 2500))]),
        ]);
      }
      return res;
    }
    if (hasRecoveredExcerpt) return { article: null };
    // Nota retirada con destino: 301 en lugar de 404.
    const to = await articleRedirect({ data: { slug: params.slug } }).catch(() => null);
    if (to) throw redirect({ href: to, statusCode: 301 });
    throw notFound();
  },
  head: ({ loaderData, params }) => {
    if (loaderData && !loaderData.article && params.slug === recoveredArticle.slug) {
      return {
        meta: [
          { title: `${recoveredArticle.title} — DelDeporte.com` },
          { name: "description", content: recoveredArticle.excerpt },
          { name: "robots", content: "noindex, follow" },
          { name: "googlebot-news", content: "noindex, follow" },
          { property: "og:title", content: recoveredArticle.title },
          { property: "og:description", content: recoveredArticle.excerpt },
        ],
      };
    }

    const a = loaderData?.article;
    // Sin artículo publicado: no indexable, sin canonical y sin NewsArticle.
    if (!a)
      return {
        meta: [
          { title: tr("Noticia no encontrada — DelDeporte.com") },
          { name: "robots", content: "noindex, follow" },
          { name: "googlebot", content: "noindex, follow" },
          // Anula el valor global de __root: Google News tampoco debe indexarla.
          { name: "googlebot-news", content: "noindex, follow" },
        ],
      };

    const url = `https://deldeporte.com/noticia/${params.slug}`;
    const readyCover = hasReadyCover(a) && !!publicImage(a.image_url);
    const dispatchCover = readyCover && a.image_url?.match(/^\/api\/public\/(dispatch|media)\//) ? "https://deldeporte.com"+a.image_url : undefined;
    const ogImage = readyCover ? (dispatchCover || `https://deldeporte.com/api/public/og/${a.slug}.jpg`) : HOME_SOCIAL_IMAGE;
    const ogImageAlt = readyCover ? a.title : HOME_SOCIAL_IMAGE_ALT;
    const t = a.article_type;
    const shown = a.versions?.shown ?? "es";
    const extraSchemas: any[] = [];
    if ((t === "live" || a.is_live) && Array.isArray(a.live_updates)) {
      extraSchemas.push({
        "@context": "https://schema.org",
        "@type": "LiveBlogPosting",
        headline: a.title,
        description: a.excerpt,
        coverageStartTime: a.published_at,
        url,
        liveBlogUpdate: (a.live_updates ?? []).map((u: any) => ({
          "@type": "BlogPosting",
          headline: u.title ?? u.body?.slice(0, 80),
          articleBody: u.body,
          datePublished: u.time,
        })),
      });
    }
    const file=a.video_url && /^\/api\/public\/media\/[a-f0-9-]{36}$/.test(a.video_url) && a.is_original ? publicImage(a.video_url):undefined;
    const embed=a.video_url?parseVideo(a.video_url)?.embedUrl:undefined;
    if ((file||embed) && publicImage(a.image_url) && a.excerpt) {
      extraSchemas.push({
        "@context": "https://schema.org",
        "@type": "VideoObject",
        name: a.title,
        description: a.excerpt,
        thumbnailUrl: [publicImage(a.image_url)],
        uploadDate: a.published_at,
        contentUrl:file,embedUrl:embed,url,
      });
    }
    if (t === "podcast" && a.podcast_audio_url) {
      extraSchemas.push({
        "@context": "https://schema.org",
        "@type": "PodcastEpisode",
        name: a.title,
        description: a.excerpt,
        datePublished: a.published_at,
        associatedMedia: { "@type": "MediaObject", contentUrl: a.podcast_audio_url },
      });
    }
    if (t === "galeria" && Array.isArray(a.gallery_images) && a.gallery_images.length) {
      extraSchemas.push({
        "@context": "https://schema.org",
        "@type": "ImageGallery",
        name: a.title,
        image: (a.gallery_images ?? []).map((g: any) => g.url),
      });
    }
    return {
      meta: [
        { title: `${(shown !== "es" && a.seo_title) || a.title} — DelDeporte.com` },
        { name: "description", content: (shown !== "es" && a.seo_description) || a.excerpt },
        ...(shown !== "es" && storyIndexable(a) ? [{ name: "robots", content: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" }] : []),
        { name: "news_keywords", content: a.category.replace("-", " ") },
        { property: "og:title", content: a.title },
        { property: "og:description", content: a.excerpt },
        { property: "og:type", content: "article" },
        { property: "og:url", content: pageUrl(url) },
        { property: "article:published_time", content: a.published_at },
        { property: "article:modified_time", content: (a as any).content_modified_at ?? a.published_at },
        { property: "article:author", content: publicAuthor(a.author, a.is_original) },
        { property: "article:section", content: a.category },
        // Miniatura servida por nuestro proxy: siempre JPEG 1200x630, para que
        // WhatsApp, Facebook, X y Telegram muestren la previsualización.
        { property: "og:image", content: ogImage },
        { property: "og:image:secure_url", content: ogImage },
        { property: "og:image:type", content: "image/jpeg" },
        ...(dispatchCover ? [] : [{ property: "og:image:width", content: "1200" }, { property: "og:image:height", content: "630" }]),
        { property: "og:image:alt", content: ogImageAlt },
        { name: "twitter:card", content: "summary_large_image" },
        { name: "twitter:title", content: a.title },
        { name: "twitter:description", content: a.excerpt },
        { name: "twitter:image", content: ogImage },
        { name: "twitter:image:alt", content: ogImageAlt },
      ],
      links: storyLinks(a),
      scripts: [
        {
          type: "application/ld+json",
          children: jsonLd({
            "@context": "https://schema.org",
            "@type": "NewsArticle",
            headline: a.title,
            citation: a.source_url?.startsWith("https://") ? a.source_url:undefined,
            description: a.excerpt,
            datePublished: a.published_at,
            dateModified: (a as any).content_modified_at ?? a.published_at,
            author: [{
              // Las notas firmadas por Steven Cudriz salen como Redacción DelDeporte mientras su perfil está oculto.
              "@type": !a.author || a.author === "Redacción DelDeporte" || stevenByline(a.author, a.is_original) ? "Organization" : "Person",
              name: !a.author || stevenByline(a.author, a.is_original) ? tr("Redacción DelDeporte") : a.author,
              url: a.byline ? "https://deldeporte.com/corresponsales/"+a.byline.slug : undefined,
            }],
            publisher: {
              "@type": "NewsMediaOrganization",
              "@id":"https://deldeporte.com/#editor",
              name: "DelDeporte.com",
              url: "https://deldeporte.com",
              logo: {
                "@type": "ImageObject",
                url: new URL(isotipo.url, "https://deldeporte.com").href,
                width: 1341,
                height: 1173,
              },
              foundingDate: "2024",
              email: "contacto@deldeporte.com",
              sameAs: [
                "https://www.instagram.com/deldeporte.oficial/",
                "https://www.tiktok.com/@deldeporte",
              ],
            },
            mainEntityOfPage: url,
            ...(a.image_url
              ? {
                  image: [
                    {
                      "@type": "ImageObject",
                      url: publicImage(a.image_url),
                      ...((a as any).image_caption ? { caption: (a as any).image_caption } : {}),
                      ...((a as any).image_credit ? { creditText: (a as any).image_credit } : {}),
                    },
                  ],
                }
              : {}),
            articleSection: a.category,
            mentions:sportsEntities(a.title+" "+a.excerpt),
            inLanguage: LANGS[shown].tag,
            ...(shown !== "es" && { translationOfWork: { "@type": "NewsArticle", inLanguage: "es", url: storyUrl(a, "es") } }),
            isAccessibleForFree: true,
          }),
        },
        {
          type: "application/ld+json",
          children: jsonLd({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: [
              { "@type": "ListItem", position: 1, name: tr("Inicio"), item: "https://deldeporte.com/" },
              { "@type": "ListItem", position: 2, name: publicSection(a.category).replace(/-/g, " "), item: `https://deldeporte.com/categoria/${publicSection(a.category)}` },
              { "@type": "ListItem", position: 3, name: a.title, item: url },
            ],
          }),
        },
        ...extraSchemas.map((s) => ({ type: "application/ld+json", children: jsonLd(s) })),
      ],
    };
  },
  notFoundComponent: () => (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-center">
        <h1 className="font-display text-5xl">{tr("Noticia no encontrada")}</h1>
        <Link to="/" className="mt-4 inline-block text-primary underline">{tr("Volver al inicio")}</Link>
      </div>
    </div>
  ),
  errorComponent: ({ error, reset }) => (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="font-display text-3xl">{tr("No pudimos cargar la noticia")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{(error as Error).message}</p>
        <button onClick={reset} className="mt-4 rounded bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">{tr("Reintentar")}</button>
      </div>
    </div>
  ),
  component: ArticleRoute,
});

function ArticleRoute() {
  const { article } = Route.useLoaderData();
  if (article) return <ArticlePage />;

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <main>
        <article className="mx-auto max-w-3xl px-4 py-12">
          <h1 className="font-display text-4xl md:text-5xl">{recoveredArticle.title}</h1>
          <p className="mt-4 text-lg">{recoveredArticle.excerpt}</p>
          <p className="mt-6 text-sm text-muted-foreground">{tr("Fragmento de la publicación original. El texto completo no está disponible.")}</p>
        </article>
      </main>
      <SiteFooter />
    </div>
  );
}

const relatedQuery = (cat: CategorySlug) =>
  queryOptions({
    queryKey: ["related", cat],
    queryFn: () => listArticles({ data: { category: cat, limit: 8, maxAgeDays: 14 } }),
  });

function ArticlePage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(articleQuery(slug));
  const article = data.article!;
  // Contador anónimo de vistas de piezas de corresponsal: una por pestaña y pieza.
  useEffect(() => {
    if (!article.is_original) return;
    const key = "dd-view:" + article.id;
    try {
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
    } catch {
      /* Navegación privada: se cuenta igualmente. */
    }
    trackView({ data: article.id }).catch(() => {});
  }, [article.id, article.is_original]);
  // Recomendaciones: misma categoría, primero 72 h y respaldo hasta 14 días.
  // El filtro editorial impide usar titulares defectuosos como relleno.
  const relatedPool = useSuspenseQuery(relatedQuery(article.category)).data.articles
    .filter((a) => a.id !== article.id && isDisplayable(a as any))
    .sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
  const relatedFresh = relatedPool.filter(
    (a) => Date.now() - Date.parse(a.published_at) <= 72 * 3_600_000,
  );
  const related = relevantStories(article, relatedFresh.length >= 3 ? relatedFresh : relatedPool);
  const cat = CATEGORY_MAP[article.category];
  const date = formatArticleDate(article.published_at);
  // Fecha visible de actualización: sólo cambios editoriales reales.
  const contentModified = (article as any).content_modified_at as string | undefined;
  const updatedLabel =
    contentModified &&
    new Date(contentModified).getTime() - new Date(article.published_at).getTime() > 5 * 60_000
      ? formatArticleDate(contentModified)
      : null;
  const media = articleMedia(article.content, article.is_original?null:article.video_url);
  const claves = extractClaves(media.content);
  const sourceLabel = formatSourceLabel(article.source, article.source_url);
  const imageCaption = String((article as any).image_caption ?? "").trim();
  const imageCredit = String((article as any).image_credit ?? "").trim();
  const original = article.versions && article.versions.shown !== "es" ? storyUrl(article, "es").replace("https://deldeporte.com", "") : null;
  const share = { card: () => storyCard(article), text: `${article.title} — DelDeporte.com`, path: `/noticia/${slug}` };
  // Recuperación de archivo: se indica siempre la fecha real de los hechos.
  const archiveDate = (article as any).archive_event_date as string | undefined;
  const archiveLabel = (article as any).is_archive_recovery
    ? tr("Archivo · Hechos del {0}", [new Intl.DateTimeFormat(locale(), {
        day: "numeric",
        month: "long",
        year: "numeric",
        timeZone: "America/Mexico_City",
      }).format(new Date(`${archiveDate ?? article.published_at.slice(0, 10)}T12:00:00Z`))])
    : null;

  return (
    <div className="min-h-screen">
      <SiteHeader />
      <article className="mx-auto max-w-3xl px-4 py-10">
        <nav aria-label={tr("Ruta")} className="mb-4 text-xs uppercase tracking-widest text-muted-foreground">
          <Link to="/" className="hover:text-foreground">{tr("Inicio")}</Link>
          <span className="mx-2">/</span>
          <Link to="/categoria/$slug" params={{ slug: publicSection(article.category) }} className="hover:text-foreground">
            {tr(publicSectionMeta(article.category)?.name)}
          </Link>
          <span className="mx-2">/</span>
          <span className="text-foreground inline-block max-w-[60ch] align-bottom break-words">{article.title}</span>
        </nav>
        <div className="flex flex-wrap items-center gap-3">
          <div className="text-xs font-bold uppercase tracking-[0.3em] text-primary">
            <Link to="/categoria/$slug" params={{ slug: publicSection(article.category) }}>
              {tr(cat?.name)}
            </Link>
          </div>
          {/* "Noticia" no aporta nada y "Última hora" sólo vale mientras lo es. */}
          {article.article_type !== "noticia" && (article.article_type !== "breaking" || showsBreaking(article)) && (
            <ArticleTypeBadge type={article.article_type} size="md" />
          )}
          {isStoryTheme(article.story_theme) && (
            <Link to="/categoria/$slug" params={{ slug: "historias" }}
              className="rounded border border-border px-2 py-0.5 text-[11px] font-bold uppercase tracking-widest text-muted-foreground hover:text-foreground">{tr("Historias")}</Link>
          )}
        </div>
        {archiveLabel && (
          <div className="mt-4 rounded border border-border bg-secondary px-3 py-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">
            {archiveLabel}
          </div>
        )}
        <h1 className="mt-3 font-display text-4xl md:text-6xl leading-[1.05] text-balance">
          {article.title}
        </h1>
        <p className="mt-4 text-lg md:text-xl text-muted-foreground text-balance">{article.excerpt}</p>
        <div className="mt-5 flex flex-wrap items-center gap-3 border-y border-border py-3 text-xs uppercase tracking-widest text-muted-foreground">
          {article.byline ? <a href={lp("/corresponsales/"+article.byline.slug)} className="inline-flex items-center gap-2 font-semibold text-foreground hover:underline">
            {article.byline.portrait && <PortraitImage src={article.byline.portrait} className="size-10" alt="" position={article.byline.portrait_y} onError={()=>{}} />}
            {article.author}
          </a> : <span className="font-semibold">{!article.author || stevenByline(article.author, article.is_original) ? tr("Redacción DelDeporte") : article.author}</span>}
          <span>·</span>
          <time dateTime={article.published_at}>{date}</time>
          {updatedLabel && (
            <>
              <span>·</span>
              <span className="text-primary">{tr("Actualizado {0}", [updatedLabel])}</span>
            </>
          )}
          {article.reading_time ? <><span>·</span><span>{tr("{0} min de lectura", [article.reading_time])}</span></> : null}
          <ShareButton {...share} className="ml-auto normal-case tracking-normal" />
        </div>

        {article.byline?.slug==="el-kelbys" && <PromesaBadge className="my-4" />}
        {article.category==="futbol" && !article.byline && /\bReal Madrid\b/i.test(article.title+" "+article.excerpt) && <a className="my-3 block font-semibold text-primary underline" href={lp("/corresponsales")}>{tr("Más coberturas de fútbol de nuestros corresponsales")}</a>}
        {original && <p data-story-translated className="my-3 text-sm text-muted-foreground">{tr("Traducido del español con ayuda de IA. ")}<a className="font-semibold underline underline-offset-2" href={original} lang="es" hrefLang="es">{tr("Leer el original")}</a></p>}
        {article.automated && <p className="my-3 text-sm text-muted-foreground">{tr("Resumen automatizado de información de terceros · ")}<a className="underline" href={lp("/politica-ia")}>{tr("Cómo se prepara")}</a> · <a className="underline" href={lp("/politica-de-correcciones")}>{tr("Solicitar corrección")}</a></p>}
        {/* La fuente, a la vista desde el principio: es lo correcto y Google lo valora. */}
        {!article.is_original && sourceLabel && !/deldeporte/i.test(sourceLabel) && (
          <p data-story-source className="my-3 text-sm text-muted-foreground">
            {tr("Según informó")}{" "}
            {article.source_url ? (
              <a href={article.source_url} target="_blank" rel="noopener nofollow" className="font-semibold text-foreground underline underline-offset-2">{sourceLabel}</a>
            ) : (
              <strong className="text-foreground">{sourceLabel}</strong>
            )}
            {". "}{tr("Contexto y datos: Redacción DelDeporte.")}
          </p>
        )}
        {article.is_original && article.video_url && <VideoEmbed dispatch poster={article.image_url} url={article.video_url} title={article.title} />}
        {article.article_type !== "video" && hasReadyCover(article) && (
          <CoverBoundary><figure className="my-8">
            <div className="aspect-[16/9] w-full overflow-hidden rounded-md shadow-elegant">
              <SmartCover src={article.image_url} articleId={article.id} alt={imageCaption || article.title} fit={article.cover_fit} category={article.category} eager />
            </div>
            {(imageCaption || imageCredit) && (
              <figcaption className="mt-2 text-xs leading-relaxed text-muted-foreground">
                {imageCaption}
                {imageCredit && (
                  <span className="block mt-1">
                    <span className="font-semibold uppercase tracking-widest text-foreground">{tr("Crédito de imagen: ")}</span>
                    {imageCredit}
                  </span>
                )}
              </figcaption>
            )}
          </figure></CoverBoundary>
        )}

        {article.article_type === "podcast" && article.podcast_audio_url && (
          <PodcastPlayer url={article.podcast_audio_url} duration={article.podcast_duration} title={article.title} />
        )}
        {(article.article_type === "live" || article.is_live) && Array.isArray(article.live_updates) && article.live_updates.length > 0 && (
          <LiveTimeline updates={article.live_updates as any} isLive={!!article.is_live} />
        )}

        {claves.length >= 2 && (
          <aside className="my-8 rounded-lg border-l-4 border-primary bg-secondary/60 p-5">
            <h2 className="font-sans text-xs font-extrabold uppercase tracking-[0.16em] text-primary">{tr("Claves")}</h2>
            <ul className="mt-3 space-y-2">
              {claves.map((c, i) => (
                <li key={i} className="flex gap-2 text-[15px] leading-relaxed text-foreground/90">
                  <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                  <span>{c}</span>
                </li>
              ))}
            </ul>
          </aside>
        )}

        {isHtmlContent(media.content) ? (
          <div
            className="article-body max-w-none text-lg leading-relaxed text-foreground/90 [&_a]:text-primary [&_a]:underline [&_blockquote]:my-5 [&_blockquote]:border-l-4 [&_blockquote]:border-primary [&_blockquote]:pl-4 [&_blockquote]:italic [&_h2]:mb-3 [&_h2]:mt-8 [&_h2]:text-2xl [&_h2]:font-extrabold [&_h3]:mb-2 [&_h3]:mt-6 [&_h3]:text-xl [&_h3]:font-bold [&_img]:my-5 [&_img]:w-full [&_img]:rounded [&_video]:my-5 [&_video]:w-full [&_video]:rounded [&_li]:mb-2 [&_ol]:mb-5 [&_ol]:list-decimal [&_ol]:pl-6 [&_p]:mb-5 [&_strong]:font-bold [&_ul]:mb-5 [&_ul]:list-disc [&_ul]:pl-6"
            dangerouslySetInnerHTML={{ __html: sanitizeArticleHtml(media.content) }}
          />
        ) : (
          <div className="prose max-w-none">
            {media.content.split(/\n\n+/).map((p, i) => (
              <p key={i} className="mb-5 text-lg leading-relaxed text-foreground/90">
                {p}
              </p>
            ))}
          </div>
        )}



        {media.urls.map((url) => <VideoEmbed key={url} url={url} title={article.title} />)}

        {article.category === "futbol" && !(article as any).is_archive_recovery && (
          <>
            <StoryFacts article={article} region={footballLabel(article)} />
            <NewsAnalytics article={article} region={footballLabel(article)} />
            <StoryPeople article={article} region={footballLabel(article)} />
          </>
        )}

        {article.category === "nfl" && <NflFacts article={article} />}

        <div data-share-story className="mt-8 flex flex-wrap items-center justify-between gap-3 rounded-lg border-l-4 border-primary bg-secondary/60 p-4">
          <p className="font-display text-2xl leading-none">{tr("¿Te gustó la nota? Compártela")}</p>
          <ShareButton {...share} label={tr("Compartir la nota")} tone="gold" />
        </div>

        {sourceLabel && (
          <p className="mt-8 rounded border border-border bg-card p-3 text-xs text-muted-foreground">
            <span className="font-bold uppercase tracking-widest text-foreground">{tr("Fuentes consultadas: ")}</span>
            {article.source_url ? (
              <a
                href={article.source_url}
                target="_blank"
                rel="noopener nofollow"
                className="underline-offset-4 hover:underline"
              >
                {sourceLabel}
              </a>
            ) : (
              sourceLabel
            )}
            .
          </p>
        )}

        <p className="mt-6 border-t border-border pt-4 text-xs uppercase tracking-widest text-muted-foreground">
          <Link to="/politica-editorial" className="underline-offset-4 hover:underline">{tr("Política editorial")}</Link>{" · "}
          <Link to="/politica-de-correcciones" className="underline-offset-4 hover:underline">{tr("Correcciones")}</Link>
        </p>

        {article.article_type === "galeria" && Array.isArray(article.gallery_images) && article.gallery_images.length > 0 && (
          <GalleryLightbox images={article.gallery_images as any} />
        )}

        <AdSlot id="article-bottom" />
        <TalentBanner origin="articulo" />
      </article>

      {related.length > 0 && (
        <section className="mx-auto max-w-7xl px-4 pb-16">
          <div className="border-b-2 border-primary pb-2">
            <h2 className="font-display text-3xl">{tr("Más en {0}", [cat?.name])}</h2>
          </div>
          <div className="mt-6 grid gap-6 md:grid-cols-2 lg:grid-cols-4">
            {related.map((a) => (
              <ArticleCard key={a.id} article={a} size="md" />
            ))}
          </div>
        </section>
      )}
      {article.category === "futbol" && <RadarPreview sport="futbol" region={footballLabel(article)} className="mx-auto max-w-7xl px-4 pb-16" />}

      <SiteFooter />
    </div>
  );
}

function jsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
