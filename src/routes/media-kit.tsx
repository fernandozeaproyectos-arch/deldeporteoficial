import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/media-kit")({
  beforeLoad: () => {
    throw redirect({ to: "/mediakit" });
  },
});
