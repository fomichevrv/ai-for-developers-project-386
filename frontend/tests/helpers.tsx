import { MemoryRouter } from "react-router";
import { render } from "@testing-library/react";

import App from "@/App";

/** Renders the whole app in a memory router opened at `path`. */
export function renderAppAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}
