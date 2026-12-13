import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";

describe("типы событий", () => {
  let app: ReturnType<typeof buildApp>;
  let baseUrl: string;

  async function listenUrl(fresh: ReturnType<typeof buildApp>): Promise<string> {
    await fresh.listen({ port: 0, host: "127.0.0.1" });
    const address = fresh.server.address();
    if (typeof address === "string" || address === null) {
      throw new Error("expected a TCP address");
    }
    return `http://127.0.0.1:${address.port}`;
  }

  beforeAll(async () => {
    app = buildApp({ logger: false });
    baseUrl = await listenUrl(app);
  });

  afterAll(async () => {
    await app.close();
  });

  it("возвращает пустой список, пока типов нет", async () => {
    const fresh = buildApp({ logger: false });
    const freshUrl = await listenUrl(fresh);
    try {
      const response = await fetch(`${freshUrl}/api/event-types`);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual([]);
    } finally {
      await fresh.close();
    }
  });

  function postEventType(body: unknown): Promise<Response> {
    return fetch(`${baseUrl}/api/event-types`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }

  it("создаёт тип события и возвращает его с кодом 201", async () => {
    const response = await postEventType({
      id: "intro-call",
      name: "Знакомство",
      description: "Первый созвон, чтобы познакомиться",
      durationMinutes: 30,
    });

    expect(response.status).toBe(201);
    expect(await response.json()).toEqual({
      id: "intro-call",
      name: "Знакомство",
      description: "Первый созвон, чтобы познакомиться",
      durationMinutes: 30,
    });
  });

  it("показывает список созданных типов", async () => {
    const response = await fetch(`${baseUrl}/api/event-types`);

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual([
      {
        id: "intro-call",
        name: "Знакомство",
        description: "Первый созвон, чтобы познакомиться",
        durationMinutes: 30,
      },
    ]);
  });

  it("отвергает дубликат id с кодом 409", async () => {
    const response = await postEventType({
      id: "intro-call",
      name: "Знакомство повторно",
      description: "Попытка создать тип с занятым id",
      durationMinutes: 15,
    });

    expect(response.status).toBe(409);
    expect(await response.json()).toEqual({
      message: "Тип события с таким идентификатором уже существует.",
    });
  });

  it("отвергает некорректный id", async () => {
    const cases = [
      "Intro-Call",
      "intro_call",
      "кириллица",
      "intro-call-с-хвостом-длиной-больше-сорока-символов-точно",
      "",
    ];
    for (const id of cases) {
      const response = await postEventType({
        id,
        name: "Знакомство",
        description: "Первый созвон, чтобы познакомиться",
        durationMinutes: 30,
      });

      expect(response.status, `id: "${id}"`).toBe(400);
      expect(await response.json(), `id: "${id}"`).toEqual({
        message:
          "Идентификатор может содержать только строчные латинские буквы, цифры и дефисы, длина от 1 до 40 символов.",
      });
    }
  });

  it("отвергает длительность вне допустимых границ", async () => {
    const cases = [4, 121, 30.5, "abc"];
    for (const durationMinutes of cases) {
      const response = await postEventType({
        id: "consultation",
        name: "Консультация",
        description: "Разбор конкретного вопроса",
        durationMinutes,
      });

      expect(response.status, `durationMinutes: ${durationMinutes}`).toBe(400);
      expect(await response.json(), `durationMinutes: ${durationMinutes}`).toEqual({
        message: "Длительность должна быть целым числом минут от 5 до 120.",
      });
    }
  });

  it("создаёт тип с длительностью на границах диапазона", async () => {
    for (const durationMinutes of [5, 120]) {
      const response = await postEventType({
        id: `call-${durationMinutes}`,
        name: "Звонок",
        description: `Граничная длительность ${durationMinutes} минут`,
        durationMinutes,
      });

      expect(response.status, `durationMinutes: ${durationMinutes}`).toBe(201);
    }
  });

  it("отвергает название и описание вне допустимых границ", async () => {
    const cases = [
      {
        name: "",
        description: "Первый созвон",
        expected: "Название должно содержать от 1 до 100 символов.",
      },
      {
        name: "н".repeat(101),
        description: "Первый созвон",
        expected: "Название должно содержать от 1 до 100 символов.",
      },
      {
        name: "Знакомство",
        description: "",
        expected: "Описание должно содержать от 1 до 500 символов.",
      },
      {
        name: "Знакомство",
        description: "о".repeat(501),
        expected: "Описание должно содержать от 1 до 500 символов.",
      },
    ];
    for (const { name, description, expected } of cases) {
      const response = await postEventType({
        id: "boundaries",
        name,
        description,
        durationMinutes: 30,
      });

      expect(
        response.status,
        `name: "${name.slice(0, 20)}" description length: ${description.length}`,
      ).toBe(400);
      expect(await response.json()).toEqual({ message: expected });
    }
  });

  it("отвергает тип с пропущенным полем", async () => {
    const response = await postEventType({
      id: "missing-name",
      description: "Тип события без названия",
      durationMinutes: 30,
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ message: "Заполните поле «название»." });
  });
});
