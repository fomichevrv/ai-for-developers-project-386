import path from "node:path";
import Fastify, { type FastifyError, type FastifyInstance } from "fastify";
import openapiGlue from "@platformatic/fastify-openapi-glue";
import { Service } from "./service.js";
import { validationErrorMessage } from "./validation-messages.js";

const specification = path.resolve(import.meta.dirname, "../../contract/openapi.yaml");

export function buildApp(opts: { logger?: boolean } = {}): FastifyInstance {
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

  return app;
}
