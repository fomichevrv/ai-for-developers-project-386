import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { buildApp } from "../src/app.js";

describe("слот-сетка", () => {
  let app: ReturnType<typeof buildApp>;
  let baseUrl: string;

  beforeAll(async () => {
    app = buildApp({ logger: false });
    await app.listen({ port: 0, host: "127.0.0.1" });
    const address = app.server.address();
    if (typeof address === "string" || address === null) {
      throw new Error("expected a TCP address");
    }
    baseUrl = `http://127.0.0.1:${address.port}`;
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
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

  async function fetchSlotStarts(id: string): Promise<string[]> {
    const response = await fetch(`${baseUrl}/api/event-types/${id}/slots`);
    expect(response.status).toBe(200);
    return (await response.json()) as string[];
  }

  function freezeAt(iso: string) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(iso));
  }

  function startsOnDay(starts: string[], day: string): string[] {
    return starts.filter((iso) => iso.startsWith(`${day}T`));
  }

  it("отвечает 404 на запрос слотов несуществующего типа", async () => {
    const response = await fetch(`${baseUrl}/api/event-types/no-such-type/slots`);

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ message: "Тип события не найден." });
  });

  it("строит сегодняшние старты с 09:00 с шагом, равным длительности", async () => {
    await createEventType({
      id: "grid-30",
      name: "Полчаса",
      description: "Тридцатиминутный звонок",
      durationMinutes: 30,
    });
    // 2026-12-13 — воскресенье: рабочим считается каждый из семи дней недели.
    freezeAt("2026-12-13T08:00:00+03:00");

    const starts = await fetchSlotStarts("grid-30");

    expect(startsOnDay(starts, "2026-12-13")).toEqual([
      "2026-12-13T09:00:00+03:00",
      "2026-12-13T09:30:00+03:00",
      "2026-12-13T10:00:00+03:00",
      "2026-12-13T10:30:00+03:00",
      "2026-12-13T11:00:00+03:00",
      "2026-12-13T11:30:00+03:00",
      "2026-12-13T12:00:00+03:00",
      "2026-12-13T12:30:00+03:00",
      "2026-12-13T13:00:00+03:00",
      "2026-12-13T13:30:00+03:00",
      "2026-12-13T14:00:00+03:00",
      "2026-12-13T14:30:00+03:00",
      "2026-12-13T15:00:00+03:00",
      "2026-12-13T15:30:00+03:00",
      "2026-12-13T16:00:00+03:00",
      "2026-12-13T16:30:00+03:00",
      "2026-12-13T17:00:00+03:00",
      "2026-12-13T17:30:00+03:00",
    ]);
  });

  it("ограничивает окно записи сегодняшним днём плюс 13 дней", async () => {
    freezeAt("2026-12-13T08:00:00+03:00");

    const starts = await fetchSlotStarts("grid-30");

    expect(starts).toContain("2026-12-26T09:00:00+03:00");
    expect(starts).toContain("2026-12-26T17:30:00+03:00");
    expect(startsOnDay(starts, "2026-12-27")).toEqual([]);
  });

  it("скрывает начавшиеся слоты сегодняшнего дня", async () => {
    // «Сейчас» совпадает со стартом слота 10:30: сам этот слот ещё доступен,
    // а всё, что началось раньше, — нет.
    freezeAt("2026-12-13T10:30:00+03:00");

    const starts = await fetchSlotStarts("grid-30");

    expect(startsOnDay(starts, "2026-12-13")[0]).toBe("2026-12-13T10:30:00+03:00");
    expect(startsOnDay(starts, "2026-12-13")).not.toContain("2026-12-13T10:00:00+03:00");
  });

  it("допускает слот, заканчивающийся ровно в 18:00", async () => {
    await createEventType({
      id: "grid-90",
      name: "Полтора часа",
      description: "Девяностоминутный звонок",
      durationMinutes: 90,
    });
    freezeAt("2026-12-13T08:00:00+03:00");

    const starts = await fetchSlotStarts("grid-90");

    expect(startsOnDay(starts, "2026-12-13")).toEqual([
      "2026-12-13T09:00:00+03:00",
      "2026-12-13T10:30:00+03:00",
      "2026-12-13T12:00:00+03:00",
      "2026-12-13T13:30:00+03:00",
      "2026-12-13T15:00:00+03:00",
      // Заканчивается ровно в 18:00 — валидно.
      "2026-12-13T16:30:00+03:00",
    ]);
  });

  it("не оставляет слотов сегодняшнего дня после конца рабочего дня", async () => {
    freezeAt("2026-12-13T19:00:00+03:00");

    const starts = await fetchSlotStarts("grid-30");

    expect(startsOnDay(starts, "2026-12-13")).toEqual([]);
    expect(startsOnDay(starts, "2026-12-14")[0]).toBe("2026-12-14T09:00:00+03:00");
  });

  it("считает сегодняшнюю дату и окно по Europe/Moscow, а не по часовому поясу машины", async () => {
    // 2026-12-14T00:30+03:00 — это ещё 2026-12-13T21:30 в UTC: по Moscow
    // сутки уже сменились, окно должно начинаться с 14-го.
    freezeAt("2026-12-14T00:30:00+03:00");

    const starts = await fetchSlotStarts("grid-30");

    expect(startsOnDay(starts, "2026-12-13")).toEqual([]);
    expect(startsOnDay(starts, "2026-12-14")[0]).toBe("2026-12-14T09:00:00+03:00");
    expect(starts).toContain("2026-12-27T09:00:00+03:00");
    expect(startsOnDay(starts, "2026-12-28")).toEqual([]);
  });
});
