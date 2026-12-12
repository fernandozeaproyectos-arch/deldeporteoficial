import { createFileRoute } from "@tanstack/react-router";
import { BureauPage, bureauHead, loadPage } from "@/components/Bureau";
export const Route = createFileRoute("/proyectos/$slug")({
  loader: ({ params }) => loadPage(params.slug, true),
  head: ({ loaderData }) => bureauHead(loaderData),
  component: () => <BureauPage {...Route.useLoaderData()} />,
});
