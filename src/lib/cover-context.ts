import { createContext, useContext } from "react";
export const CoverUnavailableContext = createContext<(() => void) | undefined>(undefined);
export function useCoverUnavailable() {
  return useContext(CoverUnavailableContext);
}
