import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { tr } from "@/lib/i18n/core";
import { CONSENT_EVENT, readConsent, saveConsent, type Consent } from "@/lib/consent";

/** Aviso de cookies: Aceptar o Rechazar la medición de audiencia. Se recuerda la elección. */
export function CookieNotice() {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!readConsent()) setOpen(true);
    const show = () => setOpen(true);
    window.addEventListener(CONSENT_EVENT, show);
    return () => window.removeEventListener(CONSENT_EVENT, show);
  }, []);
  if (!open) return null;
  const choose = (c: Consent) => {
    saveConsent(c);
    setOpen(false);
  };
  return (
    <div
      role="dialog"
      aria-live="polite"
      aria-label={tr("Aviso de cookies")}
      className="fixed inset-x-0 bottom-0 z-[60] border-t border-border bg-card/95 shadow-2xl backdrop-blur md:bottom-4 md:left-4 md:right-auto md:max-w-md md:rounded-xl md:border"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <div className="space-y-3 p-4 text-sm">
        <p className="leading-relaxed">
          {tr("Usamos cookies de Google Analytics para saber cuántas personas nos leen y desde dónde, y mejorar DelDeporte. No las usamos para publicidad.")}{" "}
          <Link to="/politica-de-privacidad" hash="cookies" className="font-semibold underline">
            {tr("Más información")}
          </Link>
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => choose("denied")}
            className="flex-1 rounded-lg border px-4 py-2 font-semibold hover:bg-secondary"
          >
            {tr("Rechazar")}
          </button>
          <button
            type="button"
            onClick={() => choose("granted")}
            className="flex-1 rounded-lg bg-primary px-4 py-2 font-bold text-primary-foreground"
          >
            {tr("Aceptar")}
          </button>
        </div>
      </div>
    </div>
  );
}
