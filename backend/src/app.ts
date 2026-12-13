import path from "node:path";
import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import fastifyStatic from "@fastify/static";
import openapiGlue from "@platformatic/fastify-openapi-glue";
import { Service } from "./service.js";
import { validationErrorMessage } from "./validation-messages.js";

const specification = path.resolve(import.meta.dirname, "../../contract/openapi.yaml");

export function buildApp(opts: { logger?: boolean; frontendDist?: string } = {}): FastifyInstance {
  const app = Fastify({ logger: opts.logger ?? true });

  // Schema validation failures come from AJV with English messages;
  // the API answers with human-readable Russian text instead.
  app.setErrorHandler<FastifyError>((error, _request, reply) => {
    const status = error.statusCode ?? 500;
    const [first] = error.validation ?? [];
    const message = first
      ? validationErrorMessage(first)
      : status >= 500
        ? "Внутренняя ошибка сервера."
        : "Некорректный запрос.";
    reply.code(status).send({ message });
  });

  // Routes and validation schemas are generated from the OpenAPI spec.
  app.register(openapiGlue, {
    specification,
    serviceHandlers: new Service(),
  });

  // In the Docker image the backend also serves the built frontend.
  if (opts.frontendDist) {
    const dist = path.resolve(opts.frontendDist);
    app.register(fastifyStatic, {
      root: dist,
      wildcard: false,
    });
    // Direct links to client-side routes (e.g. /booking) serve the SPA shell;
    // unknown API routes keep answering JSON, not the SPA shell.
    app.setNotFoundHandler((request, reply) => {
      const isApiRoute = request.raw.url?.startsWith("/api") ?? false;
      const canServeHtml = request.method === "GET" || request.method === "HEAD";
      if (!isApiRoute && canServeHtml) {
        reply.code(200).sendFile("index.html");
        return;
      }
      reply.code(404).send({ message: "Не найдено." });
    });
  }

  return app;
}
