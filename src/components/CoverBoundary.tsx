import { useState, useCallback, type ReactNode } from "react";
import { CoverUnavailableContext } from "@/lib/cover-context";
/** An unrecoverable image must not leave a grey article-sized placeholder. */
export function CoverBoundary({
  children, fallback = null, onUnavailable,
}: { children: ReactNode; fallback?: ReactNode; onUnavailable?: () => void }) {
  const [unavailable, setUnavailable] = useState(false);
  const hide = useCallback(() => {
    setUnavailable(true);
    onUnavailable?.();
  }, [onUnavailable]);
  if (unavailable) return fallback;
  return (
    <CoverUnavailableContext.Provider value={hide}>{children}</CoverUnavailableContext.Provider>
  );
}
