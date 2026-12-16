// The editor's graph model, and its conversion to the backend's LF-IR circuit format.
import type { Edge, Node } from "@xyflow/react";
import type { Circuit, GateName, Issue } from "../api";

export type LfData = {
  kind: "input" | "output" | "gate";
  label: string;
  gate?: GateName;
  inputCount?: number;
  value?: boolean; // only for input nodes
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

export type PaletteSpec = { kind: "input" } | { kind: "output" } | { kind: "gate"; gate: GateName };

const NAME_PATTERN = /^[A-Za-z_][A-Za-z0-9_]*$/;

/** Top-to-bottom, then left-to-right: the first input in the list is the one drawn highest. */
export function sortedByPosition(nodes: LfNode[], kind: LfData["kind"]): LfNode[] {
  return nodes
    .filter((n) => n.data.kind === kind)
    .sort((a, b) => a.position.y - b.position.y || a.position.x - b.position.x);
}

export const gateSignal = (id: string) => `gate_${id}`;

export function flowToCircuit(nodes: LfNode[], edges: Edge[]): Circuit {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const signalOf = (nodeId: string): string | null => {
    const n = byId.get(nodeId);
    if (!n) return null;
    return n.data.kind === "gate" ? gateSignal(n.id) : n.data.label.trim();
  };
  const feeding = (targetId: string, handle: string): string | null => {
    const edge = edges.find((e) => e.target === targetId && e.targetHandle === handle);
    return edge ? signalOf(edge.source) : null;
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
  };
}

/** Names the backend does not check but Verilog needs to be sensible. */
export function nameIssues(circuit: Circuit): Issue[] {
  const names = [...circuit.inputs, ...circuit.outputs.map((o) => o.name)];
  return names
    .filter((n) => !NAME_PATTERN.test(n))
    .map((n) => ({
      code: "bad_name",
      message: n === ""
        ? "An input or output has no name."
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

function nextName(existing: LfNode[], kind: LfData["kind"], candidates: string[], fallback: string): string {
  const taken = new Set(existing.filter((n) => n.data.kind === kind).map((n) => n.data.label));
  const free = candidates.find((c) => !taken.has(c));
  if (free) return free;
  let i = 1;
  while (taken.has(`${fallback}${i}`)) i++;
  return `${fallback}${i}`;
}

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWX".split("");

export function makeNode(id: string, spec: PaletteSpec, position: { x: number; y: number }, existing: LfNode[]): LfNode {
  if (spec.kind === "input") {
    return { id, type: "input", position, data: { kind: "input", label: nextName(existing, "input", LETTERS, "IN"), value: false } };
  }
  if (spec.kind === "output") {
    return { id, type: "output", position, data: { kind: "output", label: nextName(existing, "output", ["Y", "Z", "W", "V"], "OUT") } };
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
    if (n.data.kind !== "gate") {
      const candidates = n.data.kind === "input" ? LETTERS : ["Y", "Z", "W", "V"];
      copy.data.label = nextName(working, n.data.kind, candidates, n.data.kind === "input" ? "IN" : "OUT");
    }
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
