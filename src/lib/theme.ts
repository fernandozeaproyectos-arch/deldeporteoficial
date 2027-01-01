import { useSyncExternalStore } from "react";

export type Theme = "light" | "dark" | "system";
const KEY = "deldeporte-theme";
const DARK = "(prefers-color-scheme: dark)";

/** Runs in the head before anything is painted, so the page never flashes in the other theme. */
/** First visit (nothing saved): dark, it grabs more attention. "system" follows the device only when chosen. */
export const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem("${KEY}")}catch(e){}document.documentElement.classList.toggle("dark",t!=="light"&&(t!=="system"||matchMedia("${DARK}").matches))})()`;

const listeners = new Set<() => void>();
/** Kept in memory too: the choice still works while storage is blocked. */
let chosen: Theme | null = null;

function read(): Theme {
  if (chosen) return chosen;
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "dark" || saved === "system") return saved;
  } catch {
    /* private browsing: the default below */
  }
  return "dark";
}
function apply() {
  const root = document.documentElement;
  const dark = read() === "dark" || (read() === "system" && matchMedia(DARK).matches);
  if (root.classList.contains("dark") !== dark) {
    // Every colour changes at once instead of each component fading on its own.
    root.classList.add("theme-changing");
    root.classList.toggle("dark", dark);
    requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove("theme-changing")));
  }
  listeners.forEach((listener) => listener());
}
export function setTheme(theme: Theme) {
  chosen = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    /* the choice lasts for this visit */
  }
  apply();
}
/** Follows the device and the other open tabs. */
export function watchTheme() {
  const media = matchMedia(DARK);
  const other = (event: StorageEvent) => {
    if (event.key !== KEY && event.key !== null) return;
    chosen = null;
    apply();
  };
  apply();
  media.addEventListener("change", apply);
  window.addEventListener("storage", other);
  return () => {
    media.removeEventListener("change", apply);
    window.removeEventListener("storage", other);
  };
}
export const useTheme = () =>
  useSyncExternalStore<Theme>((listener) => { listeners.add(listener); return () => listeners.delete(listener); }, read, () => "dark");
