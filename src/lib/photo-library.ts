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

/** Clubes prioritarios tal como los nombran los datos de partidos, con su liga (sugerencias y revisión). */
export const PRIORITY_TEAMS: { club: string; league: number }[] = [
  { club: "Real Madrid", league: 140 }, { club: "Barcelona", league: 140 }, { club: "Atletico Madrid", league: 140 },
  { club: "Sevilla", league: 140 }, { club: "Athletic Club", league: 140 }, { club: "Real Betis", league: 140 }, { club: "Villarreal", league: 140 },
  { club: "Manchester City", league: 39 }, { club: "Liverpool", league: 39 }, { club: "Arsenal", league: 39 },
  { club: "Manchester United", league: 39 }, { club: "Chelsea", league: 39 }, { club: "Tottenham", league: 39 }, { club: "Newcastle", league: 39 },
  { club: "Bayern München", league: 78 }, { club: "Borussia Dortmund", league: 78 },
  { club: "Inter", league: 135 }, { club: "AC Milan", league: 135 }, { club: "Juventus", league: 135 }, { club: "Napoli", league: 135 },
  { club: "Paris Saint Germain", league: 61 },
  { club: "Club America", league: 262 }, { club: "Guadalajara Chivas", league: 262 }, { club: "Cruz Azul", league: 262 },
  { club: "Pumas UNAM", league: 262 }, { club: "Tigres UANL", league: 262 }, { club: "Monterrey", league: 262 },
  { club: "Inter Miami", league: 253 },
];
export const PRIORITY_CLUBS = PRIORITY_TEAMS.map((t) => t.club);

/** Estado de fotos de un club para la revisión de la fototeca. */
export type ClubCoverage = {
  club: string;
  star: { name: string; page: string; own: boolean } | null;
  stadium: { name: string; page: string; own: boolean } | null;
};

export const photoUrl = (path: string) => `https://deldeporte.com/api/public/article-image?path=${encodeURIComponent(path)}`;

/** Comparación de nombres de club sin tildes, prefijos ni sufijos (FC, CF, Club…). */
export function clubKey(name: string) {
  return name
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\b(fc|cf|afc|club|cd|sc|ac|as|ssc|the)\b/g, " ")
    .replace(/\s+/g, " ").trim();
}
