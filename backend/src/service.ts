import type { FastifyReply } from "fastify";

/**
 * Handlers for the operations of the OpenAPI contract.
 *
 * fastify-openapi-glue wires every route from `contract/openapi.yaml`
 * to the method matching the operationId.
 */
export interface EventType {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
}

interface ErrorBody {
  message: string;
}

export class Service {
  private readonly eventTypes = new Map<string, EventType>();

  health(): { status: "ok" } {
    return { status: "ok" };
  }

  createEventType(req: { body: EventType }, reply: FastifyReply): EventType | ErrorBody {
    if (this.eventTypes.has(req.body.id)) {
      reply.code(409);
      return { message: "Тип события с таким идентификатором уже существует." };
    }
    const created: EventType = { ...req.body };
    this.eventTypes.set(created.id, created);
    reply.code(201);
    return created;
  }

  listEventTypes(): EventType[] {
    return [...this.eventTypes.values()];
  }
}
