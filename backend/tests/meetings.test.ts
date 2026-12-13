import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../src/app.js";

describe("предстоящие встречи", () => {
  let app: ReturnType<typeof buildApp>;
  let baseUrl: string;

  beforeEach(async () => {
    app = buildApp({ logger: false });
    await app.listen({ port: 0, host: "127.0.0.1" });
    const address = app.server.address();
    if (typeof address === "string" || address === null) {
      throw new Error("expected a TCP address");
    }
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterEach(async () => {
    await app.close();
    vi.useRealTimers();
  });

  async function createEventType(body: Record<string, unknown>): Promise<void> {
    const response = await fetch(`${baseUrl}/api/event-types`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    expect(response.status).toBe(201);
  }

  async function postBooking(body: Record<string, unknown>): Promise<void> {
    const response = await fetch(`${baseUrl}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    expect(response.status).toBe(201);
  }

  function freezeAt(iso: string) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(iso));
  }

  async function fetchMeetings(): Promise<unknown[]> {
    const response = await fetch(`${baseUrl}/api/meetings`);
    expect(response.status).toBe(200);
    return (await response.json()) as unknown[];
  }

  it("показывает предстоящие встречи всех типов событий", async () => {
    await createEventType({
      id: "intro-call",
      name: "Знакомство",
      description: "Первый созвон, чтобы познакомиться",
      durationMinutes: 30,
    });
    await createEventType({
      id: "deep-dive",
      name: "Разбор",
      description: "Долгий звонок на полтора часа",
      durationMinutes: 90,
    });
    freezeAt("2026-12-13T08:00:00+03:00");

    await postBooking({
      eventTypeId: "intro-call",
      startAt: "2026-12-14T10:00:00+03:00",
      guestName: "Роман",
      comment: "Хочу обсудить проект",
    });
    await postBooking({
      eventTypeId: "deep-dive",
      startAt: "2026-12-15T09:00:00+03:00",
      guestName: "Мария",
    });

    const meetings = await fetchMeetings();
    expect(meetings).toHaveLength(2);
    expect(meetings).toEqual(
      expect.arrayContaining([
        {
          eventTypeId: "intro-call",
          eventTypeName: "Знакомство",
          startAt: "2026-12-14T10:00:00+03:00",
          guestName: "Роман",
          comment: "Хочу обсудить проект",
        },
        {
          eventTypeId: "deep-dive",
          eventTypeName: "Разбор",
          startAt: "2026-12-15T09:00:00+03:00",
          guestName: "Мария",
        },
      ]),
    );
  });

  it("сортирует встречи по возрастанию начала", async () => {
    await createEventType({
      id: "intro-call",
      name: "Знакомство",
      description: "Первый созвон, чтобы познакомиться",
      durationMinutes: 30,
    });
    await createEventType({
      id: "deep-dive",
      name: "Разбор",
      description: "Долгий звонок на полтора часа",
      durationMinutes: 90,
    });
    freezeAt("2026-12-13T08:00:00+03:00");

    // Брони создаются в обратном хронологическом порядке.
    await postBooking({
      eventTypeId: "deep-dive",
      startAt: "2026-12-15T09:00:00+03:00",
      guestName: "Мария",
    });
    await postBooking({
      eventTypeId: "intro-call",
      startAt: "2026-12-14T10:00:00+03:00",
      guestName: "Роман",
    });

    const meetings = await fetchMeetings();
    expect(meetings).toEqual([
      {
        eventTypeId: "intro-call",
        eventTypeName: "Знакомство",
        startAt: "2026-12-14T10:00:00+03:00",
        guestName: "Роман",
      },
      {
        eventTypeId: "deep-dive",
        eventTypeName: "Разбор",
        startAt: "2026-12-15T09:00:00+03:00",
        guestName: "Мария",
      },
    ]);
  });

  it("включает встречу, которая идёт прямо сейчас", async () => {
    await createEventType({
      id: "intro-call",
      name: "Знакомство",
      description: "Первый созвон, чтобы познакомиться",
      durationMinutes: 30,
    });
    freezeAt("2026-12-13T08:00:00+03:00");

    await postBooking({
      eventTypeId: "intro-call",
      startAt: "2026-12-14T10:00:00+03:00",
      guestName: "Роман",
    });

    // Перемотка внутрь брони: 10:00–10:30, сейчас 10:15 — встреча идёт.
    freezeAt("2026-12-14T10:15:00+03:00");

    const meetings = await fetchMeetings();
    expect(meetings).toEqual([
      {
        eventTypeId: "intro-call",
        eventTypeName: "Знакомство",
        startAt: "2026-12-14T10:00:00+03:00",
        guestName: "Роман",
      },
    ]);
  });

  it("убирает закончившиеся встречи после перемотки времени", async () => {
    await createEventType({
      id: "intro-call",
      name: "Знакомство",
      description: "Первый созвон, чтобы познакомиться",
      durationMinutes: 30,
    });
    freezeAt("2026-12-13T08:00:00+03:00");

    await postBooking({
      eventTypeId: "intro-call",
      startAt: "2026-12-14T09:00:00+03:00",
      guestName: "Роман",
    });
    await postBooking({
      eventTypeId: "intro-call",
      startAt: "2026-12-14T10:00:00+03:00",
      guestName: "Мария",
    });

    // Ровно в момент окончания первой (09:30) она уже закончилась,
    // вторая (10:00–10:30) ещё предстоит.
    freezeAt("2026-12-14T09:30:00+03:00");
    const afterFirst = await fetchMeetings();
    expect(afterFirst).toEqual([
      {
        eventTypeId: "intro-call",
        eventTypeName: "Знакомство",
        startAt: "2026-12-14T10:00:00+03:00",
        guestName: "Мария",
      },
    ]);

    // К 10:30 закончилась и вторая — список пуст.
    freezeAt("2026-12-14T10:30:00+03:00");
    const afterSecond = await fetchMeetings();
    expect(afterSecond).toEqual([]);
  });
});
