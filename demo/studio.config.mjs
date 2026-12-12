// Separate entrypoint. Never load application environment variables or server functions.
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwind from "@tailwindcss/vite";
const local = (path) => fileURLToPath(new URL(path, import.meta.url));
export default defineConfig({
  root: local("."),
  build: { rollupOptions: { input: local("studio.html") } },
  envDir: false,
  plugins: [react(), tailwind()],
  resolve: {
    alias: [
      { find: /^@\/lib\/dispatch-upload$/, replacement: local("mock.tsx") },
      { find: /^@\/lib\/(bureau|photos)\.functions$/, replacement: local("mock.tsx") },
      { find: /^\.\/Site(Header|Footer)$/, replacement: local("mock.tsx") },
      { find: "@", replacement: local("../src") },
    ],
  },
});
