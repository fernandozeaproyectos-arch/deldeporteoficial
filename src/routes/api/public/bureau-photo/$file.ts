import { createFileRoute } from "@tanstack/react-router";
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { publicArtwork } from "@/lib/bureau-artwork.server";
export const Route = createFileRoute("/api/public/bureau-photo/$file")({
  server: { handlers: { GET: ({ params }) => publicArtwork(supabaseAdmin, params.file) } },
});
