import "@typespec/rest";
import "@typespec/openapi3";
import "@typespec/openapi";

using TypeSpec.Http;
using TypeSpec.OpenAPI;

@service(#{ title: "Call Calendar API" })
namespace CallCalendar;

model HealthStatus {
  status: "ok";
}

model ErrorBody {
  message: string;
}

model EventType {
  @pattern("^[a-z0-9-]{1,40}$")
  id: string;
  @minLength(1)
  @maxLength(100)
  name: string;
  @minLength(1)
  @maxLength(500)
  description: string;
  @minValue(5)
  @maxValue(120)
  durationMinutes: int32;
}

@error
model BadRequestError {
  @statusCode
  statusCode: 400;
  @body
  body: ErrorBody;
}

@error
model ConflictError {
  @statusCode
  statusCode: 409;
  @body
  body: ErrorBody;
}

@error
model NotFoundError {
  @statusCode
  statusCode: 404;
  @body
  body: ErrorBody;
}

@friendlyName("slot-start")
scalar SlotStart extends utcDateTime;

model EventTypeCreated {
  @statusCode
  statusCode: 201;
  @body
  body: EventType;
}

@route("/api")
interface Api {
  @operationId("health")
  @route("/health")
  @get
  health(): HealthStatus;

  @operationId("createEventType")
  @route("/event-types")
  @post
  createEventType(@body body: EventType): EventTypeCreated | BadRequestError | ConflictError;

  @operationId("listEventTypes")
  @route("/event-types")
  @get
  listEventTypes(): EventType[];

  // GET /api/event-types/{id}/slots -> 200 SlotStart[] | 404
  @operationId("listSlots")
  @route("/event-types/{id}/slots")
  @get
  listSlots(@path id: string): SlotStart[] | NotFoundError;
}
