// Example circuits that load into the editor. They are ordinary nodes and wires.
import type { Edge } from "@xyflow/react";
import type { GateName } from "../api";
import { isSingleInput, type LfNode } from "./model";

export interface Preset { nodes: LfNode[]; edges: Edge[] }

const input = (id: string, label: string, y: number): LfNode =>
  ({ id, type: "input", position: { x: 0, y }, data: { kind: "input", label, value: false } });
const output = (id: string, label: string, x: number, y: number): LfNode =>
  ({ id, type: "output", position: { x, y }, data: { kind: "output", label } });
const gate = (id: string, g: GateName, x: number, y: number): LfNode =>
  ({ id, type: "gate", position: { x, y }, data: { kind: "gate", label: g, gate: g, inputCount: isSingleInput(g) ? 1 : 2 } });
const chip = (id: string, label: string, part: string, x: number, y: number): LfNode =>
  ({ id, type: "ic", position: { x, y }, data: { kind: "ic", label, part } });
const wire = (source: string, target: string, port = 0): Edge =>
  ({ id: `e_${source}_${target}_${port}`, source, sourceHandle: "out", target, targetHandle: `in-${port}` });
/** A wire that starts or ends on a numbered chip pin. */
const pinWire = (source: string, sourceHandle: string, target: string, targetHandle: string): Edge =>
  ({ id: `e_${source}_${sourceHandle}_${target}_${targetHandle}`, source, sourceHandle, target, targetHandle });

export const PRESETS: Record<string, () => Preset> = {
  "Half adder": () => ({
    nodes: [
      input("n1", "A", 20), input("n2", "B", 180),
      gate("n3", "XOR", 240, 20), gate("n4", "AND", 240, 180),
      output("n5", "SUM", 480, 20), output("n6", "CARRY", 480, 180),
    ],
    edges: [wire("n1", "n3", 0), wire("n2", "n3", 1), wire("n1", "n4", 0), wire("n2", "n4", 1),
            wire("n3", "n5"), wire("n4", "n6")],
  }),
  "Full adder": () => ({
    nodes: [
      input("n1", "A", 0), input("n2", "B", 120), input("n3", "CIN", 240),
      gate("n4", "XOR", 200, 20), gate("n5", "XOR", 380, 100),
      gate("n6", "AND", 200, 160), gate("n7", "AND", 380, 260), gate("n8", "OR", 560, 220),
      output("n9", "SUM", 580, 80), output("n10", "COUT", 740, 220),
    ],
    edges: [
      wire("n1", "n4", 0), wire("n2", "n4", 1), wire("n4", "n5", 0), wire("n3", "n5", 1),
      wire("n1", "n6", 0), wire("n2", "n6", 1), wire("n3", "n7", 0), wire("n4", "n7", 1),
      wire("n6", "n8", 0), wire("n7", "n8", 1), wire("n5", "n9"), wire("n8", "n10"),
    ],
  }),
  "2:1 multiplexer": () => ({
    nodes: [
      input("n1", "A", 0), input("n2", "B", 120), input("n3", "S", 240),
      gate("n4", "NOT", 140, 280), gate("n5", "AND", 300, 20), gate("n6", "AND", 300, 160),
      gate("n7", "OR", 480, 90), output("n8", "Y", 640, 90),
    ],
    edges: [
      wire("n3", "n4"), wire("n1", "n5", 0), wire("n4", "n5", 1), wire("n2", "n6", 0), wire("n3", "n6", 1),
      wire("n5", "n7", 0), wire("n6", "n7", 1), wire("n7", "n8"),
    ],
  }),
  "XOR gate": () => ({
    nodes: [input("n1", "A", 20), input("n2", "B", 140), gate("n3", "XOR", 220, 70), output("n4", "Y", 420, 70)],
    edges: [wire("n1", "n3", 0), wire("n2", "n3", 1), wire("n3", "n4")],
  }),
  "Half adder from chips (7486 + 7408)": () => ({
    nodes: [
      input("n1", "A", 90), input("n2", "B", 170),
      chip("n3", "U1", "7486", 250, 0), chip("n4", "U2", "7408", 250, 260),
      output("n5", "SUM", 520, 60), output("n6", "CARRY", 520, 320),
    ],
    edges: [
      pinWire("n1", "out", "n3", "in-1"), pinWire("n2", "out", "n3", "in-2"), pinWire("n3", "out-1Y", "n5", "in-0"),
      pinWire("n1", "out", "n4", "in-1"), pinWire("n2", "out", "n4", "in-2"), pinWire("n4", "out-1Y", "n6", "in-0"),
    ],
  }),
};
