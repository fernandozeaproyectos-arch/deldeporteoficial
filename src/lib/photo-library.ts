/** Fototeca: fotos con derechos que sube la redacción. Compartido entre el panel y el servidor. */
export const PHOTO_RIGHTS = {
  propia: "Foto propia (DelDeporte o corresponsal)",
  agencia: "Agencia con suscripción",
  club: "Kit de prensa del club (uso en medios)",
  libre: "Licencia libre (con autor y licencia)",
} as const;
export type PhotoRights = keyof typeof PHOTO_RIGHTS;
export type PhotoKind = "jugador" | "estadio";

export type LibraryPhoto = {
  id: string;
  kind: PhotoKind;
  subject: string;
  club: string;
  path: string;
  credit: string;
  rights: PhotoRights;
  created_at: string;
};

/** Clubes prioritarios tal como los nombran los datos de partidos (sugerencias del formulario). */
export const PRIORITY_CLUBS = [
  "Real Madrid", "Barcelona", "Atletico Madrid", "Sevilla", "Athletic Club", "Real Betis", "Villarreal",
  "Manchester City", "Liverpool", "Arsenal", "Manchester United", "Chelsea", "Tottenham", "Newcastle",
  "Bayern München", "Borussia Dortmund", "Inter", "AC Milan", "Juventus", "Napoli", "Paris Saint Germain",
  "Club America", "Guadalajara Chivas", "Cruz Azul", "Pumas UNAM", "Tigres UANL", "Monterrey",
  "Inter Miami", "Al-Nassr",
] as const;

export const photoUrl = (path: string) => `https://deldeporte.com/api/public/article-image?path=${encodeURIComponent(path)}`;

/** Comparación de nombres de club sin tildes, prefijos ni sufijos (FC, CF, Club…). */
export function clubKey(name: string) {
  return name
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\b(fc|cf|afc|club|cd|sc|ac|as|ssc|the)\b/g, " ")
    .replace(/\s+/g, " ").trim();
}
