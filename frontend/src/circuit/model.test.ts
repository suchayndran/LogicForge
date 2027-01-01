import type { Edge } from "@xyflow/react";
import { PRESETS } from "./presets";
import {
  duplicateSelection, flowToCircuit, freshId, makeNode, nameIssues, sortedByPosition, wouldCreateLoop,
  type LfNode,
} from "./model";

const half = () => PRESETS["Half adder"]();
const chips = () => PRESETS["Half adder from chips (7486 + 7408)"]();

test("half adder converts to the expected circuit", () => {
  const { nodes, edges } = half();
  const c = flowToCircuit(nodes, edges);
  expect(c.inputs).toEqual(["A", "B"]);
  expect(c.outputs).toEqual([
    { name: "SUM", source: "gate_n3" },
    { name: "CARRY", source: "gate_n4" },
  ]);
  expect(c.nodes).toEqual([
    { id: "gate_n3", type: "XOR", inputs: ["A", "B"] },
    { id: "gate_n4", type: "AND", inputs: ["A", "B"] },
  ]);
  expect(c.ics).toEqual([]);
});

test("placed chips become chip entries with pin numbers", () => {
  const { nodes, edges } = chips();
  const c = flowToCircuit(nodes, edges);
  expect(c.nodes).toEqual([]);
  expect(c.ics).toEqual([
    { id: "U1", part: "7486", inputs: { "1": "A", "2": "B" } },
    { id: "U2", part: "7408", inputs: { "1": "A", "2": "B" } },
  ]);
  // A chip output pin is named by its pin label, e.g. U1_1Y.
  expect(c.outputs).toEqual([
    { name: "SUM", source: "U1_1Y" },
    { name: "CARRY", source: "U2_1Y" },
  ]);
});

test("a chip output can feed a gate and another chip", () => {
  const { nodes, edges } = chips();
  const more: Edge[] = [
    ...edges,
    { id: "x1", source: "n3", sourceHandle: "out-2Y", target: "n4", targetHandle: "in-4" },
  ];
  const c = flowToCircuit(nodes, more);
  expect(c.ics[1].inputs["4"]).toBe("U1_2Y");
});

test("every example is fully wired", () => {
  for (const make of Object.values(PRESETS)) {
    const { nodes, edges } = make();
    const c = flowToCircuit(nodes, edges);
    expect(c.nodes.every((g) => g.inputs.every((i) => i !== null))).toBe(true);
    expect(c.ics.every((ic) => Object.values(ic.inputs).every((v) => v !== null))).toBe(true);
    expect(c.outputs.every((o) => o.source !== null)).toBe(true);
    expect(nameIssues(c)).toEqual([]);
  }
});

test("a missing wire becomes null so the backend reports it", () => {
  const { nodes, edges } = half();
  const c = flowToCircuit(nodes, edges.filter((e) => e.id !== "e_n2_n4_1"));
  expect(c.nodes[1].inputs).toEqual(["A", null]);
});

test("the input drawn highest comes first", () => {
  const { nodes, edges } = half();
  const moved = nodes.map((n) => (n.id === "n1" ? { ...n, position: { x: 0, y: 500 } } : n));
  expect(flowToCircuit(moved, edges).inputs).toEqual(["B", "A"]);
  expect(sortedByPosition(moved, "input").map((n) => n.id)).toEqual(["n2", "n1"]);
});

test("loop detection", () => {
  const edges = [{ id: "1", source: "a", target: "b" }, { id: "2", source: "b", target: "c" }] as Edge[];
  expect(wouldCreateLoop(edges, "c", "a")).toBe(true);
  expect(wouldCreateLoop(edges, "a", "c")).toBe(false);
  expect(wouldCreateLoop(edges, "a", "a")).toBe(true);
});

test("bad names are reported, including chip names", () => {
  const c = flowToCircuit(half().nodes.map((n) => (n.id === "n1" ? { ...n, data: { ...n.data, label: "1 bad" } } : n)), half().edges);
  expect(nameIssues(c)).toHaveLength(1);
  expect(nameIssues({ ...c, inputs: [""] })[0].message).toMatch(/no name/);
  const chipCircuit = flowToCircuit(chips().nodes.map((n) => (n.id === "n3" ? { ...n, data: { ...n.data, label: "U 1" } } : n)), chips().edges);
  expect(nameIssues(chipCircuit)).toHaveLength(1);
});

test("new nodes get fresh ids and free names", () => {
  const { nodes } = half();
  expect(freshId(nodes)).toBe("n7");
  const a = makeNode("n7", { kind: "input" }, { x: 0, y: 0 }, nodes);
  expect(a.data.label).toBe("C");
  const y = makeNode("n8", { kind: "output" }, { x: 0, y: 0 }, nodes);
  expect(y.data.label).toBe("Y");
  const not = makeNode("n9", { kind: "gate", gate: "NOT" }, { x: 0, y: 0 }, nodes);
  expect(not.data.inputCount).toBe(1);
});

test("new chips are named U1, U2 and so on", () => {
  const first = makeNode("n1", { kind: "ic", part: "7400" }, { x: 0, y: 0 }, []);
  expect(first.type).toBe("ic");
  expect(first.data).toMatchObject({ kind: "ic", label: "U1", part: "7400" });
  const second = makeNode("n2", { kind: "ic", part: "7404" }, { x: 0, y: 0 }, [first]);
  expect(second.data.label).toBe("U2");
});

test("duplicating copies nodes and the wires between them", () => {
  const { nodes, edges } = half();
  const selected: LfNode[] = nodes.map((n) => (["n1", "n3"].includes(n.id) ? { ...n, selected: true } : n));
  const result = duplicateSelection(selected, edges);
  expect(result.nodes).toHaveLength(nodes.length + 2);
  const copies = result.nodes.filter((n) => n.selected);
  expect(copies).toHaveLength(2);
  expect(copies.find((n) => n.data.kind === "input")?.data.label).toBe("C");
  expect(result.edges).toHaveLength(edges.length + 1); // only the A -> XOR wire sits between the copies
});

test("a duplicated chip gets a new name and keeps its part", () => {
  const { nodes, edges } = chips();
  const selected: LfNode[] = nodes.map((n) => (n.id === "n3" ? { ...n, selected: true } : n));
  const copy = duplicateSelection(selected, edges).nodes.find((n) => n.selected);
  expect(copy?.data).toMatchObject({ kind: "ic", part: "7486", label: "U3" });
});
