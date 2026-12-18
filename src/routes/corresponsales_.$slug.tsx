import { createFileRoute } from "@tanstack/react-router";
import { BureauPage, bureauHead, loadPage } from "@/components/Bureau";
export const Route = createFileRoute("/corresponsales_/$slug")({
  loader: ({ params }) => loadPage(params.slug),
  head: ({ loaderData }) => bureauHead(loaderData),
  component: () => <BureauPage {...Route.useLoaderData()} />,
});
