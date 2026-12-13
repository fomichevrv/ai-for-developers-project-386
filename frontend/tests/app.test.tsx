import { MemoryRouter } from "react-router";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import App from "@/App";

function renderAppAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe("приложение", () => {
  it("показывает главную страницу на /", () => {
    renderAppAt("/");

    expect(screen.getByRole("heading", { level: 1, name: "Календарь звонков" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Записаться на звонок" })).toBeTruthy();
  });

  it("рассказывает на главной, как проходит запись", () => {
    renderAppAt("/");

    expect(screen.getByRole("heading", { level: 2, name: "Как это работает" })).toBeTruthy();
    expect(screen.getByText("Выберите тип встречи")).toBeTruthy();
    expect(screen.getByText("Откройте календарь")).toBeTruthy();
    expect(screen.getByText("Занимайте свободный слот")).toBeTruthy();
  });

  it("ведёт с главной на страницу записи по клику на CTA", () => {
    renderAppAt("/");

    fireEvent.click(screen.getByRole("link", { name: "Записаться на звонок" }));

    expect(screen.getByRole("heading", { level: 1, name: "Запись на звонок" })).toBeTruthy();
  });

  it("открывает страницу записи по прямой ссылке", () => {
    renderAppAt("/booking");

    expect(screen.getByRole("heading", { level: 1, name: "Запись на звонок" })).toBeTruthy();
  });

  it("возвращает на главную со страницы записи", () => {
    renderAppAt("/booking");

    fireEvent.click(screen.getByRole("link", { name: "На главную" }));

    expect(screen.getByRole("heading", { level: 1, name: "Календарь звонков" })).toBeTruthy();
  });
});
