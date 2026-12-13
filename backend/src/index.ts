import { buildApp } from "./app.js";

const port = Number(process.env.BACKEND_PORT ?? 3000);

// The Docker image sets FRONTEND_DIST to the built frontend; unset in dev.
const app = buildApp({ frontendDist: process.env.FRONTEND_DIST });
await app.listen({ port, host: "0.0.0.0" });
