// Small client for the LogicForge backend. All logic stays on the server.
export type GateName = "AND" | "OR" | "NOT" | "NAND" | "NOR" | "XOR" | "XNOR" | "BUFFER";

export interface Circuit {
  name: string;
  inputs: string[];
  outputs: { name: string; source: string | null }[];
  nodes: { id: string; type: GateName; inputs: (string | null)[] }[];
  /** Placed chips. `inputs` maps an input pin number (as text) to the signal wired to it. */
  ics: { id: string; part: string; inputs: Record<string, string | null> }[];
}
export interface Issue { code: string; message: string; where?: string | null }
export interface TruthTable {
  input_names: string[];
  output_names: string[];
  rows: { inputs: number[]; outputs: number[] }[];
}
export interface HdlFile { filename: string; code: string }

export interface IcPin { number: number; name: string; role: "input" | "output" | "power"; gate: number | null }
export interface IcGate { index: number; input_pins: number[]; output_pin: number; output_name: string }
export interface IcDefinition {
  part: string;
  name: string;
  function: string;
  gate_type: GateName;
  package: string;
  gate_count: number;
  pins: IcPin[];
  gates: IcGate[];
  datasheet_title: string;
  datasheet_url: string;
  note: string;
}

// In production set VITE_API_URL to the backend address; in development the proxy is used.
const BASE: string =
  (import.meta as unknown as { env?: { VITE_API_URL?: string } }).env?.VITE_API_URL ?? "";

export class ApiError extends Error {}

async function readDetail(response: Response): Promise<string> {
  try {
    const body = await response.json();
    const detail = body?.detail;
    if (typeof detail === "string") return detail;
    if (Array.isArray(detail)) return detail.map((d) => d.message ?? String(d)).join(" ");
    if (detail?.message) return detail.message;
  } catch {
    /* fall through */
  }
  return `The server answered with an error (${response.status}).`;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, init);
  } catch {
    throw new ApiError("Cannot reach the LogicForge backend. Is it running?");
  }
  if (!response.ok) throw new ApiError(await readDetail(response));
  return response.json() as Promise<T>;
}

const post = <T,>(path: string, body: unknown) =>
  request<T>(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

export const api = {
  validate: (c: Circuit) => post<{ valid: boolean; issues: Issue[] }>("/api/circuit/validate", c),
  truthTable: (c: Circuit) => post<TruthTable>("/api/truth-table", c),
  verilog: (c: Circuit) => post<HdlFile>("/api/verilog/generate", c),
  testbench: (c: Circuit) => post<HdlFile>("/api/testbench/generate", c),
  ics: () => request<IcDefinition[]>("/api/ic-library"),
};
