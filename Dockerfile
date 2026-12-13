# syntax=docker/dockerfile:1

# The image is assembled in two stages: the build stage installs the whole
# workspace, builds the frontend and prunes the backend into /out; the runtime
# stage carries only the backend runtime, the OpenAPI contract and the built
# frontend. The app is a single process: Fastify serves the API under /api and
# the built frontend everywhere else (FRONTEND_DIST switches this on).
FROM node:24-alpine AS build
WORKDIR /repo

# pnpm is pinned by the root packageManager field; corepack picks it up.
RUN corepack enable

# Manifests first: the install layer stays cached while sources change.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY backend/package.json backend/package.json
COPY contract/package.json contract/package.json
COPY frontend/package.json frontend/package.json
RUN pnpm install --frozen-lockfile

COPY backend backend
COPY contract contract
COPY frontend frontend

RUN pnpm --dir frontend run build
# An isolated, pruned backend runtime: src plus production node_modules.
RUN pnpm --filter @call-calendar/backend deploy --prod /out

FROM node:24-alpine
ENV NODE_ENV=production \
    FRONTEND_DIST=/app/frontend/dist
WORKDIR /app
COPY --from=build /out backend
# The backend reads the contract relative to its sources: ../.. from
# backend/src resolves to /app, so the spec lands in /app/contract.
COPY --from=build /repo/contract/openapi.yaml contract/openapi.yaml
COPY --from=build /repo/frontend/dist frontend/dist

# `node --import tsx` resolves the loader from node_modules, so the working
# directory must be the backend package itself.
WORKDIR /app/backend
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT ?? process.env.BACKEND_PORT ?? 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"
CMD ["node", "--import", "tsx", "src/index.ts"]
