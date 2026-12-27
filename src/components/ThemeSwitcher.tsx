import { useEffect, useId, useRef, useState } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { setTheme, useTheme, type Theme } from "@/lib/theme";

const OPTIONS = [
  { value: "light", label: "Claro", Icon: Sun },
  { value: "dark", label: "Oscuro", Icon: Moon },
  { value: "system", label: "Sistema", Icon: Monitor },
] as const satisfies readonly { value: Theme; label: string; Icon: typeof Sun }[];

/** Real radio buttons: arrows, screen readers and touch work without extra code. */
export function ThemeOptions({ onPick, stacked = false }: { onPick?: () => void; stacked?: boolean }) {
  const theme = useTheme(), name = useId();
  return (
    <fieldset data-theme-options className="min-w-0">
      <legend className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">Apariencia</legend>
      <div className={stacked ? "grid gap-1" : "inline-grid max-w-full grid-cols-3 gap-1 rounded-full border border-border bg-background p-1"}>
        {OPTIONS.map(({ value, label, Icon }) => (
          <label
            key={value}
            className={`relative flex min-h-11 cursor-pointer items-center gap-2 px-3 text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-ring ${stacked ? "rounded-lg" : "justify-center rounded-full"} ${theme === value ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-secondary"}`}
          >
            <input type="radio" name={name} value={value} checked={theme === value} onChange={() => setTheme(value)} onClick={(e) => e.detail > 0 && onPick?.()} className="absolute inset-0 cursor-pointer opacity-0" />
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ThemeMenu() {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLInputElement>("input:checked")?.focus();
    const outside = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" && e.key !== "Enter") return;
      if (e.key === "Enter" && e.target === button.current) return;
      setOpen(false);
      button.current?.focus();
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", key);
    };
  }, [open]);
  return (
    <div ref={box} className="relative shrink-0">
      <button
        ref={button}
        type="button"
        data-theme-button
        aria-label="Cambiar apariencia: claro, oscuro o sistema"
        title="Apariencia"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className="site-header__theme inline-flex items-center justify-center rounded-full border border-border text-foreground hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        {/* The icon depends on the class of the page, never on JavaScript: it is right from the first paint. */}
        <Sun className="size-[18px] dark:hidden" aria-hidden="true" />
        <Moon className="hidden size-[18px] dark:block" aria-hidden="true" />
      </button>
      {open && (
        <div id={id} className="absolute right-0 top-full z-50 mt-2 w-44 rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-elegant">
          <ThemeOptions stacked onPick={() => setOpen(false)} />
        </div>
      )}
    </div>
  );
}
