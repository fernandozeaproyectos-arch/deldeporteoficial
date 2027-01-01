import { useId } from "react";
import { Monitor, Moon, Sun } from "lucide-react";
import { HeaderMenu } from "./HeaderMenu";
import { tr } from "@/lib/i18n/core";
import { setTheme, useTheme, type Theme } from "@/lib/theme";

const OPTIONS = [
  { value: "light", label: "Claro", Icon: Sun },
  { value: "dark", label: "Oscuro", Icon: Moon },
  { value: "system", label: "Sistema", Icon: Monitor },
] as const satisfies readonly { value: Theme; label: string; Icon: typeof Sun }[];

/** Real radio buttons: arrows, screen readers and touch work without extra code. */
export function ThemeOptions({ onPick, stacked = false, compact = false }: { onPick?: () => void; stacked?: boolean; compact?: boolean }) {
  const theme = useTheme(), name = useId();
  if (compact) return (
    <fieldset data-theme-options className="min-w-0">
      <legend className="sr-only">{tr("Apariencia")}</legend>
      <div className="inline-flex rounded-full border border-border p-0.5">
        {OPTIONS.map(({ value, label, Icon }) => (
          <label key={value} title={tr(label)} className={`relative flex h-8 w-9 cursor-pointer items-center justify-center rounded-full has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-ring ${theme === value ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            <input type="radio" name={name} value={value} checked={theme === value} onChange={() => setTheme(value)} aria-label={tr(label)} className="absolute inset-0 cursor-pointer opacity-0" />
            <Icon className="size-4" aria-hidden="true" />
          </label>
        ))}
      </div>
    </fieldset>
  );
  return (
    <fieldset data-theme-options className="min-w-0">
      <legend className="mb-2 text-xs font-bold uppercase tracking-widest text-muted-foreground">{tr("Apariencia")}</legend>
      <div className={stacked ? "grid gap-1" : "inline-grid max-w-full grid-cols-3 gap-1 rounded-full border border-border bg-background p-1"}>
        {OPTIONS.map(({ value, label, Icon }) => (
          <label
            key={value}
            className={`relative flex min-h-11 cursor-pointer items-center gap-2 px-3 text-sm font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-1 has-focus-visible:outline-ring ${stacked ? "rounded-lg" : "justify-center rounded-full"} ${theme === value ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-secondary"}`}
          >
            <input type="radio" name={name} value={value} checked={theme === value} onChange={() => setTheme(value)} onClick={(e) => e.detail > 0 && onPick?.()} className="absolute inset-0 cursor-pointer opacity-0" />
            <Icon className="size-4 shrink-0" aria-hidden="true" />
            {tr(label)}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function ThemeMenu() {
  return (
    <HeaderMenu
      data-theme-button
      label={tr("Cambiar apariencia: claro, oscuro o sistema")}
      title={tr("Apariencia")}
      className="site-header__theme"
      width="w-44"
      button={
        // The icon depends on the class of the page, never on JavaScript: it is right from the first paint.
        <>
          <Sun className="size-[18px] dark:hidden" aria-hidden="true" />
          <Moon className="hidden size-[18px] dark:block" aria-hidden="true" />
        </>
      }
    >
      {(close) => <ThemeOptions stacked onPick={close} />}
    </HeaderMenu>
  );
}
