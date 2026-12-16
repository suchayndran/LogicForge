import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import App from "./App";

beforeEach(() => {
  globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
});

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

test("dashboard lists the tools", () => {
  renderAt("/");
  expect(screen.getByRole("heading", { name: /design, generate and verify/i })).toBeInTheDocument();
  expect(screen.getAllByRole("link", { name: /circuit designer/i }).length).toBeGreaterThan(0);
});

test("unbuilt pages say which stage delivers them", () => {
  renderAt("/designer");
  expect(screen.getByText(/stage 5/i)).toBeInTheDocument();
});
