import { MemoryRouter } from "react-router";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { listEventTypes, listSlots } from "@/api";
import App from "@/App";
import type { EventType } from "@/api";

vi.mock("@/api", () => ({
  listEventTypes: vi.fn(),
  listSlots: vi.fn(),
}));

const introCall: EventType = {
  id: "intro-call",
  name: "Знакомство",
  description: "Первый созвон, чтобы познакомиться",
  durationMinutes: 30,
};

beforeEach(() => {
  vi.mocked(listEventTypes).mockReset();
  vi.mocked(listSlots).mockReset();
});

function renderAppAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe("страница записи", () => {
  it("показывает виды брони — название, описание и длительность каждого типа", async () => {
    vi.mocked(listEventTypes).mockResolvedValue({ data: [introCall], error: undefined });
    renderAppAt("/booking");

    expect(await screen.findByRole("button", { name: /Знакомство/ })).toBeTruthy();
    expect(screen.getByText("Первый созвон, чтобы познакомиться")).toBeTruthy();
    expect(screen.getByText("30 мин")).toBeTruthy();
  });

  it("показывает пустое состояние, когда типов событий нет", async () => {
    vi.mocked(listEventTypes).mockResolvedValue({ data: [], error: undefined });
    renderAppAt("/booking");

    expect(await screen.findByText("Типов событий пока нет")).toBeTruthy();
  });

  it("показывает календарь слотов выбранного типа, сгруппированный по дням", async () => {
    vi.mocked(listEventTypes).mockResolvedValue({ data: [introCall], error: undefined });
    vi.mocked(listSlots).mockResolvedValue({
      data: ["2026-12-14T10:00:00+03:00", "2026-12-14T10:30:00+03:00", "2026-12-15T09:00:00+03:00"],
      error: undefined,
    });
    renderAppAt("/booking");

    fireEvent.click(await screen.findByRole("button", { name: /Знакомство/ }));

    expect(vi.mocked(listSlots)).toHaveBeenCalledWith({ path: { id: "intro-call" } });

    const mondaySection = await daySection("14 декабря, понедельник");
    expect(within(mondaySection).getByRole("button", { name: "10:00" })).toBeTruthy();
    expect(within(mondaySection).getByRole("button", { name: "10:30" })).toBeTruthy();

    const tuesdaySection = await daySection("15 декабря, вторник");
    expect(within(tuesdaySection).getByRole("button", { name: "09:00" })).toBeTruthy();
    expect(within(tuesdaySection).queryByRole("button", { name: "10:00" })).toBeNull();
  });

  it("показывает пустое состояние, когда в окне записи нет свободных слотов", async () => {
    vi.mocked(listEventTypes).mockResolvedValue({ data: [introCall], error: undefined });
    vi.mocked(listSlots).mockResolvedValue({ data: [], error: undefined });
    renderAppAt("/booking");

    fireEvent.click(await screen.findByRole("button", { name: /Знакомство/ }));

    expect(await screen.findByText("Нет свободных слотов в окне записи.")).toBeTruthy();
  });

  it("отмечает выбранный слот", async () => {
    vi.mocked(listEventTypes).mockResolvedValue({ data: [introCall], error: undefined });
    vi.mocked(listSlots).mockResolvedValue({
      data: ["2026-12-14T10:00:00+03:00", "2026-12-14T10:30:00+03:00"],
      error: undefined,
    });
    renderAppAt("/booking");

    fireEvent.click(await screen.findByRole("button", { name: /Знакомство/ }));
    const ten = await screen.findByRole("button", { name: "10:00" });
    fireEvent.click(ten);

    expect(ten.getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "10:30" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
  });

  async function daySection(label: string): Promise<HTMLElement> {
    const heading = await screen.findByRole("heading", { level: 3, name: label });
    const section = heading.parentElement;
    if (section === null) {
      throw new Error(`секция дня не найдена: ${label}`);
    }
    return section;
  }
});
