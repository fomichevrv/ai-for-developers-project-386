import type { FastifyReply } from "fastify";

import { formatMoscowIso, freeSlotStarts, overlapsAny } from "./slots.js";

const MS_PER_MINUTE = 60_000;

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

interface CreateBookingRequest {
  eventTypeId: string;
  startAt: string;
  guestName: string;
  comment?: string;
}

/** Booking as it appears in API responses, with ISO times in Europe/Moscow. */
interface BookingResponse {
  id: string;
  eventTypeId: string;
  startAt: string;
  endAt: string;
  guestName: string;
  comment?: string;
}

/** Upcoming meeting: a booking of any event type, with the type resolved by id. */
interface MeetingResponse {
  eventTypeId: string;
  eventTypeName: string;
  startAt: string;
  guestName: string;
  comment?: string;
}

/**
 * Stored booking: epoch interval plus guest data. The booking id is
 * system-generated; the createBooking operation fills the store over
 * the API, and the slot grid consults it so that booked intervals
 * never show up as free.
 */
interface StoredBooking {
  id: string;
  eventTypeId: string;
  startAt: number;
  endAt: number;
  guestName: string;
  comment?: string;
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
    const busy = [...this.bookings.values()];
    return freeSlotStarts(now, type.durationMinutes, busy).map(formatMoscowIso);
  }

  createBooking(
    req: { body: CreateBookingRequest },
    reply: FastifyReply,
  ): BookingResponse | ErrorBody {
    const type = this.eventTypes.get(req.body.eventTypeId);
    if (type === undefined) {
      reply.code(404);
      return { message: "Тип события не найден." };
    }
    const startAt = Date.parse(req.body.startAt);
    // Grid membership covers every start rule at once: working hours, step
    // alignment, the end-by-18:00 bound, the 14-day window and "not started
    // yet". Free starts are computed without busy intervals on purpose: a
    // taken slot is a 409 conflict, not a malformed start.
    const gridStarts = freeSlotStarts(Date.now(), type.durationMinutes, []);
    if (Number.isNaN(startAt) || !gridStarts.includes(startAt)) {
      reply.code(400);
      return {
        message: "Старт вне сетки слотов или окна записи. Выберите другой слот из календаря.",
      };
    }
    const endAt = startAt + type.durationMinutes * MS_PER_MINUTE;
    // Atomic check-and-set: everything from the overlap check to
    // bookings.set below is synchronous — no await — so with Node's single
    // thread two concurrent requests for the same slot can never both pass.
    if (overlapsAny(startAt, endAt, [...this.bookings.values()])) {
      reply.code(409);
      return { message: "Это время уже занято. Выберите другой слот." };
    }
    const id = crypto.randomUUID();
    const comment = req.body.comment === "" ? undefined : req.body.comment;
    this.bookings.set(id, {
      id,
      eventTypeId: type.id,
      startAt,
      endAt,
      guestName: req.body.guestName,
      comment,
    });
    reply.code(201);
    const booking: BookingResponse = {
      id,
      eventTypeId: type.id,
      startAt: formatMoscowIso(startAt),
      endAt: formatMoscowIso(endAt),
      guestName: req.body.guestName,
    };
    if (comment !== undefined) {
      booking.comment = comment;
    }
    return booking;
  }

  /**
   * Upcoming meetings: bookings of every event type whose end is strictly
   * later than the current moment — an ongoing meeting stays in the list,
   * a finished one drops out.
   */
  listMeetings(): MeetingResponse[] {
    const now = Date.now();
    return [...this.bookings.values()]
      .filter((booking) => booking.endAt > now)
      .sort((left, right) => left.startAt - right.startAt)
      .map((booking) => {
        // Event types are never deleted, so the lookup always succeeds;
        // the id fallback keeps the row honest if that ever changes.
        const meeting: MeetingResponse = {
          eventTypeId: booking.eventTypeId,
          eventTypeName: this.eventTypes.get(booking.eventTypeId)?.name ?? booking.eventTypeId,
          startAt: formatMoscowIso(booking.startAt),
          guestName: booking.guestName,
        };
        if (booking.comment !== undefined) {
          meeting.comment = booking.comment;
        }
        return meeting;
      });
  }
}
