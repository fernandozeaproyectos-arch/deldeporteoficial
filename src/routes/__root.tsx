import { titlesQuery } from "@/hooks/useLocalStories";
import { LiveNowBanner } from "@/components/LiveNowBanner";
import { lp } from "@/lib/i18n/paths";
import { tr } from "@/lib/i18n/core";
import {privateRoute} from "@/lib/editorial-seo";
import { HOME_SOCIAL_IMAGE, HOME_SOCIAL_TITLE, HOME_SOCIAL_DESCRIPTION } from "@/lib/social-preview";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { LANGS, lang } from "@/lib/i18n/core";
import { isTranslated } from "@/lib/i18n/seo";
import { LanguageOffer } from "@/components/LanguageSwitcher";
import { THEME_SCRIPT, watchTheme } from "@/lib/theme";
import { GlobalLiveChat } from "@/components/GlobalLiveChat";
import { CookieNotice } from "@/components/CookieNotice";
import { consentBootstrap } from "@/lib/consent";
import { Toaster } from "@/components/ui/sonner";
import logoHorizontal from "@/assets/deldeporte-logo-horizontal.png.asset.json";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold text-foreground">404</h1>
        <h2 className="mt-4 text-xl font-semibold text-foreground">{tr("Página no encontrada")}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{tr("Esta página no existe o cambió de dirección.")}</p>
        <div className="mt-6">
          <Link
            to="/"
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >{tr("Volver a portada")}</Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: { error: Error; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  if (typeof window !== "undefined" && window.location.pathname === "/mi-redaccion") {
    const moduleFailed = /Failed to fetch dynamically imported module|Loading chunk|Importing a module script failed|Unable to preload CSS/i.test(error?.message);
    return (
      <main className="mx-auto max-w-md px-5 py-12 text-center">
        <h1 className="text-3xl font-bold">{tr("Mi redacción")}</h1>
        <p role="alert" className="my-5">{tr("No pudimos abrir tu panel. Comprueba tu conexión y vuelve a abrirlo.")}</p>
        <a href="/mi-redaccion" className="block rounded-xl bg-primary p-4 font-bold text-primary-foreground">{tr("Volver a abrir Mi redacción")}</a>
        <a href={lp("/")} className="block p-4 underline">{tr("Ir a la portada")}</a>
        <small>{tr("Si vuelve a pasar, avisa a tu editor con el código {0}.", [moduleFailed ? "R1" : "R2"])}</small>
      </main>
    );
  }
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">{tr("No pudimos cargar esta página")}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{tr("Algo falló de nuestro lado. Vuelve a intentarlo o regresa a la portada.")}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >{tr("Intentar de nuevo")}</button>
          <a
            href={lp("/")}
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >{tr("Volver a portada")}</a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: async ({ context }) => {
    const code = lang();
    if (code !== "es") await context.queryClient.ensureQueryData(titlesQuery(code)).catch(() => null);
    return {
    gscToken: process.env.GOOGLE_SITE_VERIFICATION ?? "",
    bingToken: process.env.BING_SITE_VERIFICATION ?? "",
    gaId: process.env.GA_MEASUREMENT_ID ?? "",
    // Identificador público de la app de Meta: quita el aviso «fb:app_id» del depurador de Facebook.
    fbAppId: (process.env.FB_APP_ID ?? "").replace(/\D/g, ""),
    // Verificación del dominio en el Business Manager de Meta (opcional).
    fbVerification: (process.env.FACEBOOK_DOMAIN_VERIFICATION ?? "").replace(/[^a-z0-9]/gi, ""),
    };
  },
  head: ({ loaderData,matches }) => {
    const gscToken = loaderData?.gscToken || undefined;
    const bingToken = loaderData?.bingToken || undefined;
    const gaId = loaderData?.gaId || undefined;
    const fbAppId = loaderData?.fbAppId || undefined;
    const fbVerification = loaderData?.fbVerification || undefined;
    return {
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "author", content: "DelDeporte.com" },
      { name: "robots", content: matches.some(m=>privateRoute(m.pathname))||(lang()!=="es"&&!isTranslated(matches.at(-1)?.pathname??"/"))?"noindex,follow":"index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1" },

      { property: "og:site_name", content: "DelDeporte.com" },
      { property: "og:type", content: "website" },
      { property: "og:locale", content: LANGS[lang()].og },
      { name: "twitter:card", content: "summary_large_image" },
      // Nested route image tags override these defaults. Keep image-specific
      // dimensions, alt and secure_url on the route that owns the image.
      { property: "og:image", content: HOME_SOCIAL_IMAGE },
      { name: "twitter:image", content: HOME_SOCIAL_IMAGE },
      { name: "theme-color", content: "#1a8a3d" },
      { title: tr("DelDeporte.com — Fútbol, F1, NBA, Tenis, NFL y MotoGP") },
      { property: "og:title", content: HOME_SOCIAL_TITLE },
      { name: "twitter:title", content: HOME_SOCIAL_TITLE },
      { name: "description", content: tr("Noticias deportivas en tiempo real: cobertura del fútbol internacional, Fórmula 1, NBA, tenis y mucho más. Marcadores en vivo, análisis y la voz de los hinchas.") },
      { property: "og:description", content: HOME_SOCIAL_DESCRIPTION },
      { name: "twitter:description", content: HOME_SOCIAL_DESCRIPTION },
      ...(gscToken ? [{ name: "google-site-verification", content: gscToken }] : []),
      ...(bingToken ? [{ name: "msvalidate.01", content: bingToken }] : []),
      ...(fbAppId ? [{ property: "fb:app_id", content: fbAppId }] : []),
      ...(fbVerification ? [{ name: "facebook-domain-verification", content: fbVerification }] : []),
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", type: "image/png", sizes: "64x64", href: "/favicon-isotipo-20261010.png" },
      { rel: "apple-touch-icon", sizes: "180x180", href: "/apple-touch-icon-isotipo-20261010.png" },
      { rel: "alternate", type: "application/rss+xml", title: tr("DelDeporte.com RSS"), href: "/rss.xml" },
      { rel: "sitemap", type: "application/xml", href: "/sitemap.xml" },
      { rel: "alternate", type: "application/xml", title: tr("DelDeporte.com Google News"), href: "/news-sitemap.xml" },
    ],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "NewsMediaOrganization",
          "@id":"https://deldeporte.com/#editor",
          name: "DelDeporte.com",
          alternateName: "DelDeporte",
          url: "https://deldeporte.com",
          logo: {
            "@type": "ImageObject",
            url: new URL(logoHorizontal.url, "https://deldeporte.com").href,
            width: 1920,
            height: 640,
          },
          inLanguage: LANGS[lang()].tag,
          foundingDate: "2024",
          publishingPrinciples: "https://deldeporte.com/politica-editorial",
          actionableFeedbackPolicy: "https://deldeporte.com/politica-de-correcciones",
          correctionsPolicy: "https://deldeporte.com/politica-de-correcciones",
          verificationFactCheckingPolicy: "https://deldeporte.com/politica-de-verificacion",
          ethicsPolicy: "https://deldeporte.com/politica-editorial",
          diversityPolicy: "https://deldeporte.com/politica-editorial",
          masthead: "https://deldeporte.com/quienes-somos",
          aboutPage: "https://deldeporte.com/quienes-somos",
          contactPoint: [{
            "@type": "ContactPoint",
            contactType: "customer service",
            email: "contacto@deldeporte.com",
            areaServed: "MX",
            availableLanguage: [tr("Spanish")],
          }],
          address: {
            "@type": "PostalAddress",
            addressCountry: "MX",
          },
          sameAs: [
            "https://www.instagram.com/deldeporte.oficial/",
            "https://www.tiktok.com/@deldeporte",
          ],
        }),
      },
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "WebSite",
          name: "DelDeporte.com",
          url: "https://deldeporte.com",
          inLanguage: LANGS[lang()].tag,
          potentialAction: {
            "@type": "SearchAction",
            target: "https://deldeporte.com/buscar?q={search_term_string}",
            "query-input": "required name=search_term_string",
          },
        }),
      },
      ...(gaId
        ? [
            { src: `https://www.googletagmanager.com/gtag/js?id=${gaId}`, async: true } as any,
            {
              children: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}${consentBootstrap()}gtag('js',new Date());gtag('config','${gaId}',{anonymize_ip:true,content_language:'${LANGS[lang()].tag}'});`,
            } as any,
          ]
        : []),
    ],
    };
  },
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent as never,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    // The script below may add the dark class before React arrives.
    <html lang={LANGS[lang()].tag} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  useEffect(watchTheme, []);
  const { queryClient } = Route.useRouteContext();
  const gaEnabled = !!Route.useLoaderData()?.gaId;

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <LiveNowBanner />
      <Outlet />
      <GlobalLiveChat />
      {gaEnabled && <CookieNotice />}
      <LanguageOffer />
      <Toaster position="top-center" richColors closeButton />
    </QueryClientProvider>
  );
}
