import { useState, useCallback, type ReactNode } from "react";
import { CoverUnavailableContext } from "@/lib/cover-context";
/** An unrecoverable image must not leave a grey article-sized placeholder. */
export function CoverBoundary({ children }: { children: ReactNode }) {
  const [unavailable, setUnavailable] = useState(false);
  const hide = useCallback(() => setUnavailable(true), []);
  if (unavailable) return null;
  return (
    <CoverUnavailableContext.Provider value={hide}>{children}</CoverUnavailableContext.Provider>
  );
}
