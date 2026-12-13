import path from "node:path";
import Fastify, { type FastifyInstance } from "fastify";
import openapiGlue from "@platformatic/fastify-openapi-glue";
import { Service } from "./service.js";

const specification = path.resolve(import.meta.dirname, "../../contract/openapi.yaml");

export function buildApp(opts: { logger?: boolean } = {}): FastifyInstance {
  const app = Fastify({ logger: opts.logger ?? true });

  // Routes and validation schemas are generated from the OpenAPI spec.
  app.register(openapiGlue, {
    specification,
    serviceHandlers: new Service(),
  });

  return app;
}
