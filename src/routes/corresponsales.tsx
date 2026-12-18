import { createFileRoute } from "@tanstack/react-router";
import { BureauPage, bureauHead, loadPage } from "@/components/Bureau";
export const Route = createFileRoute("/corresponsales")({
  loader: ({ params }) => loadPage(),
  head: ({ loaderData }) => bureauHead(loaderData),
  component: () => <BureauPage {...Route.useLoaderData()} />,
});
