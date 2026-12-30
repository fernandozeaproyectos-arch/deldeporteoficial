import { legacyCategory } from "./lib/archive-links";
import "./lib/error-capture";
import { AsyncLocalStorage } from "node:async_hooks";
import { addMessages, lang, langOfPath, serverLang, type Lang } from "./lib/i18n/core";
import en from "./lib/i18n/messages/en";
import pt from "./lib/i18n/messages/pt";
import { toInternal } from "./lib/i18n/paths";
import { isTranslated } from "./lib/i18n/seo";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

const visitLang = new AsyncLocalStorage<Lang>();
serverLang(() => visitLang.getStore());
addMessages("en", en);
addMessages("pt", pt);

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!body.includes('"unhandled":true') || !body.includes('"message":"HTTPError"')) {
    return response;
  }

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

/** Cabeceras de seguridad aplicadas a todas las respuestas HTML. */
import {privateRoute} from "./lib/editorial-seo";
function withSecurityHeaders(response: Response,path:string): Response {
  const type = response.headers.get("content-type") ?? "";
  if (!type.includes("text/html")) return response;
  const headers = new Headers(response.headers);
  if(privateRoute(path)||response.status>=400) headers.set("X-Robots-Tag","noindex, noarchive");
  // Las notas lo deciden una a una en su etiqueta robots. Una versión sin contenido traducido no se ofrece a los buscadores, diga lo que diga la página.
  if(lang()!=="es"&&!isTranslated(path)&&!path.startsWith("/noticia/")) headers.set("X-Robots-Tag","noindex, follow");
  if(privateRoute(path)) headers.set("Cache-Control","private, no-store");
  if (!headers.has("X-Content-Type-Options")) headers.set("X-Content-Type-Options", "nosniff");
  if (!headers.has("Referrer-Policy")) headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  if (!headers.has("Permissions-Policy")) {
    // Solo «Mi directo» usa cámara y micrófono: la propia web y el estudio de Restream integrado.
    const studio = /^\/(?:(?:en|pt)\/)?mi-directo\/?$/.test(path);
    headers.set(
      "Permissions-Policy",
      studio
        ? 'geolocation=(), microphone=(self "https://studio.restream.io"), camera=(self "https://studio.restream.io"), display-capture=(self "https://studio.restream.io"), payment=()'
        : "geolocation=(), microphone=(), camera=(), payment=()",
    );
  }
  if (!headers.has("Content-Security-Policy")) {
    headers.set("Content-Security-Policy", "frame-ancestors 'self' https://*.lovable.app https://*.lovable.dev https://lovable.dev; base-uri 'self'; object-src 'none'");
  }
  return new Response(response.body, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const path = new URL(request.url).pathname;
      const target = legacyCategory(path);
      if (target && (request.method === "GET" || request.method === "HEAD")) {
        return withSecurityHeaders(new Response(null, {status: 301, headers: { Location: target }}), path);
      }
      const handler = await getServerEntry();
      return await visitLang.run(langOfPath(path), async () => {
        const response = await handler.fetch(request, env, ctx);
        return withSecurityHeaders(await normalizeCatastrophicSsrResponse(response), toInternal(path));
      });
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(langOfPath(new URL(request.url).pathname)), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
