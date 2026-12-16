// Small client for the LogicForge backend. All logic stays on the server.
export type GateName = "AND" | "OR" | "NOT" | "NAND" | "NOR" | "XOR" | "XNOR" | "BUFFER";

export interface Circuit {
  name: string;
  inputs: string[];
  outputs: { name: string; source: string | null }[];
  nodes: { id: string; type: GateName; inputs: (string | null)[] }[];
}
export interface Issue { code: string; message: string; where?: string | null }
export interface TruthTable {
  input_names: string[];
  output_names: string[];
  rows: { inputs: number[]; outputs: number[] }[];
}
export interface HdlFile { filename: string; code: string }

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

async function post<T>(path: string, body: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new ApiError("Cannot reach the LogicForge backend. Is it running?");
  }
  if (!response.ok) throw new ApiError(await readDetail(response));
  return response.json() as Promise<T>;
}

export const api = {
  validate: (c: Circuit) => post<{ valid: boolean; issues: Issue[] }>("/api/circuit/validate", c),
  truthTable: (c: Circuit) => post<TruthTable>("/api/truth-table", c),
  verilog: (c: Circuit) => post<HdlFile>("/api/verilog/generate", c),
  testbench: (c: Circuit) => post<HdlFile>("/api/testbench/generate", c),
};
