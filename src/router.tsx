import { QueryClient, dehydrate, hydrate } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

export const getRouter = () => {
  const queryClient = new QueryClient();

  const router = createRouter({
    routeTree,
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
    // Los datos precargados en el servidor viajan al navegador para que el
    // primer render coincida con el HTML (evita el error de hidratación).
    dehydrate: () => ({ queryState: dehydrate(queryClient) as unknown as object }),
    hydrate: (dehydrated: { queryState: unknown }) => {
      hydrate(queryClient, dehydrated.queryState as ReturnType<typeof dehydrate>);
    },

  });

  return router;
};
