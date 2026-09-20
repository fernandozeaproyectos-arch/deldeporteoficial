import { createFileRoute } from "@tanstack/react-router";
import { fetchAndSummarize } from "@/lib/article-extractor.server";

export const Route = createFileRoute("/api/public/hooks/probe-tmp")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const url = new URL(request.url).searchParams.get("url")!;
        let status = 0;
        let len = 0;
        try {
          const r = await fetch(url, {
            redirect: "follow",
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
              Accept: "text/html,application/xhtml+xml",
            },
          });
          status = r.status;
          len = (await r.text()).length;
        } catch (e) {
          return Response.json({ error: String(e) });
        }
        const s = await fetchAndSummarize(url, { minParagraphs: 2, maxParagraphs: 8 });
        return Response.json({ status, len, paragraphs: s?.paragraphs.length ?? null });
      },
    },
  },
});
