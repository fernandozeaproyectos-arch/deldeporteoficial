import { createFileRoute, redirect } from "@tanstack/react-router";

/** Players are found through their club or the search box, both in /clubes. */
export const Route = createFileRoute("/jugadores/")({ beforeLoad: () => { throw redirect({ to: "/clubes", statusCode: 301 }); } });
