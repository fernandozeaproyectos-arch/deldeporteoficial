import { StrictMode, startTransition } from "react";
import { hydrateRoot } from "react-dom/client";
import { StartClient } from "@tanstack/react-start/client";
import { addMessages, lang } from "@/lib/i18n/core";

/** Sólo quien lee en otro idioma descarga su diccionario, antes de que React tome la página. */
async function start() {
  const code = lang();
  try {
    if (code === "en") addMessages("en", (await import("@/lib/i18n/messages/en")).default);
    if (code === "pt") addMessages("pt", (await import("@/lib/i18n/messages/pt")).default);
  } catch (error) {
    console.error(error);
  }
  startTransition(() => {
    hydrateRoot(document, <StrictMode><StartClient /></StrictMode>);
  });
}
void start();
