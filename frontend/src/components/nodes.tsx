// Custom React Flow nodes: gates, chips, inputs and outputs.
import { createContext, useContext, useEffect } from "react";
import { Handle, Position, useUpdateNodeInternals, type NodeProps } from "@xyflow/react";
import { Minus, Plus } from "lucide-react";
import type { IcDefinition, IcPin } from "../api";
import { isSingleInput, MAX_INPUTS, MIN_INPUTS, type LfData, type LfNode } from "../circuit/model";

/** What the nodes need from the Designer page. */
export interface DesignerApi {
  update: (id: string, patch: Partial<LfData>, checkpoint?: boolean) => void;
  checkpoint: () => void;
  outputValues: Record<string, number | null>;
  /** Chip definitions from the backend, by part number. */
  ics: Record<string, IcDefinition>;
}

export const DesignerContext = createContext<DesignerApi>({
  update: () => {}, checkpoint: () => {}, outputValues: {}, ics: {},
});

const box = (selected?: boolean) =>
  `relative rounded border bg-ink-800 px-3 py-2 text-center ${selected ? "border-signal" : "border-ink-500"}`;
const nameField = "nodrag w-16 rounded bg-ink-900 px-1.5 py-0.5 text-center text-sm text-ink-100";

export function GateNode({ id, data, selected }: NodeProps<LfNode>) {
  const api = useContext(DesignerContext);
  const updateInternals = useUpdateNodeInternals();
  const count = data.inputCount ?? 2;
  const resizable = !isSingleInput(data.gate);

  // The number of handles changed, so React Flow must measure the node again.
  useEffect(() => { updateInternals(id); }, [id, count, updateInternals]);

  return (
    <div className={box(selected)} style={{ minWidth: 88, minHeight: 28 + count * 22 }}>
      {Array.from({ length: count }, (_, i) => (
        <Handle key={i} id={`in-${i}`} type="target" position={Position.Left}
                style={{ top: `${((i + 1) * 100) / (count + 1)}%` }} />
      ))}
      <div className="text-sm font-semibold text-signal">{data.gate}</div>
      {resizable && (
        <div className="nodrag mt-1 flex items-center justify-center gap-1 text-xs text-ink-300">
          <button type="button" aria-label="Remove an input" disabled={count <= MIN_INPUTS}
                  className="rounded p-0.5 hover:bg-ink-700 disabled:opacity-30"
                  onClick={() => api.update(id, { inputCount: count - 1 }, true)}>
            <Minus size={12} />
          </button>
          {count} in
          <button type="button" aria-label="Add an input" disabled={count >= MAX_INPUTS}
                  className="rounded p-0.5 hover:bg-ink-700 disabled:opacity-30"
                  onClick={() => api.update(id, { inputCount: count + 1 }, true)}>
            <Plus size={12} />
          </button>
        </div>
      )}
      <Handle id="out" type="source" position={Position.Right} />
    </div>
  );
}

const ROW = 26;
const HEADER = 36;

/** A 14-pin chip drawn like a real DIP: pins 1 to 7 down the left, 14 to 8 down the right. */
export function IcNode({ id, data, selected }: NodeProps<LfNode>) {
  const api = useContext(DesignerContext);
  const updateInternals = useUpdateNodeInternals();
  const def = data.part ? api.ics[data.part] : undefined;

  // Pins appear once the chip definition has loaded, so React Flow must measure again.
  useEffect(() => { updateInternals(id); }, [id, def, updateInternals]);

  if (!def) {
    return <div className={box(selected)}>Chip {data.part} (loading…)</div>;
  }
  const pin = (n: number) => def.pins.find((p) => p.number === n) as IcPin;

  // Inputs are wired by pin number; outputs by pin name, which also names the signal they drive.
  const handle = (p: IcPin, side: "left" | "right") => {
    if (p.role === "power") return null;
    return (
      <Handle id={p.role === "output" ? `out-${p.name}` : `in-${p.number}`}
              type={p.role === "output" ? "source" : "target"}
              position={side === "left" ? Position.Left : Position.Right} />
    );
  };
  const text = (p: IcPin) => (p.role === "power" ? "text-ink-500" : p.role === "output" ? "text-signal" : "text-ink-100");

  return (
    <div className={`relative rounded border bg-ink-800 ${selected ? "border-signal" : "border-ink-500"}`}
         style={{ width: 176, height: HEADER + 7 * ROW + 8 }}>
      <div className="absolute inset-x-0 top-1 text-center text-xs font-semibold text-ink-100">
        {data.label} · {def.part}
        <div className="text-[10px] font-normal text-ink-300">{def.name}</div>
      </div>
      {Array.from({ length: 7 }, (_, r) => {
        const left = pin(r + 1);
        const right = pin(14 - r);
        return (
          <div key={r} className="absolute inset-x-0 flex items-center justify-between px-3 font-mono text-[11px]"
               style={{ top: HEADER + r * ROW, height: ROW }}>
            {handle(left, "left")}
            <span className={text(left)}>{left.number} {left.name}</span>
            <span className={text(right)}>{right.name} {right.number}</span>
            {handle(right, "right")}
          </div>
        );
      })}
    </div>
  );
}

export function InputNode({ id, data, selected }: NodeProps<LfNode>) {
  const api = useContext(DesignerContext);
  return (
    <div className={`${box(selected)} flex items-center gap-2`}>
      <input aria-label="Input name" className={nameField} value={data.label}
             onFocus={api.checkpoint} onChange={(e) => api.update(id, { label: e.target.value })} />
      <button type="button" aria-label={`Input ${data.label} is ${data.value ? "1" : "0"}. Click to switch.`}
              aria-pressed={!!data.value}
              className={`nodrag w-8 rounded px-1 py-0.5 text-sm font-semibold ${data.value ? "bg-signal text-ink-950" : "bg-ink-700 text-ink-300"}`}
              onClick={() => api.update(id, { value: !data.value }, true)}>
        {data.value ? 1 : 0}
      </button>
      <Handle id="out" type="source" position={Position.Right} />
    </div>
  );
}

export function OutputNode({ id, data, selected }: NodeProps<LfNode>) {
  const api = useContext(DesignerContext);
  const value = api.outputValues[data.label.trim()];
  return (
    <div className={`${box(selected)} flex items-center gap-2`}>
      <Handle id="in-0" type="target" position={Position.Left} />
      <input aria-label="Output name" className={nameField} value={data.label}
             onFocus={api.checkpoint} onChange={(e) => api.update(id, { label: e.target.value })} />
      <span aria-label={`Output ${data.label} value`}
            className={`w-8 rounded px-1 py-0.5 text-sm font-semibold ${value === 1 ? "bg-signal text-ink-950" : "bg-ink-700 text-ink-300"}`}>
        {value === undefined || value === null ? "?" : value}
      </span>
    </div>
  );
}

export const nodeTypes = { gate: GateNode, ic: IcNode, input: InputNode, output: OutputNode };
