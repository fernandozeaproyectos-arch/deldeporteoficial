export type StickerCategory = "mundial" | "reacciones" | "futbol" | "memes";

export interface Sticker {
  id: string;
  text: string;
  emoji?: string;
  category: StickerCategory;
  // visual style
  bg: string; // tailwind gradient or solid
  color: string; // text color class
  rotate?: number; // degrees
}

export const STICKERS: Sticker[] = [
  // 🔥 MUNDIAL 2026
  { id: "m1", text: "VAMOS CARAJO", emoji: "🔥", category: "mundial", bg: "from-red-600 to-red-800", color: "text-white", rotate: -2 },
  { id: "m2", text: "MUNDIAL 2026", emoji: "🏆", category: "mundial", bg: "from-yellow-400 to-orange-500", color: "text-black", rotate: 1 },
  { id: "m3", text: "ES NUESTRA COPA", emoji: "🏆", category: "mundial", bg: "from-blue-500 to-blue-700", color: "text-white", rotate: -1 },
  { id: "m4", text: "MUCHACHOS!!!", emoji: "🇦🇷", category: "mundial", bg: "from-sky-400 to-sky-600", color: "text-white", rotate: 2 },
  { id: "m5", text: "FINAL ETERNA", emoji: "⚽", category: "mundial", bg: "from-emerald-500 to-emerald-700", color: "text-white" },
  { id: "m6", text: "HASTA LA FINAL", emoji: "🔥", category: "mundial", bg: "from-fuchsia-500 to-purple-700", color: "text-white", rotate: -2 },
  // 😂 REACCIONES
  { id: "r1", text: "ESTO ES UNA LOCURA", emoji: "🤯", category: "reacciones", bg: "from-amber-400 to-red-600", color: "text-white", rotate: -3 },
  { id: "r2", text: "NO ESTOY LISTO", emoji: "😭", category: "reacciones", bg: "from-pink-500 to-rose-700", color: "text-white", rotate: 2 },
  { id: "r3", text: "ROBO HISTORICO", emoji: "🚨", category: "reacciones", bg: "from-red-700 to-black", color: "text-white", rotate: -1 },
  { id: "r4", text: "QUE PASO ACA", emoji: "👀", category: "reacciones", bg: "from-zinc-700 to-zinc-900", color: "text-white" },
  { id: "r5", text: "NOOOOOOO", emoji: "😱", category: "reacciones", bg: "from-indigo-500 to-blue-800", color: "text-white", rotate: -2 },
  { id: "r6", text: "TE LO DIJEEEE", emoji: "😏", category: "reacciones", bg: "from-emerald-400 to-teal-700", color: "text-white", rotate: 2 },
  { id: "r7", text: "PARA INFARTO", emoji: "💀", category: "reacciones", bg: "from-stone-700 to-stone-900", color: "text-white" },
  { id: "r8", text: "MIS NERVIOS", emoji: "🫠", category: "reacciones", bg: "from-orange-400 to-pink-600", color: "text-white", rotate: 1 },
  // ⚽ FUTBOL
  { id: "f1", text: "GOOOOOOL", emoji: "⚽", category: "futbol", bg: "from-green-500 to-green-800", color: "text-white", rotate: -3 },
  { id: "f2", text: "GOLAZO PAPA", emoji: "🚀", category: "futbol", bg: "from-yellow-300 to-yellow-600", color: "text-black", rotate: 2 },
  { id: "f3", text: "ROJA DIRECTA", emoji: "🟥", category: "futbol", bg: "from-red-500 to-red-800", color: "text-white" },
  { id: "f4", text: "VAR LADRON", emoji: "🤬", category: "futbol", bg: "from-red-600 to-black", color: "text-white", rotate: -2 },
  { id: "f5", text: "PENAAAAAL", emoji: "🚨", category: "futbol", bg: "from-orange-500 to-red-700", color: "text-white", rotate: 1 },
  { id: "f6", text: "ATAJADON", emoji: "🧤", category: "futbol", bg: "from-cyan-500 to-blue-700", color: "text-white", rotate: -1 },
  { id: "f7", text: "JUGADA DEL MUNDIAL", emoji: "🎯", category: "futbol", bg: "from-violet-500 to-purple-800", color: "text-white", rotate: 2 },
  // 💀 MEMES
  { id: "x1", text: "JAJAJAJAJA", emoji: "🤣", category: "memes", bg: "from-yellow-300 to-amber-500", color: "text-black", rotate: -2 },
  { id: "x2", text: "ESE ARQUERO?", emoji: "🤡", category: "memes", bg: "from-pink-400 to-fuchsia-600", color: "text-white", rotate: 3 },
  { id: "x3", text: "DEFIENDEN CON LA MIRADA", emoji: "👁️", category: "memes", bg: "from-slate-600 to-slate-900", color: "text-white", rotate: -1 },
  { id: "x4", text: "ESTAN PERDIDOS", emoji: "📦", category: "memes", bg: "from-amber-500 to-orange-700", color: "text-white" },
  { id: "x5", text: "SE PUSO ZAPATILLAS?", emoji: "👟", category: "memes", bg: "from-lime-400 to-green-600", color: "text-black", rotate: 1 },
  { id: "x6", text: "VINIERON DE ADORNO", emoji: "🎀", category: "memes", bg: "from-rose-400 to-pink-700", color: "text-white", rotate: -2 },
  { id: "x7", text: "F EN EL CHAT", emoji: "⚰️", category: "memes", bg: "from-zinc-800 to-black", color: "text-white" },
];

export const STICKER_CATEGORIES: { id: StickerCategory; label: string; icon: string }[] = [
  { id: "mundial", label: "Mundial 2026", icon: "🔥" },
  { id: "reacciones", label: "Reacciones", icon: "😂" },
  { id: "futbol", label: "Fútbol", icon: "⚽" },
  { id: "memes", label: "Memes", icon: "💀" },
];

export function findSticker(id: string): Sticker | undefined {
  return STICKERS.find((s) => s.id === id);
}
