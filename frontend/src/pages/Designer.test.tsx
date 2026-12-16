import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Designer from "./Designer";

const table = {
  input_names: ["A", "B"], output_names: ["SUM", "CARRY"],
  rows: [[0, 0, 0, 0], [0, 1, 1, 0], [1, 0, 1, 0], [1, 1, 0, 1]].map((r) => ({ inputs: r.slice(0, 2), outputs: r.slice(2) })),
};

beforeEach(() => {
  globalThis.fetch = vi.fn(async (url: string) => {
    const body = url.includes("validate") ? { valid: true, issues: [] }
      : url.includes("truth-table") ? table
      : url.includes("testbench") ? { filename: "logicforge_tb.v", code: "// tb" }
      : { filename: "logicforge.v", code: "module logicforge();" };
    return { ok: true, status: 200, json: async () => body } as Response;
  }) as unknown as typeof fetch;
});

function renderDesigner() {
  return render(<MemoryRouter><Designer /></MemoryRouter>);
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
  globalThis.fetch = vi.fn(async () => ({
    ok: true, status: 200,
    json: async () => ({ valid: false, issues: [{ code: "disconnected_input", message: "Input 2 of gate 'gate_n4' is not connected." }] }),
  } as Response)) as unknown as typeof fetch;
  renderDesigner();
  await waitFor(() => expect(screen.getByRole("alert")).toHaveTextContent("not connected"));
  expect(screen.getByRole("button", { name: /Generate/ })).toBeDisabled();
});
