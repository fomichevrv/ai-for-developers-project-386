import { MemoryRouter } from "react-router";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createEventType, listEventTypes } from "@/api";
import App from "@/App";
import type { EventType } from "@/api";

vi.mock("@/api", () => ({
  listEventTypes: vi.fn(),
  createEventType: vi.fn(),
}));

const introCall: EventType = {
  id: "intro-call",
  name: "Знакомство",
  description: "Первый созвон, чтобы познакомиться",
  durationMinutes: 30,
};

function mockListTypes(types: EventType[]) {
  vi.mocked(listEventTypes).mockResolvedValue({ data: types, error: undefined });
}

function mockCreateType(result: Awaited<ReturnType<typeof createEventType>>) {
  vi.mocked(createEventType).mockResolvedValue(result);
}

beforeEach(() => {
  vi.mocked(listEventTypes).mockReset();
  vi.mocked(createEventType).mockReset();
});

function renderAppAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

async function fillForm(
  values: Partial<Record<"id" | "name" | "description" | "durationMinutes", string>>,
) {
  const fields: Array<[keyof typeof values, RegExp]> = [
    ["id", /идентификатор/i],
    ["name", /^название$/i],
    ["description", /^описание$/i],
    ["durationMinutes", /длительность/i],
  ];
  for (const [field, label] of fields) {
    const input = screen.getByLabelText(label);
    fireEvent.change(input, { target: { value: values[field] ?? "" } });
  }
}

describe("страница типов событий", () => {
  it("открывается по прямой ссылке /admin/types", async () => {
    mockListTypes([]);
    renderAppAt("/admin/types");

    expect(await screen.findByRole("heading", { level: 1, name: "Типы событий" })).toBeTruthy();
    expect(screen.getByLabelText(/идентификатор/i)).toBeTruthy();
    expect(screen.getByLabelText(/^название$/i)).toBeTruthy();
    expect(screen.getByLabelText(/^описание$/i)).toBeTruthy();
    expect(screen.getByLabelText(/длительность/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Создать тип" })).toBeTruthy();
  });

  it("показывает пустое состояние, когда типов нет", async () => {
    mockListTypes([]);
    renderAppAt("/admin/types");

    expect(await screen.findByText("Типов событий пока нет")).toBeTruthy();
  });

  it("загружает и показывает созданные типы", async () => {
    const consultation: EventType = {
      id: "consultation",
      name: "Консультация",
      description: "Разбор конкретного вопроса",
      durationMinutes: 60,
    };
    mockListTypes([introCall, consultation]);
    renderAppAt("/admin/types");

    expect(await screen.findByText("Знакомство")).toBeTruthy();
    expect(screen.getByText("Консультация")).toBeTruthy();
    expect(screen.getByText("Первый созвон, чтобы познакомиться")).toBeTruthy();
    expect(screen.getByText("30 мин")).toBeTruthy();
    expect(screen.getByText("60 мин")).toBeTruthy();
  });

  it("создаёт тип события через форму", async () => {
    mockListTypes([]);
    mockCreateType({ data: introCall, error: undefined });
    renderAppAt("/admin/types");

    await fillForm({
      id: "intro-call",
      name: "Знакомство",
      description: "Первый созвон, чтобы познакомиться",
      durationMinutes: "30",
    });
    fireEvent.click(screen.getByRole("button", { name: "Создать тип" }));

    expect(await screen.findByText("Знакомство")).toBeTruthy();
    expect(vi.mocked(createEventType)).toHaveBeenCalledWith({
      body: {
        id: "intro-call",
        name: "Знакомство",
        description: "Первый созвон, чтобы познакомиться",
        durationMinutes: 30,
      },
    });
  });

  it("показывает ошибку, когда создание не удалось", async () => {
    mockListTypes([]);
    mockCreateType({
      data: undefined,
      error: { message: "Тип события с таким идентификатором уже существует." },
    });
    renderAppAt("/admin/types");

    await fillForm({
      id: "intro-call",
      name: "Знакомство",
      description: "Первый созвон, чтобы познакомиться",
      durationMinutes: "30",
    });
    fireEvent.click(screen.getByRole("button", { name: "Создать тип" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Тип события с таким идентификатором уже существует.");
    expect(screen.queryByText("Знакомство")).toBeNull();
  });
});
