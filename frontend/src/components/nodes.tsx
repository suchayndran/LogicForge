// Custom React Flow nodes: gates, inputs and outputs.
import { createContext, useContext, useEffect } from "react";
import { Handle, Position, useUpdateNodeInternals, type NodeProps } from "@xyflow/react";
import { Minus, Plus } from "lucide-react";
import { isSingleInput, MAX_INPUTS, MIN_INPUTS, type LfData, type LfNode } from "../circuit/model";

/** What the nodes need from the Designer page. */
export interface DesignerApi {
  update: (id: string, patch: Partial<LfData>, checkpoint?: boolean) => void;
  checkpoint: () => void;
  outputValues: Record<string, number | null>;
}

export const DesignerContext = createContext<DesignerApi>({
  update: () => {}, checkpoint: () => {}, outputValues: {},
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

export const nodeTypes = { gate: GateNode, input: InputNode, output: OutputNode };
