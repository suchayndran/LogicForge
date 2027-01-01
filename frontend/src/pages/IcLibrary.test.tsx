import { render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CHIPS } from "../testFixtures";
import IcLibrary from "./IcLibrary";

function renderPage() {
  return render(<MemoryRouter><IcLibrary /></MemoryRouter>);
}

test("lists every chip with its gates and a link to place it", async () => {
  globalThis.fetch = vi.fn(async () => ({ ok: true, status: 200, json: async () => CHIPS }) as Response) as unknown as typeof fetch;
  renderPage();
  await waitFor(() => expect(screen.getByRole("heading", { name: /7400/ })).toBeInTheDocument());
  expect(screen.getByRole("heading", { name: /7486/ })).toBeInTheDocument();
  const place = screen.getAllByRole("link", { name: "Place in the designer" });
  expect(place).toHaveLength(3);
  expect(place[0]).toHaveAttribute("href", "/designer?add=7400");
  expect(screen.getAllByRole("link", { name: /Datasheet/ })[0]).toHaveAttribute("target", "_blank");
  expect(screen.getByRole("img", { name: /Pin diagram of the 7400/ })).toHaveTextContent("GND");
});

test("says clearly that the chips are ideal", () => {
  globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
  renderPage();
  expect(screen.getByText(/Voltage levels, timing, current limits/)).toBeInTheDocument();
});

test("tells the user when the backend cannot be reached", async () => {
  globalThis.fetch = vi.fn().mockRejectedValue(new Error("offline")) as unknown as typeof fetch;
  renderPage();
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("Cannot reach"));
});
