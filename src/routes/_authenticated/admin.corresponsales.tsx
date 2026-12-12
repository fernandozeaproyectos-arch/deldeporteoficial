import { createFileRoute } from "@tanstack/react-router";
import { Newsroom } from "@/components/Newsroom";
export const Route = createFileRoute("/_authenticated/admin/corresponsales")({
  component: () => <Newsroom staff />,
});
