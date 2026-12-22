import socialShareImage from "@/assets/deldeporte-social-1200x630.jpg.asset.json";

/** The exact Home artwork is the shared fallback for social previews. */
export const HOME_SOCIAL_IMAGE = new URL(socialShareImage.url, "https://deldeporte.com").href;
export const HOME_SOCIAL_IMAGE_ALT = "DelDeporte.com — Tu portal deportivo";
