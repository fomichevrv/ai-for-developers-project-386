/**
 * Handlers for the operations of the OpenAPI contract.
 *
 * fastify-openapi-glue wires every route from `contract/openapi.yaml`
 * to the method matching the operationId.
 */
export class Service {
  health(): { status: "ok" } {
    return { status: "ok" };
  }
}
