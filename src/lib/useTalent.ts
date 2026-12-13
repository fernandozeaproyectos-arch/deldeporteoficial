import { getTalentSettings } from "@/lib/talent.functions";
import { useQuery } from "@tanstack/react-query";
export function useTalent() {
  return useQuery({
    queryKey: ["talent-settings"],
    queryFn: () => getTalentSettings(),
    enabled: typeof window !== "undefined",
    retry: false,
    staleTime: 30000,
    refetchOnWindowFocus: true,
  });
}
