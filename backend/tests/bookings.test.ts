import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { buildApp } from "../src/app.js";

describe("бронирование", () => {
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

  function postBooking(body: Record<string, unknown>): Promise<Response> {
    return fetch(`${baseUrl}/api/bookings`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  function freezeAt(iso: string) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(iso));
  }

  async function fetchSlotStarts(id: string): Promise<string[]> {
    const response = await fetch(`${baseUrl}/api/event-types/${id}/slots`);
    expect(response.status).toBe(200);
    return (await response.json()) as string[];
  }

  it("создаёт бронь и возвращает её с кодом 201", async () => {
    await createEventType({
      id: "intro-call",
      name: "Знакомство",
      description: "Первый созвон, чтобы познакомиться",
      durationMinutes: 30,
    });
    freezeAt("2026-12-13T08:00:00+03:00");

    const response = await postBooking({
      eventTypeId: "intro-call",
      startAt: "2026-12-14T10:00:00+03:00",
      guestName: "Роман",
      comment: "Хочу обсудить проект",
    });

    expect(response.status).toBe(201);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(body.eventTypeId).toBe("intro-call");
    expect(body.startAt).toBe("2026-12-14T10:00:00+03:00");
    expect(body.endAt).toBe("2026-12-14T10:30:00+03:00");
    expect(body.guestName).toBe("Роман");
    expect(body.comment).toBe("Хочу обсудить проект");
  });

  it("сохраняет бронь без комментария, опуская поле в ответе", async () => {
    await createEventType({
      id: "intro-call",
      name: "Знакомство",
      description: "Первый созвон, чтобы познакомиться",
      durationMinutes: 30,
    });
    freezeAt("2026-12-13T08:00:00+03:00");

    const response = await postBooking({
      eventTypeId: "intro-call",
      startAt: "2026-12-14T10:00:00+03:00",
      guestName: "Роман",
    });

    expect(response.status).toBe(201);
    const body = (await response.json()) as Record<string, unknown>;
    expect(body.comment).toBeUndefined();
  });

  it("отвечает 404 на бронь с несуществующим типом события", async () => {
    freezeAt("2026-12-13T08:00:00+03:00");

    const response = await postBooking({
      eventTypeId: "no-such-type",
      startAt: "2026-12-14T10:00:00+03:00",
      guestName: "Роман",
    });

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ message: "Тип события не найден." });
  });

  it("отвечает 400, когда старт вне сетки слотов или окна записи", async () => {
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
    freezeAt("2026-12-13T10:00:00+03:00");

    const cases = [
      // Не попадает в шаг сетки 30-минутного типа.
      { eventTypeId: "intro-call", startAt: "2026-12-14T10:15:00+03:00" },
      // Слот заканчивается позже 18:00 — такого старта в сетке нет.
      { eventTypeId: "deep-dive", startAt: "2026-12-14T17:00:00+03:00" },
      // Вне окна записи: 15-й календарный день.
      { eventTypeId: "intro-call", startAt: "2026-12-28T09:00:00+03:00" },
      // Начавшиеся слоты сегодняшнего дня недоступны.
      { eventTypeId: "intro-call", startAt: "2026-12-13T09:30:00+03:00" },
    ];
    for (const { eventTypeId, startAt } of cases) {
      const response = await postBooking({ eventTypeId, startAt, guestName: "Роман" });

      expect(response.status, `startAt: ${startAt}`).toBe(400);
      expect(await response.json(), `startAt: ${startAt}`).toEqual({
        message: "Старт вне сетки слотов или окна записи. Выберите другой слот из календаря.",
      });
    }
  });

  it("отвечает 409, когда время уже занято другой бронью", async () => {
    await createEventType({
      id: "intro-call",
      name: "Знакомство",
      description: "Первый созвон, чтобы познакомиться",
      durationMinutes: 30,
    });
    freezeAt("2026-12-13T08:00:00+03:00");

    const first = await postBooking({
      eventTypeId: "intro-call",
      startAt: "2026-12-14T10:00:00+03:00",
      guestName: "Роман",
    });
    expect(first.status).toBe(201);

    const second = await postBooking({
      eventTypeId: "intro-call",
      startAt: "2026-12-14T10:00:00+03:00",
      guestName: "Мария",
    });

    expect(second.status).toBe(409);
    expect(await second.json()).toEqual({
      message: "Это время уже занято. Выберите другой слот.",
    });
  });

  it("при гонке двух одновременных запросов на один слот создаёт ровно одну бронь", async () => {
    await createEventType({
      id: "race-call",
      name: "Гонка",
      description: "Тридцатиминутный звонок для проверки одновременных запросов",
      durationMinutes: 30,
    });
    freezeAt("2026-12-13T08:00:00+03:00");

    // Promise.all отправляет оба запроса до первого await: они действительно
    // в полёте одновременно, сервер принимает их параллельно.
    const [first, second] = await Promise.all([
      postBooking({
        eventTypeId: "race-call",
        startAt: "2026-12-14T10:00:00+03:00",
        guestName: "Роман",
      }),
      postBooking({
        eventTypeId: "race-call",
        startAt: "2026-12-14T10:00:00+03:00",
        guestName: "Мария",
      }),
    ]);

    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([201, 409]);

    const [winner, loser] = first.status === 201 ? [first, second] : [second, first];
    const created = (await winner.json()) as Record<string, unknown>;
    expect(created.id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/);
    expect(await loser.json()).toEqual({
      message: "Это время уже занято. Выберите другой слот.",
    });

    // Ровно одна бронь: слот исчез из сетки свободных, соседние на месте.
    const starts = await fetchSlotStarts("race-call");
    expect(starts).not.toContain("2026-12-14T10:00:00+03:00");
    expect(starts).toContain("2026-12-14T09:30:00+03:00");
    expect(starts).toContain("2026-12-14T10:30:00+03:00");
  });

  it("разрешает стык: начало ровно в момент окончания другой брони", async () => {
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

    const first = await postBooking({
      eventTypeId: "intro-call",
      startAt: "2026-12-14T10:00:00+03:00",
      guestName: "Роман",
    });
    expect(first.status).toBe(201);

    const second = await postBooking({
      eventTypeId: "intro-call",
      startAt: "2026-12-14T10:30:00+03:00",
      guestName: "Мария",
    });

    expect(second.status).toBe(201);
  });

  it("отвергает пересечение броней разных типов событий", async () => {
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

    const short = await postBooking({
      eventTypeId: "intro-call",
      startAt: "2026-12-14T10:00:00+03:00",
      guestName: "Роман",
    });
    expect(short.status).toBe(201);

    // 90-минутный слот 09:00–10:30 накрывает бронь 10:00–10:30 — конфликт.
    const overlapping = await postBooking({
      eventTypeId: "deep-dive",
      startAt: "2026-12-14T09:00:00+03:00",
      guestName: "Мария",
    });

    expect(overlapping.status).toBe(409);
    expect(await overlapping.json()).toEqual({
      message: "Это время уже занято. Выберите другой слот.",
    });
  });

  it("убирает забронированный слот из сетки свободных", async () => {
    await createEventType({
      id: "intro-call",
      name: "Знакомство",
      description: "Первый созвон, чтобы познакомиться",
      durationMinutes: 30,
    });
    freezeAt("2026-12-13T08:00:00+03:00");

    const response = await postBooking({
      eventTypeId: "intro-call",
      startAt: "2026-12-14T10:00:00+03:00",
      guestName: "Роман",
    });
    expect(response.status).toBe(201);

    const starts = await fetchSlotStarts("intro-call");
    expect(starts).not.toContain("2026-12-14T10:00:00+03:00");
    expect(starts).toContain("2026-12-14T09:30:00+03:00");
    expect(starts).toContain("2026-12-14T10:30:00+03:00");
  });

  it("валидирует имя гостя и комментарий", async () => {
    await createEventType({
      id: "intro-call",
      name: "Знакомство",
      description: "Первый созвон, чтобы познакомиться",
      durationMinutes: 30,
    });
    freezeAt("2026-12-13T08:00:00+03:00");
    const base = { eventTypeId: "intro-call", startAt: "2026-12-14T10:00:00+03:00" };

    const cases = [
      {
        body: { ...base, guestName: "" },
        expected: "Имя должно содержать от 1 до 100 символов.",
      },
      {
        body: { ...base, guestName: "н".repeat(101) },
        expected: "Имя должно содержать от 1 до 100 символов.",
      },
      {
        body: { ...base, guestName: "Роман", comment: "к".repeat(501) },
        expected: "Комментарий должен содержать до 500 символов.",
      },
      {
        body: { eventTypeId: "intro-call", startAt: "2026-12-14T10:00:00+03:00" },
        expected: "Заполните поле «имя».",
      },
      {
        body: { startAt: "2026-12-14T10:00:00+03:00", guestName: "Роман" },
        expected: "Заполните поле «тип события».",
      },
      {
        body: { eventTypeId: "intro-call", guestName: "Роман" },
        expected: "Заполните поле «время начала».",
      },
      {
        body: { ...base, guestName: "Роман", startAt: "not-a-date" },
        expected: "Время начала должно быть датой и временем в формате ISO 8601.",
      },
    ];
    for (const { body, expected } of cases) {
      const response = await postBooking(body);

      expect(response.status, `body: ${JSON.stringify(body).slice(0, 80)}`).toBe(400);
      expect(await response.json()).toEqual({ message: expected });
    }
  });

  it("принимает имя и комментарий на границах допустимой длины", async () => {
    await createEventType({
      id: "intro-call",
      name: "Знакомство",
      description: "Первый созвон, чтобы познакомиться",
      durationMinutes: 30,
    });
    freezeAt("2026-12-13T08:00:00+03:00");

    const boundary = await postBooking({
      eventTypeId: "intro-call",
      startAt: "2026-12-14T10:00:00+03:00",
      guestName: "н".repeat(100),
      comment: "к".repeat(500),
    });

    expect(boundary.status).toBe(201);
    const body = (await boundary.json()) as Record<string, unknown>;
    expect(body.guestName).toBe("н".repeat(100));
    expect(body.comment).toBe("к".repeat(500));
  });
});
