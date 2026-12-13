import type { FastifyReply } from "fastify";

import { formatMoscowIso, freeSlotStarts } from "./slots.js";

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

/**
 * Stored booking. The createBooking operation (ticket #6) will fill the
 * store over the API; the slot grid already consults it so that booked
 * intervals never show up as free.
 */
interface StoredBooking {
  id: string;
  eventTypeId: string;
  startAt: number;
  endAt: number;
}

export class Service {
  private readonly eventTypes = new Map<string, EventType>();
  private readonly bookings = new Map<string, StoredBooking>();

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

  listSlots(req: { params: { id: string } }, reply: FastifyReply): string[] | ErrorBody {
    const type = this.eventTypes.get(req.params.id);
    if (!type) {
      reply.code(404);
      return { message: "Тип события не найден." };
    }
    const now = Date.now();
    const busy = [...this.bookings.values()].map((booking) => ({
      startAt: booking.startAt,
      endAt: booking.endAt,
    }));
    return freeSlotStarts(now, type.durationMinutes, busy).map(formatMoscowIso);
  }
}
