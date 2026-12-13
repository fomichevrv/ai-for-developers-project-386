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

@route("/api")
interface Api {
  @operationId("health")
  @route("/health")
  @get
  health(): HealthStatus;
}
