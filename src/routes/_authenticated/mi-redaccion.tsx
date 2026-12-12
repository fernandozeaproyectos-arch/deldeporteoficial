import { createFileRoute } from "@tanstack/react-router";
import { Newsroom } from "@/components/Newsroom";
export const Route = createFileRoute("/_authenticated/mi-redaccion")({
  head: () => ({
    meta: [{ title: "Mi redacción · DelDeporte" }, { name: "robots", content: "noindex,nofollow" }],
  }),
  component: () => <Newsroom />,
});
