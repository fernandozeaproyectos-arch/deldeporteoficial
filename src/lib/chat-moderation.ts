/**
 * Moderación básica del chat en vivo.
 * Se usa tanto en el cliente (aviso inmediato) como en el servidor (bloqueo real).
 */

// Insultos y lenguaje de odio que se bloquean por completo.
const BLOCKED = [
  "puta", "puto", "putos", "putas", "mierda", "gilipollas", "pendejo", "pendeja",
  "cabron", "cabrón", "verga", "chinga", "chingar", "coño", "joder", "maricon",
  "maricón", "marica", "negro de mierda", "sudaca", "zorra", "malparido",
  "hijueputa", "hdp", "culero", "imbecil", "imbécil", "idiota", "estupido",
  "estúpido", "retrasado", "mongolo", "violador", "matate", "mátate",
  "te voy a matar", "nazi", "fuck", "shit", "bitch", "asshole", "faggot",
];

const LEET: Record<string, string> = {
  "0": "o", "1": "i", "3": "e", "4": "a", "5": "s", "7": "t", "@": "a", "$": "s",
};

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[013457@$]/g, (c) => LEET[c] ?? c)
    .replace(/(.)\1{2,}/g, "$1$1")
    .replace(/[^a-z\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export interface ModerationResult {
  ok: boolean;
  reason?: string;
}

/** Revisa un mensaje contra las reglas de la comunidad. */
export function moderateMessage(content: string): ModerationResult {
  const raw = content.trim();
  if (raw.length > 500) return { ok: false, reason: "El mensaje es demasiado largo (máx. 500)." };

  const norm = normalize(raw);
  const compact = norm.replace(/\s/g, "");
  for (const word of BLOCKED) {
    const w = normalize(word);
    const pattern = new RegExp(`(^|\\s)${w.replace(/\s/g, "\\s*")}(\\s|$)`);
    if (pattern.test(norm) || (w.length >= 5 && compact.includes(w.replace(/\s/g, "")))) {
      return { ok: false, reason: "Tu mensaje incumple las reglas: nada de insultos ni lenguaje ofensivo." };
    }
  }

  // Anti-spam de formato
  if (/(https?:\/\/|www\.)/i.test(raw) && !/deldeporte\.com/i.test(raw)) {
    return { ok: false, reason: "No se permiten enlaces externos en el chat." };
  }
  if (raw.length > 12 && raw === raw.toUpperCase() && /[A-ZÁÉÍÓÚÑ]{10,}/.test(raw)) {
    return { ok: false, reason: "Evita escribir todo en mayúsculas." };
  }
  if (/(.)\1{9,}/.test(raw)) {
    return { ok: false, reason: "Evita repetir caracteres para llamar la atención." };
  }
  return { ok: true };
}

export const COMMUNITY_RULES = [
  "Respeta a los demás: nada de insultos, odio, racismo ni amenazas.",
  "Nada de spam, publicidad ni enlaces externos.",
  "Un solo tema: el deporte y los partidos en curso.",
  "No compartas datos personales tuyos ni de terceros.",
  "Reporta lo que incumpla estas reglas; el equipo revisa cada aviso.",
  "El incumplimiento puede llevar al borrado del mensaje o a la suspensión de la cuenta.",
];

export const RATE_LIMIT = { messages: 5, windowSeconds: 60 };
