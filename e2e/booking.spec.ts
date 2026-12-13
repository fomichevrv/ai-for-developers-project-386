import { expect, test, type APIRequestContext } from "@playwright/test";

import { timeLabel } from "../frontend/src/lib/datetime";

const eventType = {
  id: "intro-call",
  name: "Знакомство",
  description: "Первый созвон, чтобы познакомиться и обсудить задачи",
  durationMinutes: "30",
};

const guestName = "Мария";
const guestComment = "Хочу обсудить проект";
const rivalName = "Владимир";
const conflictMessage = "Это время уже занято. Выберите другой слот.";

/**
 * First free slot of the booking window that starts more than a minute
 * from now. "Now" is real, so the scenario never depends on a hardcoded
 * time; the one-minute margin keeps the slot from crossing into the past
 * between this API read and the click in the calendar below.
 */
async function firstFreeSlot(request: APIRequestContext, typeId: string): Promise<string> {
  const response = await request.get(`/api/event-types/${typeId}/slots`);
  expect(response.status()).toBe(200);
  const starts = (await response.json()) as string[];
  const fresh = starts.find((start) => Date.parse(start) - Date.now() > 60_000);
  if (fresh === undefined) {
    throw new Error("no free slot further than a minute ahead in the booking window");
  }
  return fresh;
}

/** Books a slot straight through the API — a deterministic way to occupy it. */
async function bookSlotDirectly(request: APIRequestContext, startAt: string): Promise<void> {
  const response = await request.post("/api/bookings", {
    data: { eventTypeId: eventType.id, startAt, guestName: rivalName },
  });
  expect(response.status()).toBe(201);
}

test("guest books a call, sees the conflict, owner sees the booking", async ({
  context,
  request,
}) => {
  const ownerPage = await context.newPage();
  const guestPage = await context.newPage();

  // The owner publishes an event type through the admin UI.
  await ownerPage.goto("/admin/types");
  await ownerPage.getByLabel("Идентификатор").fill(eventType.id);
  await ownerPage.getByLabel("Название").fill(eventType.name);
  await ownerPage.getByLabel("Описание").fill(eventType.description);
  await ownerPage.getByLabel("Длительность в минутах").fill(eventType.durationMinutes);
  await ownerPage.getByRole("button", { name: "Создать тип" }).click();
  const publishedType = ownerPage.getByRole("listitem").filter({ hasText: eventType.name });
  await expect(publishedType).toBeVisible();
  await expect(publishedType).toContainText(eventType.description);

  // The guest picks the event type on the booking page.
  await guestPage.goto("/booking");
  await expect(guestPage.getByRole("heading", { name: "Выберите тип события" })).toBeVisible();
  await guestPage.getByRole("button", { name: new RegExp(eventType.name) }).click();
  await expect(guestPage.getByRole("heading", { name: "Свободные слоты" })).toBeVisible();

  // The guest books the first free slot of the calendar.
  const slot = await firstFreeSlot(request, eventType.id);
  const slotTime = timeLabel(slot);
  await guestPage.getByRole("button", { name: slotTime, exact: true }).first().click();
  await guestPage.getByLabel("Имя", { exact: true }).fill(guestName);
  await guestPage.getByLabel("Комментарий (необязательно)").fill(guestComment);
  await guestPage.getByRole("button", { name: "Записаться", exact: true }).click();

  const confirmation = guestPage
    .locator("section")
    .filter({ hasText: "Бронирование подтверждено" });
  await expect(confirmation).toBeVisible();
  await expect(confirmation).toContainText(eventType.name);
  await expect(confirmation).toContainText(slotTime);

  // Conflict: between the slot pick and the submit, the slot gets booked
  // through the API by someone else — the second booking of the same time
  // must show the conflict message.
  await guestPage.getByRole("button", { name: "Записаться ещё раз" }).click();
  const rivalSlot = await firstFreeSlot(request, eventType.id);
  const rivalSlotTime = timeLabel(rivalSlot);
  await guestPage.getByRole("button", { name: rivalSlotTime, exact: true }).first().click();
  await bookSlotDirectly(request, rivalSlot);
  await guestPage.getByLabel("Имя", { exact: true }).fill(guestName);
  await guestPage.getByRole("button", { name: "Записаться", exact: true }).click();
  await expect(guestPage.getByRole("alert")).toHaveText(conflictMessage);

  // The owner sees the guest's booking among the upcoming meetings.
  await ownerPage.goto("/admin/meetings");
  const bookingRow = ownerPage.getByRole("listitem").filter({ hasText: guestName });
  await expect(bookingRow).toBeVisible();
  await expect(bookingRow).toContainText(eventType.name);
  await expect(bookingRow).toContainText(slotTime);
  await expect(bookingRow).toContainText(guestComment);
});
