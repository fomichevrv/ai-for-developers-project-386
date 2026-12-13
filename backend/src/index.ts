import { buildApp } from "./app.js";

// PORT wins: deploys (Render) and the project checker both set it.
// BACKEND_PORT stays for the dev daemons and the e2e stack (vite proxy,
// playwright) so their ports never collide with the dev servers.
const port = Number(process.env.PORT ?? process.env.BACKEND_PORT ?? 3000);

// The Docker image sets FRONTEND_DIST to the built frontend; unset in dev.
const app = buildApp({ frontendDist: process.env.FRONTEND_DIST });
await app.listen({ port, host: "0.0.0.0" });
