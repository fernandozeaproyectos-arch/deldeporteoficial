import { useEffect, useId, useRef, useState, type ReactNode } from "react";

/** Botón del encabezado con un panel pequeño: cierra con Escape, al elegir o al salir. */
export function HeaderMenu({ label, title, className, width, wide = false, button: face, children, ...data }: {
  label: string; title: string; className: string; width: string; /** El panel se alinea con la fila completa, no con el botón. */ wide?: boolean; button: ReactNode; children: (close: () => void) => ReactNode;
  [key: `data-${string}`]: string | boolean;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null), button = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    box.current?.querySelector<HTMLElement>("input:checked, [aria-current]")?.focus();
    const outside = (e: Event) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape" && e.key !== "Enter") return;
      if (e.key === "Enter" && (e.target === button.current || e.target instanceof HTMLAnchorElement)) return;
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
    <div ref={box} className={wide ? "site-tool-menu" : "relative shrink-0"}>
      <button
        ref={button}
        type="button"
        {...data}
        aria-label={label}
        title={title}
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen((v) => !v)}
        className={`${className} ${wide ? "" : "inline-flex items-center justify-center rounded-full border border-border text-foreground hover:bg-secondary"} focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring`}
      >
        {face}
      </button>
      {open && (
        <div id={id} className={`absolute ${wide ? "right-2" : "right-0"} top-full z-50 mt-2 ${width} rounded-xl border border-border bg-popover p-3 text-popover-foreground shadow-elegant`}>
          {children(() => setOpen(false))}
        </div>
      )}
    </div>
  );
}
