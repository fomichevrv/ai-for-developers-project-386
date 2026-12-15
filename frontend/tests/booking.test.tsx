import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createBooking, listEventTypes, listSlots } from "@/api";
import type { Booking, EventType } from "@/api";
import { renderAppAt } from "./helpers";

vi.mock("@/api", () => ({
  listEventTypes: vi.fn(),
  listSlots: vi.fn(),
  createBooking: vi.fn(),
}));

const introCall: EventType = {
  id: "intro-call",
  name: "Знакомство",
  description: "Первый созвон, чтобы познакомиться",
  durationMinutes: 30,
};

const slotTen = "2026-12-14T10:00:00+03:00";
const slotTenThirty = "2026-12-14T10:30:00+03:00";

const createdBooking: Booking = {
  id: "6f9d8b52-7b1a-4c2e-9f3d-1a2b3c4d5e6f",
  eventTypeId: "intro-call",
  startAt: slotTen,
  endAt: slotTenThirty,
  guestName: "Роман",
};

beforeEach(() => {
  vi.mocked(listEventTypes).mockReset();
  vi.mocked(listSlots).mockReset();
  vi.mocked(createBooking).mockReset();
});

/** Выбирает тип и слот, открывая форму бронирования. */
async function selectSlot() {
  fireEvent.click(await screen.findByRole("button", { name: /Знакомство/ }));
  fireEvent.click(await screen.findByRole("button", { name: "10:00" }));
  await screen.findByRole("heading", { name: "Бронирование звонка" });
}

describe("страница записи", () => {
  it("показывает типы события — название, описание и длительность каждого типа", async () => {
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

  it("показывает форму бронирования после выбора слота", async () => {
    vi.mocked(listEventTypes).mockResolvedValue({ data: [introCall], error: undefined });
    vi.mocked(listSlots).mockResolvedValue({
      data: [slotTen, slotTenThirty],
      error: undefined,
    });
    renderAppAt("/booking");

    await selectSlot();

    expect(
      screen.getByText("Выбранный слот: 14 декабря, понедельник, 10:00 (московское время)."),
    ).toBeTruthy();
    expect(screen.getByLabelText(/^имя$/i)).toBeTruthy();
    expect(screen.getByLabelText(/комментарий/i)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Записаться" })).toBeTruthy();

    const formHeading = screen.getByRole("heading", { name: "Бронирование звонка" });
    await waitFor(() => expect(document.activeElement).toBe(formHeading));

    const monday = await daySection("14 декабря, понедельник");
    expect(monday.nextElementSibling?.contains(formHeading)).toBe(true);
  });

  it("переносит форму к новому выбранному дню и снова переводит на неё фокус", async () => {
    vi.mocked(listEventTypes).mockResolvedValue({ data: [introCall], error: undefined });
    vi.mocked(listSlots).mockResolvedValue({
      data: [slotTen, "2026-12-15T09:00:00+03:00"],
      error: undefined,
    });
    renderAppAt("/booking");

    fireEvent.click(await screen.findByRole("button", { name: /Знакомство/ }));
    fireEvent.click(await screen.findByRole("button", { name: "10:00" }));
    await waitFor(() =>
      expect(document.activeElement).toBe(
        screen.getByRole("heading", { name: "Бронирование звонка" }),
      ),
    );

    fireEvent.click(screen.getByRole("button", { name: "09:00" }));

    const tuesday = await daySection("15 декабря, вторник");
    const movedHeading = screen.getByRole("heading", { name: "Бронирование звонка" });
    await waitFor(() => expect(document.activeElement).toBe(movedHeading));
    expect(tuesday.nextElementSibling?.contains(movedHeading)).toBe(true);
  });

  it("подтверждает бронирование и убирает забронированный слот из календаря", async () => {
    vi.mocked(listEventTypes).mockResolvedValue({ data: [introCall], error: undefined });
    vi.mocked(listSlots)
      .mockResolvedValueOnce({ data: [slotTen, slotTenThirty], error: undefined })
      .mockResolvedValueOnce({ data: [slotTenThirty], error: undefined });
    vi.mocked(createBooking).mockResolvedValue({ data: createdBooking, error: undefined });
    renderAppAt("/booking");

    await selectSlot();
    fireEvent.change(screen.getByLabelText(/^имя$/i), { target: { value: "Роман" } });
    fireEvent.click(screen.getByRole("button", { name: "Записаться" }));

    expect(vi.mocked(createBooking)).toHaveBeenCalledWith({
      body: { eventTypeId: "intro-call", startAt: slotTen, guestName: "Роман" },
    });
    const confirmationHeading = await screen.findByRole("heading", {
      name: "Бронирование подтверждено",
    });
    expect(confirmationHeading).toBeTruthy();
    expect(
      screen.getByText(
        "Вы записаны на «Знакомство» — 14 декабря, понедельник, 10:00 (московское время).",
      ),
    ).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(confirmationHeading));

    // Забронированный слот исчез из календаря после рефетча.
    expect(vi.mocked(listSlots)).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("button", { name: "10:00" })).toBeNull();
    expect(screen.getByRole("button", { name: "10:30" })).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Записаться ещё раз" }));
    const slotsHeading = screen.getByRole("heading", { name: "Свободные слоты" });
    await waitFor(() => expect(document.activeElement).toBe(slotsHeading));
  });

  it("показывает сообщение конфликта, когда время уже занято", async () => {
    vi.mocked(listEventTypes).mockResolvedValue({ data: [introCall], error: undefined });
    vi.mocked(listSlots).mockResolvedValue({
      data: [slotTen, slotTenThirty],
      error: undefined,
    });
    vi.mocked(createBooking).mockResolvedValue({
      data: undefined,
      error: { message: "Это время уже занято. Выберите другой слот." },
    });
    renderAppAt("/booking");

    await selectSlot();
    fireEvent.change(screen.getByLabelText(/^имя$/i), { target: { value: "Роман" } });
    fireEvent.click(screen.getByRole("button", { name: "Записаться" }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toBe("Это время уже занято. Выберите другой слот.");
    // Форма осталась: гость может выбрать другой слот и повторить попытку.
    expect(screen.getByLabelText(/^имя$/i)).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Бронирование подтверждено" })).toBeNull();
  });

  it("передаёт комментарий вместе с бронью", async () => {
    vi.mocked(listEventTypes).mockResolvedValue({ data: [introCall], error: undefined });
    vi.mocked(listSlots).mockResolvedValue({
      data: [slotTen, slotTenThirty],
      error: undefined,
    });
    vi.mocked(createBooking).mockResolvedValue({ data: createdBooking, error: undefined });
    renderAppAt("/booking");

    await selectSlot();
    fireEvent.change(screen.getByLabelText(/^имя$/i), { target: { value: "Роман" } });
    fireEvent.change(screen.getByLabelText(/комментарий/i), {
      target: { value: "Позвоните, пожалуйста, потише" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Записаться" }));

    expect(vi.mocked(createBooking)).toHaveBeenCalledWith({
      body: {
        eventTypeId: "intro-call",
        startAt: slotTen,
        guestName: "Роман",
        comment: "Позвоните, пожалуйста, потише",
      },
    });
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
