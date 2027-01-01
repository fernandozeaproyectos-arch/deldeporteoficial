// Consentimiento de cookies de medición (Google Analytics, modo de consentimiento v2).
export const CONSENT_KEY = "dd_consent";
export const CONSENT_EVENT = "dd-open-cookie-settings";
/** Se lanza cuando el visitante responde al aviso de cookies. */
export const CONSENT_SAVED_EVENT = "dd-consent-saved";
export type Consent = "granted" | "denied";

/** Espacio Económico Europeo, Reino Unido y Suiza: sin medición hasta aceptar. */
export const CONSENT_REGIONS = [
  "AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV",
  "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "LI", "NO", "GB", "CH",
];

/**
 * Script que va antes de gtag('config'): por defecto mide (salvo en Europa, que espera),
 * nunca usa datos para anuncios y aplica la elección guardada del visitante.
 */
export function consentBootstrap() {
  const deny = { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" };
  return (
    `gtag('consent','default',${JSON.stringify({ ...deny, analytics_storage: "granted" })});` +
    `gtag('consent','default',${JSON.stringify({ ...deny, analytics_storage: "denied", region: CONSENT_REGIONS, wait_for_update: 500 })});` +
    `try{var c=localStorage.getItem('${CONSENT_KEY}');if(c==='granted'||c==='denied')gtag('consent','update',{analytics_storage:c});}catch(e){}`
  );
}

export function readConsent(): Consent | null {
  try {
    const c = localStorage.getItem(CONSENT_KEY);
    return c === "granted" || c === "denied" ? c : null;
  } catch {
    return null;
  }
}

export function saveConsent(c: Consent) {
  try {
    localStorage.setItem(CONSENT_KEY, c);
  } catch {
    /* sin almacenamiento: se vuelve a preguntar */
  }
  const w = window as unknown as { gtag?: (...a: unknown[]) => void };
  w.gtag?.("consent", "update", { analytics_storage: c });
  window.dispatchEvent(new Event(CONSENT_SAVED_EVENT));
}

export function openCookieSettings() {
  window.dispatchEvent(new Event(CONSENT_EVENT));
}
