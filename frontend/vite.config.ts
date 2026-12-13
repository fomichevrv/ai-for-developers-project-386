import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// The /api proxy target follows the backend: mise sets BACKEND_PORT=3000
// for the dev daemons, and the e2e run (playwright.config.ts) overrides it
// to 3210, so the e2e stack never fights with running dev servers.
const backendPort = process.env.BACKEND_PORT ?? "3000";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": `http://localhost:${backendPort}`,
    },
  },
  // `vite preview` serves the built bundle for the browser e2e run
  // (playwright.config.ts). The /api proxy is inherited from `server.proxy`
  // and keeps the BACKEND_PORT of the environment, so the production build
  // talks to the same backend as the surrounding run; only the port is
  // pinned here.
  preview: {
    port: 4173,
    strictPort: true,
  },
  test: {
    environment: "happy-dom",
    setupFiles: ["./tests/setup.ts"],
  },
});
