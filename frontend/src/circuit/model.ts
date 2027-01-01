// The editor's graph model, and its conversion to the backend's LF-IR circuit format.
import type { Edge, Node } from "@xyflow/react";
import type { Circuit, GateName, Issue } from "../api";

export type LfData = {
  kind: "input" | "output" | "gate" | "ic";
  label: string;
  gate?: GateName;
  inputCount?: number;
  value?: boolean; // only for input nodes
  part?: string; // only for chips, e.g. "7400"
};
export type LfNode = Node<LfData>;

export const GATES: { type: GateName; single: boolean }[] = [
  { type: "AND", single: false }, { type: "OR", single: false }, { type: "NOT", single: true },
  { type: "NAND", single: false }, { type: "NOR", single: false }, { type: "XOR", single: false },
  { type: "XNOR", single: false }, { type: "BUFFER", single: true },
];
export const isSingleInput = (g?: GateName) => g === "NOT" || g === "BUFFER";
export const MIN_INPUTS = 2;
export const MAX_INPUTS = 8;

export type PaletteSpec =
  | { kind: "input" }
  | { kind: "output" }
  | { kind: "gate"; gate: GateName }
  | { kind: "ic"; part: string };

const NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** Top-to-bottom, then left-to-right: the first input in the list is the one drawn highest. */
export function sortedByPosition(nodes: LfNode[], kind: LfData["kind"]): LfNode[] {
  return nodes
    .filter((n) => n.data.kind === kind)
    .sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x);
}

export const gateSignal = (id: string) => `gate_${id}`;

/** Chip output pins use handle ids like "out-1Y"; the signal they drive is "<chip>_1Y". */
const chipSignal = (label: string, handle: string) => `${label.trim()}_${handle.replace(/^out-/, "")}`;

export function flowToCircuit(nodes: LfNode[], edges: Edge[]): Circuit {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const signalOf = (edge: Edge): string | null => {
    const n = byId.get(edge.source);
    if (!n) return null;
    if (n.data.kind === "gate") return gateSignal(n.id);
    if (n.data.kind === "ic") return edge.sourceHandle ? chipSignal(n.data.label, edge.sourceHandle) : null;
    return n.data.label.trim();
  };
  const feeding = (targetId: string, handle: string): string | null => {
    const edge = edges.find((e) => e.target === targetId && e.targetHandle === handle);
    return edge ? signalOf(edge) : null;
  };

  return {
    name: "logicforge",
    inputs: sortedByPosition(nodes, "input").map((n) => n.data.label.trim()),
    outputs: sortedByPosition(nodes, "output").map((n) => ({
      name: n.data.label.trim(),
      source: feeding(n.id, "in-0"),
    })),
    nodes: nodes
      .filter((n) => n.data.kind === "gate")
      .map((n) => ({
        id: gateSignal(n.id),
        type: n.data.gate as GateName,
        inputs: Array.from({ length: n.data.inputCount ?? 2 }, (_, i) => feeding(n.id, `in-${i}`)),
      })),
    ics: sortedByPosition(nodes, "ic").map((n) => {
      const pins: Record<string, string | null> = {};
      for (const e of edges) {
        if (e.target === n.id && e.targetHandle?.startsWith("in-")) pins[e.targetHandle.slice(3)] = signalOf(e);
      }
      return { id: n.data.label.trim(), part: n.data.part ?? "", inputs: pins };
    }),
  };
}

/** Names the backend does not check but Verilog needs to be sensible. */
export function nameIssues(circuit: Circuit): Issue[] {
  const names = [...circuit.inputs, ...circuit.outputs.map((o) => o.name), ...circuit.ics.map((c) => c.id)];
  return names
    .filter((n) => !NAME_PATTERN.test(n))
    .map((n) => ({
      code: "bad_name",
      message: n === ""
        ? "An input, output or chip has no name."
        : `The name '${n}' is not allowed. Use letters, digits and underscores, starting with a letter.`,
    }));
}

/** True if wiring source -> target would create a loop (target already leads back to source). */
export function wouldCreateLoop(edges: Edge[], source: string, target: string): boolean {
  if (source === target) return true;
  const seen = new Set<string>();
  const stack = [target];
  while (stack.length) {
    const current = stack.pop() as string;
    if (current === source) return true;
    if (seen.has(current)) continue;
    seen.add(current);
    for (const e of edges) if (e.source === current) stack.push(e.target);
  }
  return false;
}

export function freshId(nodes: LfNode[]): string {
  const used = nodes.map((n) => Number(/^n(\d+)$/.exec(n.id)?.[1] ?? 0));
  return `n${Math.max(0, ...used) + 1}`;
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWX".split("");
const NAME_POOLS: Record<"input" | "output" | "ic", { names: string[]; fallback: string }> = {
  input: { names: LETTERS, fallback: "IN" },
  output: { names: ["Y", "Z", "W", "V"], fallback: "OUT" },
  ic: { names: Array.from({ length: 20 }, (_, i) => `U${i + 1}`), fallback: "CHIP" },
};

function nextName(existing: LfNode[], kind: "input" | "output" | "ic"): string {
  const taken = new Set(existing.filter((n) => n.data.kind === kind).map((n) => n.data.label));
  const pool = NAME_POOLS[kind];
  const free = pool.names.find((c) => !taken.has(c));
  if (free) return free;
  let i = 1;
  while (taken.has(`${pool.fallback}${i}`)) i++;
  return `${pool.fallback}${i}`;
}

export function makeNode(id: string, spec: PaletteSpec, position: { x: number; y: number }, existing: LfNode[]): LfNode {
  if (spec.kind === "input") {
    return { id, type: "input", position, data: { kind: "input", label: nextName(existing, "input"), value: false } };
  }
  if (spec.kind === "output") {
    return { id, type: "output", position, data: { kind: "output", label: nextName(existing, "output") } };
  }
  if (spec.kind === "ic") {
    return { id, type: "ic", position, data: { kind: "ic", label: nextName(existing, "ic"), part: spec.part } };
  }
  return {
    id, type: "gate", position,
    data: { kind: "gate", label: spec.gate, gate: spec.gate, inputCount: isSingleInput(spec.gate) ? 1 : 2 },
  };
}

/** Copy the selected nodes (and wires between them), offset slightly, with fresh ids and names. */
export function duplicateSelection(nodes: LfNode[], edges: Edge[]): { nodes: LfNode[]; edges: Edge[] } {
  const chosen = nodes.filter((n) => n.selected);
  if (chosen.length === 0) return { nodes, edges };
  const idMap = new Map<string, string>();
  let working = [...nodes];
  const copies: LfNode[] = [];
  for (const n of chosen) {
    const id = freshId(working);
    idMap.set(n.id, id);
    const copy: LfNode = {
      ...n, id, selected: true,
      position: { x: n.position.x + 40, y: n.position.y + 40 },
      data: { ...n.data },
    };
    if (n.data.kind !== "gate") copy.data.label = nextName(working, n.data.kind);
    copies.push(copy);
    working = [...working, copy];
  }
  const copiedEdges: Edge[] = edges
    .filter((e) => idMap.has(e.source) && idMap.has(e.target))
    .map((e) => ({
      ...e, selected: false,
      id: `e_${idMap.get(e.source)}_${idMap.get(e.target)}_${e.targetHandle}`,
      source: idMap.get(e.source) as string, target: idMap.get(e.target) as string,
    }));
  return {
    nodes: [...nodes.map((n) => ({ ...n, selected: false })), ...copies],
    edges: [...edges, ...copiedEdges],
  };
}
