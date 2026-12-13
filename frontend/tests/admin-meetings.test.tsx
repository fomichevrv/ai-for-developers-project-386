import { screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { listMeetings } from "@/api";
import type { Meeting } from "@/api";
import { renderAppAt } from "./helpers";

vi.mock("@/api", () => ({
  listMeetings: vi.fn(),
}));

const introMeeting: Meeting = {
  eventTypeId: "intro-call",
  eventTypeName: "Знакомство",
  startAt: "2026-12-14T10:00:00+03:00",
  guestName: "Роман",
  comment: "Хочу обсудить проект",
};

const diveMeeting: Meeting = {
  eventTypeId: "deep-dive",
  eventTypeName: "Разбор",
  startAt: "2026-12-15T09:00:00+03:00",
  guestName: "Мария",
};

beforeEach(() => {
  vi.mocked(listMeetings).mockReset();
});

describe("страница предстоящих встреч", () => {
  it("открывается по прямой ссылке /admin/meetings и показывает список встреч", async () => {
    vi.mocked(listMeetings).mockResolvedValue({
      data: [introMeeting, diveMeeting],
      error: undefined,
    });
    renderAppAt("/admin/meetings");

    expect(
      await screen.findByRole("heading", { level: 1, name: "Предстоящие встречи" }),
    ).toBeTruthy();
    expect(screen.getByText("Знакомство")).toBeTruthy();
    expect(screen.getByText("Разбор")).toBeTruthy();
    expect(screen.getByText("14 декабря, понедельник, 10:00")).toBeTruthy();
    expect(screen.getByText("15 декабря, вторник, 09:00")).toBeTruthy();
    expect(screen.getByText("Роман")).toBeTruthy();
    expect(screen.getByText("Мария")).toBeTruthy();
    expect(screen.getByText("Хочу обсудить проект")).toBeTruthy();
    expect(screen.getByText("Без комментария")).toBeTruthy();
  });

  it("показывает пустое состояние, когда предстоящих встреч нет", async () => {
    vi.mocked(listMeetings).mockResolvedValue({ data: [], error: undefined });
    renderAppAt("/admin/meetings");

    expect(await screen.findByText("Нет предстоящих встреч")).toBeTruthy();
  });
});
