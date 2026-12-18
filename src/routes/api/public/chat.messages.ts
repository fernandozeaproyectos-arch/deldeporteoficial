import { createFileRoute } from "@tanstack/react-router";
import {
  chatQuerySchema,
  publicApiFailure,
  publicApiJson,
  publicApiMethodNotAllowed,
  publicApiOptions,
  queryValues,
} from "@/lib/public-api";
import { listPublicChatMessages } from "@/lib/public-api.server";

export const Route = createFileRoute("/api/public/chat/messages")({
  server: {
    handlers: {
      OPTIONS: publicApiOptions,
      POST: publicApiMethodNotAllowed,
      PUT: publicApiMethodNotAllowed,
      PATCH: publicApiMethodNotAllowed,
      DELETE: publicApiMethodNotAllowed,
      GET: async ({ request }) => {
        try {
          const input = chatQuerySchema.parse(queryValues(new URL(request.url)));
          return publicApiJson(await listPublicChatMessages(input.limit), 200, 5);
        } catch (error) {
          return publicApiFailure(error, "chat-messages");
        }
      },
    },
  },
});
