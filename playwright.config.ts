import { defineConfig } from "@playwright/test";

// The backend port must stay in sync with `frontend/vite.config.ts`: its
// /api proxy target reads the same BACKEND_PORT env variable. 3210 keeps
// the e2e stack off the dev daemons' port 3000, so `mise run check` stays
// green even while dev servers are running. The frontend port is the
// `preview` port that serves the built bundle to the browser.
const BACKEND_PORT = 3210;
const FRONTEND_PORT = 4173;

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  use: {
    baseURL: `http://localhost:${FRONTEND_PORT}`,
  },
  // The whole live stack, no mocks: the real backend and the built
  // frontend served by `vite preview` with an /api proxy. Both servers
  // start fresh per run, so the in-memory store is always clean.
  webServer: [
    {
      command: `BACKEND_PORT=${BACKEND_PORT} pnpm --dir backend start`,
      url: `http://localhost:${BACKEND_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: `BACKEND_PORT=${BACKEND_PORT} pnpm --dir frontend run preview`,
      url: `http://localhost:${FRONTEND_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
