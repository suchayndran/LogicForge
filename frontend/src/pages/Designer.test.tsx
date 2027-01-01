import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { CHIPS } from "../testFixtures";
import Designer from "./Designer";

const table = {
  input_names: ["A", "B"], output_names: ["SUM", "CARRY"],
  rows: [[0, 0, 0, 0], [0, 1, 1, 0], [1, 0, 1, 0], [1, 1, 0, 1]].map((r) => ({ inputs: r.slice(0, 2), outputs: r.slice(2) })),
};

function mockBackend() {
  globalThis.fetch = vi.fn(async (url: string) => {
    const body = url.includes("ic-library") ? CHIPS
      : url.includes("validate") ? { valid: true, issues: [] }
      : url.includes("truth-table") ? table
      : url.includes("testbench") ? { filename: "logicforge_tb.v", code: "// tb" }
      : { filename: "logicforge.v", code: "module logicforge();" };
    return { ok: true, status: 200, json: async () => body } as Response;
  }) as unknown as typeof fetch;
}
beforeEach(mockBackend);

function renderDesigner(path = "/designer") {
  return render(<MemoryRouter initialEntries={[path]}><Designer /></MemoryRouter>);
}

test("shows the palette, the example circuit and the live truth table", async () => {
  renderDesigner();
  expect(screen.getByRole("button", { name: "Add XNOR" })).toBeInTheDocument();
  expect(screen.getByRole("button", { name: "Add OUTPUT" })).toBeInTheDocument();
  expect(screen.getByLabelText("Output SUM value")).toBeInTheDocument();
  await waitFor(() => expect(screen.getByRole("columnheader", { name: "CARRY" })).toBeInTheDocument());
});

test("switching an input updates the output values from the table", async () => {
  renderDesigner();
  await waitFor(() => expect(screen.getByLabelText("Output SUM value")).toHaveTextContent("0"));
  fireEvent.click(screen.getByLabelText(/Input A is 0/));
  fireEvent.click(screen.getByLabelText(/Input B is 0/));
  await waitFor(() => expect(screen.getByLabelText("Output CARRY value")).toHaveTextContent("1"));
  expect(screen.getByLabelText("Output SUM value")).toHaveTextContent("0");
});

test("adding a gate can be undone", async () => {
  renderDesigner();
  const undoButton = screen.getByRole("button", { name: /Undo/ });
  expect(undoButton).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Add NAND" }));
  expect(undoButton).toBeEnabled();
  expect(screen.getAllByText("NAND").length).toBeGreaterThan(1);
  fireEvent.click(undoButton);
  expect(undoButton).toBeDisabled();
});

test("Generate shows the Verilog", async () => {
  renderDesigner();
  const generate = screen.getByRole("button", { name: /Generate/ });
  await waitFor(() => expect(generate).toBeEnabled());
  fireEvent.click(generate);
  fireEvent.click(screen.getByRole("button", { name: "Verilog" }));
  await waitFor(() => expect(screen.getByText("module logicforge();")).toBeInTheDocument());
  expect(screen.getByRole("button", { name: /Download logicforge.v/ })).toBeInTheDocument();
});

test("backend problems are shown to the user", async () => {
  globalThis.fetch = vi.fn(async (url: string) => ({
    ok: true, status: 200,
    json: async () => (url.includes("ic-library") ? CHIPS
      : { valid: false, issues: [{ code: "disconnected_input", message: "Input 2 of gate 'gate_n4' is not connected." }] }),
  } as Response)) as unknown as typeof fetch;
  renderDesigner();
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("not connected"));
  expect(screen.getByRole("button", { name: /Generate/ })).toBeDisabled();
});

test("a chip chosen from the menu appears with its pins", async () => {
  renderDesigner();
  const menu = screen.getByLabelText("Add a chip");
  await waitFor(() => expect(menu).toBeEnabled());
  fireEvent.change(menu, { target: { value: "7400" } });
  expect(await screen.findByText(/U1 · 7400/)).toBeInTheDocument();
  expect(screen.getByText("3 1Y")).toBeInTheDocument(); // pin 3 is gate 1's output, drawn on the left
  expect(screen.getByText("4Y 11")).toBeInTheDocument(); // pin 11 is gate 4's output, drawn on the right
  expect(screen.getByText("7 GND")).toBeInTheDocument();
});

test("the chip page link adds the chip once", async () => {
  renderDesigner("/designer?add=7408");
  expect(await screen.findByText(/U1 · 7408/)).toBeInTheDocument();
  expect(screen.getAllByText(/· 7408/)).toHaveLength(1);
});

test("the example with chips sends chip pins to the backend", async () => {
  renderDesigner();
  fireEvent.change(screen.getByLabelText("Example"), { target: { value: "Half adder from chips (7486 + 7408)" } });
  await waitFor(() => {
    const calls = (globalThis.fetch as unknown as { mock: { calls: [string, RequestInit?][] } }).mock.calls;
    const bodies = calls.filter(([u]) => u.includes("validate")).map(([, init]) => String(init?.body));
    expect(bodies.some((b) => b.includes('"ics":[{"id":"U1","part":"7486","inputs":{"1":"A","2":"B"}}'))).toBe(true);
  });
});
