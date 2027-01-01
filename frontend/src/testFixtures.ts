// Shared by the tests: a small stand-in for what the backend sends for the chip list.
import type { IcDefinition } from "./api";

function chip(part: string, name: string, layout: [number[], number][], gate_type: IcDefinition["gate_type"]): IcDefinition {
  const pins: IcDefinition["pins"] = [];
  const gates: IcDefinition["gates"] = [];
  layout.forEach(([inputs, output], i) => {
    const index = i + 1;
    inputs.forEach((number, k) => pins.push({ number, name: `${index}${"AB"[k]}`, role: "input", gate: index }));
    pins.push({ number: output, name: `${index}Y`, role: "output", gate: index });
    gates.push({ index, input_pins: inputs, output_pin: output, output_name: `${index}Y` });
  });
  pins.push({ number: 7, name: "GND", role: "power", gate: null }, { number: 14, name: "VCC", role: "power", gate: null });
  pins.sort((a, b) => a.number - b.number);
  return {
    part, name, function: `Test chip ${part}`, gate_type, package: "DIP-14", gate_count: gates.length,
    pins, gates, datasheet_title: `Datasheet for ${part}`, datasheet_url: `https://example.com/${part}`,
    note: "Ideal digital behaviour only.",
  };
}

const QUAD: [number[], number][] = [[[1, 2], 3], [[4, 5], 6], [[9, 10], 8], [[12, 13], 11]];
export const CHIPS: IcDefinition[] = [
  chip("7400", "Quad 2-input NAND", QUAD, "NAND"),
  chip("7408", "Quad 2-input AND", QUAD, "AND"),
  chip("7486", "Quad 2-input XOR", QUAD, "XOR"),
];
