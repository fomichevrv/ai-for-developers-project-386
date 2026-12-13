import type { FastifySchemaValidationError } from "fastify";

/**
 * Maps an AJV validation failure to a human-readable Russian message.
 *
 * Fastify compiles request schemas from the OpenAPI spec, so the field
 * names here mirror the models of `contract/main.tsp`.
 */

const fieldLabels: Record<string, string> = {
  id: "идентификатор",
  name: "название",
  description: "описание",
  durationMinutes: "длительность",
  eventTypeId: "тип события",
  startAt: "время начала",
  guestName: "имя",
  comment: "комментарий",
};

function fieldName(error: FastifySchemaValidationError): string {
  if (error.keyword === "required") {
    const missing = error.params.missingProperty;
    return typeof missing === "string" ? missing : "";
  }
  return error.instancePath.replace(/^\//, "");
}

function fieldLabel(field: string): string {
  return fieldLabels[field] ?? field;
}

export function validationErrorMessage(error: FastifySchemaValidationError): string {
  const field = fieldName(error);
  const label = fieldLabel(field);

  if (field === "id" && error.keyword === "pattern") {
    return "Идентификатор может содержать только строчные латинские буквы, цифры и дефисы, длина от 1 до 40 символов.";
  }
  if (field === "name" && (error.keyword === "minLength" || error.keyword === "maxLength")) {
    return "Название должно содержать от 1 до 100 символов.";
  }
  if (field === "description" && (error.keyword === "minLength" || error.keyword === "maxLength")) {
    return "Описание должно содержать от 1 до 500 символов.";
  }
  if (
    field === "durationMinutes" &&
    ["type", "minimum", "maximum", "exclusiveMinimum", "exclusiveMaximum", "multipleOf"].includes(
      error.keyword,
    )
  ) {
    return "Длительность должна быть целым числом минут от 5 до 120.";
  }
  if (field === "guestName" && (error.keyword === "minLength" || error.keyword === "maxLength")) {
    return "Имя должно содержать от 1 до 100 символов.";
  }
  if (field === "comment" && error.keyword === "maxLength") {
    return "Комментарий должен содержать до 500 символов.";
  }
  if (field === "startAt" && ["format", "type"].includes(error.keyword)) {
    return "Время начала должно быть датой и временем в формате ISO 8601.";
  }
  if (error.keyword === "required") {
    return `Заполните поле «${label}».`;
  }
  return `Некорректное значение поля «${label}».`;
}
